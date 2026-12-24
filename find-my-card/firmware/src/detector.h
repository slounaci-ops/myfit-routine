// Logique du détecteur, sans dépendance matérielle : testée sur PC (firmware/test).
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace detector {

// CRC_B de l'ISO/IEC 14443-3 (LSB d'abord).
inline uint16_t crcB(const uint8_t* data, size_t len) {
  uint16_t crc = 0xFFFF;
  while (len--) {
    crc ^= *data++;
    for (int i = 0; i < 8; i++) crc = (crc & 1) ? (crc >> 1) ^ 0x8408 : crc >> 1;
  }
  return ~crc;
}

// Une réponse isolée peut être du bruit : il en faut deux sur les trois derniers essais.
class Vote {
 public:
  bool add(bool answered) {
    bits_ = ((bits_ << 1) | (answered ? 1 : 0)) & 0x7;
    return (bits_ & 1) + ((bits_ >> 1) & 1) + ((bits_ >> 2) & 1) >= 2;
  }

 private:
  uint8_t bits_ = 0;
};

// Référence de charge de l'antenne. Figée dès qu'une puce répond ou que l'écart est net, sinon
// une carte immobile finirait par être absorbée dans la référence.
class Baseline {
 public:
  static constexpr int kSamples = 32;
  static constexpr int kDriftWindow = 6;

  void add(uint16_t agc, bool cardAnswered) {
    if (cardAnswered) return;
    if (count_ < kSamples) {
      sum_ += agc;
      if (++count_ == kSamples) value16_ = sum_ * 16 / kSamples;
      return;
    }
    const int32_t gap = static_cast<int32_t>(agc) - value();
    if (gap > -kDriftWindow && gap < kDriftWindow) {
      value16_ += (static_cast<int32_t>(agc) * 16 - value16_) / 16;  // suit la dérive thermique
    }
  }
  bool ready() const { return count_ >= kSamples; }
  uint16_t value() const { return ready() ? (value16_ + 8) / 16 : 0; }

 private:
  int count_ = 0;
  int32_t sum_ = 0;
  int32_t value16_ = 0;
};

constexpr size_t kFrameSize = 7;

// Même format que DetectorFrame.kt dans l'application.
inline void buildFrame(uint8_t out[kFrameSize], bool typeA, bool typeB, bool calibrating, bool fault,
                       uint16_t agc, uint16_t baseline, uint8_t sequence) {
  out[0] = 1;
  out[1] = (typeA ? 1 : 0) | (typeB ? 2 : 0) | (calibrating ? 4 : 0) | (fault ? 8 : 0);
  out[2] = agc & 0xFF;
  out[3] = agc >> 8;
  out[4] = baseline & 0xFF;
  out[5] = baseline >> 8;
  out[6] = sequence;
}

}  // namespace detector
