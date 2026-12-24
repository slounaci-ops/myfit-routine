// Find My Card, détecteur externe EXPÉRIMENTAL : ESP32 + PN5180 + BLE. Voir firmware/README.md.
#include <Arduino.h>
#include <BLE2902.h>
#include <BLEDevice.h>
#include <BLEServer.h>

#include "detector.h"
#include "pn5180.h"

constexpr int PIN_NSS = 5, PIN_BUSY = 16, PIN_RST = 17, PIN_LED = 2, PIN_BUZZER = 25;
constexpr char SERVICE[] = "7f4d0001-5c1b-4f6e-9d0a-2f6b8c3e1a50";
constexpr char NOTIFY[] = "7f4d0002-5c1b-4f6e-9d0a-2f6b8c3e1a50";

Pn5180 reader(PIN_NSS, PIN_BUSY, PIN_RST);
BLECharacteristic* channel = nullptr;
detector::Vote voteA, voteB;
detector::Baseline baseline;
uint8_t sequence = 0;
bool healthy = false;

class Reconnect : public BLEServerCallbacks {
  void onDisconnect(BLEServer*) override { BLEDevice::startAdvertising(); }
};

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  BLEDevice::init("FindMyCard");
  BLEServer* server = BLEDevice::createServer();
  server->setCallbacks(new Reconnect());
  BLEService* service = server->createService(SERVICE);
  channel = service->createCharacteristic(NOTIFY, BLECharacteristic::PROPERTY_NOTIFY);
  channel->addDescriptor(new BLE2902());
  service->start();
  BLEDevice::getAdvertising()->addServiceUUID(SERVICE);
  BLEDevice::startAdvertising();

  healthy = reader.begin();
  if (!healthy) Serial.println("PN5180 muet : verifier le cablage et les alimentations 5 V et 3,3 V");
}

void loop() {
  bool rawA = false, rawB = false;
  uint16_t agc = 0;
  if (healthy) {
    healthy = reader.pollA(rawA, agc) && reader.pollB(rawB);
  } else {
    delay(500);
    healthy = reader.reset();
  }
  const bool a = voteA.add(rawA), b = voteB.add(rawB);
  if (healthy) baseline.add(agc, rawA || rawB);

  uint8_t frame[detector::kFrameSize];
  detector::buildFrame(frame, a, b, !baseline.ready(), !healthy, agc, baseline.value(), sequence++);
  channel->setValue(frame, sizeof frame);
  channel->notify();

  const bool found = healthy && (a || b);
  digitalWrite(PIN_LED, found);
  digitalWrite(PIN_BUZZER, found);  // buzzer actif : le boîtier fonctionne aussi sans téléphone
  Serial.printf("A=%d B=%d agc=%u ref=%u ok=%d\n", a, b, agc, baseline.value(), healthy);
  delay(20);
}
