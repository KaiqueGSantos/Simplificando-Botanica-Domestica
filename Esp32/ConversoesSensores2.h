
#pragma once

#include <math.h>

// Converte a leitura ADC do sensor de solo
// em um percentual relativo aos pontos de calibração.

inline float converterSoloParaPercentual(
    int leitura,
    int seco,
    int umido
) {

  if (
    leitura < 0 ||
    leitura > 4095 ||
    seco < 0 ||
    seco > 4095 ||
    umido < 0 ||
    umido > 4095 ||
    seco == umido
  ) {
    return NAN;
  }

  float percentual =
    100.0f * (leitura - seco) / (umido - seco);

  return fmaxf(0.0f, fminf(100.0f, percentual));
}
