// Pilote PN5180 minimal : présence d'une puce ISO 14443 et mesure AGC, rien d'autre.
// Les réponses des cartes ne sont jamais lues : seul leur nombre d'octets est consulté.
#pragma once
#include <Arduino.h>
#include <SPI.h>

#include "detector.h"

class Pn5180 {
 public:
  Pn5180(int nss, int busy, int rst) : nss_(nss), busy_(busy), rst_(rst) {}

  bool begin() {
    pinMode(nss_, OUTPUT);
    pinMode(busy_, INPUT);
    pinMode(rst_, OUTPUT);
    digitalWrite(nss_, HIGH);
    SPI.begin();
    return reset();
  }

  bool reset() {
    digitalWrite(rst_, LOW);
    delay(10);
    digitalWrite(rst_, HIGH);
    delay(20);
    uint8_t version[2] = {0, 0};
    const uint8_t cmd[] = {0x07, 0x12, 2};  // READ_EEPROM, version du firmware
    if (!command(cmd, sizeof cmd, version, 2)) return false;
    return version[1] != 0x00 && version[1] != 0xFF;
  }

  // WUPA (7 bits) : une carte de type A répond par 2 octets (ATQA).
  bool pollA(bool& answered, uint16_t& agc) {
    const uint8_t wupa[] = {0x52};
    return poll(0x00, 0x80, wupa, sizeof wupa, 7, 2, answered, &agc);
  }

  // WUPB, une seule fenêtre de réponse : une carte de type B répond par ATQB (au moins 11 octets).
  bool pollB(bool& answered) {
    uint8_t wupb[] = {0x05, 0x00, 0x08, 0, 0};
    const uint16_t crc = detector::crcB(wupb, 3);
    wupb[3] = crc & 0xFF;
    wupb[4] = crc >> 8;
    return poll(0x04, 0x84, wupb, sizeof wupb, 0, 11, answered, nullptr);
  }

 private:
  enum Reg : uint8_t {
    SYSTEM_CONFIG = 0x00, IRQ_STATUS = 0x02, IRQ_CLEAR = 0x03, CRC_RX = 0x12,
    RX_STATUS = 0x13, CRC_TX = 0x19, RF_STATUS = 0x1D,
  };
  static constexpr uint32_t kRxIrq = 1u << 0;
  static constexpr uint32_t kRfOnIrq = 1u << 9;

  bool poll(uint8_t tx, uint8_t rx, const uint8_t* data, size_t len, uint8_t lastBits, uint16_t minBytes,
            bool& answered, uint16_t* agc) {
    answered = false;
    const uint8_t load[] = {0x11, tx, rx};
    const uint8_t fieldOn[] = {0x16, 0x00};
    const uint8_t fieldOff[] = {0x17, 0x00};
    // CRC gérés par logiciel : on désactive ceux de la puce.
    bool ok = command(load, sizeof load) && mask(CRC_RX, 0xFFFFFFFE) && mask(CRC_TX, 0xFFFFFFFE) &&
              write(IRQ_CLEAR, 0xFFFFFFFF) && command(fieldOn, sizeof fieldOn) && waitIrq(kRfOnIrq, 20);
    if (ok) {
      delay(5);  // la carte doit s'alimenter avant la première commande (ISO 14443-3)
      uint32_t status = 0;
      ok = mask(SYSTEM_CONFIG, 0xFFFFFFF8) && set(SYSTEM_CONFIG, 0x3) && write(IRQ_CLEAR, 0xFFFFFFFF) &&
           send(data, len, lastBits);
      if (ok && waitIrq(kRxIrq, 6)) {
        ok = read(RX_STATUS, status);
        answered = ok && (status & 0x1FF) >= minBytes;
      }
      if (ok && agc) {
        ok = read(RF_STATUS, status);
        *agc = status & 0x3FF;
      }
    }
    // Champ coupé entre deux essais : la carte se réinitialise et l'émission reste intermittente.
    const bool off = command(fieldOff, sizeof fieldOff);
    delay(5);
    return ok && off;
  }

  bool send(const uint8_t* data, size_t len, uint8_t lastBits) {
    uint8_t cmd[16];
    if (len + 2 > sizeof cmd) return false;
    cmd[0] = 0x09;
    cmd[1] = lastBits;
    memcpy(cmd + 2, data, len);
    return command(cmd, len + 2);
  }

  bool waitIrq(uint32_t irq, uint32_t timeoutMs) {
    const uint32_t start = millis();
    uint32_t status = 0;
    do {
      if (!read(IRQ_STATUS, status)) return false;
      if (status & irq) return true;
    } while (millis() - start < timeoutMs);
    return false;
  }

  bool write(uint8_t reg, uint32_t v) { return registerCommand(0x00, reg, v); }
  bool set(uint8_t reg, uint32_t v) { return registerCommand(0x01, reg, v); }
  bool mask(uint8_t reg, uint32_t v) { return registerCommand(0x02, reg, v); }
  bool registerCommand(uint8_t op, uint8_t reg, uint32_t v) {
    const uint8_t cmd[] = {op, reg, uint8_t(v), uint8_t(v >> 8), uint8_t(v >> 16), uint8_t(v >> 24)};
    return command(cmd, sizeof cmd);
  }
  bool read(uint8_t reg, uint32_t& v) {
    const uint8_t cmd[] = {0x04, reg};
    uint8_t r[4];
    if (!command(cmd, sizeof cmd, r, sizeof r)) return false;
    v = r[0] | uint32_t(r[1]) << 8 | uint32_t(r[2]) << 16 | uint32_t(r[3]) << 24;
    return true;
  }

  bool command(const uint8_t* tx, size_t txLen, uint8_t* rx = nullptr, size_t rxLen = 0) {
    if (!transfer(tx, nullptr, txLen)) return false;
    return rxLen == 0 || transfer(nullptr, rx, rxLen);
  }

  // Une trame SPI : NSS bas, octets, attendre BUSY haut, NSS haut, attendre BUSY bas.
  bool transfer(const uint8_t* tx, uint8_t* rx, size_t len) {
    if (!waitBusy(LOW)) return false;
    SPI.beginTransaction(SPISettings(7000000, MSBFIRST, SPI_MODE0));
    digitalWrite(nss_, LOW);
    delayMicroseconds(5);
    for (size_t i = 0; i < len; i++) {
      const uint8_t in = SPI.transfer(tx ? tx[i] : 0xFF);
      if (rx) rx[i] = in;
    }
    const bool taken = waitBusy(HIGH);
    digitalWrite(nss_, HIGH);
    SPI.endTransaction();
    return waitBusy(LOW) && taken;
  }

  bool waitBusy(int level) {
    const uint32_t start = millis();
    while (digitalRead(busy_) != level) {
      if (millis() - start > 50) return false;
    }
    return true;
  }

  const int nss_, busy_, rst_;
};
