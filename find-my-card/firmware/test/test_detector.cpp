// g++ -std=c++17 -Wall -Wextra -Werror firmware/test/test_detector.cpp -o /tmp/t && /tmp/t
#undef NDEBUG
#include <cassert>
#include <cstdio>

#include "../src/detector.h"
using namespace detector;

int main() {
  const uint8_t reqb[] = {0x05, 0x00, 0x00}, wupb[] = {0x05, 0x00, 0x08};
  assert(crcB(reqb, 3) == 0xFF71);  // trame REQB usuelle : 05 00 00 71 FF
  assert(crcB(wupb, 3) == 0x7339);  // trame WUPB usuelle : 05 00 08 39 73

  Vote v;
  assert(!v.add(true));
  assert(v.add(true));
  assert(v.add(false));
  assert(!v.add(false));
  assert(!v.add(true));

  Baseline b;
  for (int i = 0; i < Baseline::kSamples; i++) { assert(!b.ready()); b.add(400, false); }
  assert(b.ready() && b.value() == 400);
  for (int i = 0; i < 1000; i++) b.add(340, true);
  assert(b.value() == 400);
  for (int i = 0; i < 1000; i++) b.add(360, false);  // écart net : pas d'apprentissage
  assert(b.value() == 400);
  for (int i = 0; i < 1000; i++) b.add(403, false);  // dérive lente : suivie
  assert(b.value() >= 402 && b.value() <= 403);

  uint8_t f[kFrameSize];
  buildFrame(f, true, false, false, false, 300, 400, 255);
  const uint8_t expected[] = {1, 1, 0x2C, 0x01, 0x90, 0x01, 0xFF};  // identique au test Kotlin
  for (size_t i = 0; i < kFrameSize; i++) assert(f[i] == expected[i]);
  puts("firmware : logique OK");
}
