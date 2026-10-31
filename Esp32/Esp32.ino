
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <time.h>
#include <math.h>
#include <string.h>
#include "ConversoesSensores.h"

// ==========================================
// REDE E API
// ==========================================

const char* WIFI_NOME = "Regina";
const char* WIFI_SENHA = "thiago1104";
const char* API_URL = "http://192.168.15.7:3001/leituras";

const int ID_CONTROLADOR = 1;
const int TIPO_PLANTA = 1;

// ==========================================
// PINOS
// ==========================================

const int PINO_DHT = 4;
const int PINO_LDR = 34;
const int PINO_SOLO = 35;

// ==========================================
// CALIBRAÇÃO DO SOLO
// ==========================================

const int SOLO_ADC_SECO = 2388;
const int SOLO_ADC_UMIDO = 1318;

// ==========================================
// INTERVALOS
// ==========================================

// Uma leitura a cada 3 horas
const unsigned long INTERVALO_LEITURA = 18000;

// Tentativa de Wi-Fi a cada 15 segundos
const unsigned long INTERVALO_WIFI = 15000;

// Primeira leitura após 5 segundos
const unsigned long PRIMEIRA_LEITURA = 5000;

// ==========================================
// VARIÁVEIS
// ==========================================

DHT dht(PINO_DHT, DHT22);

unsigned long ultimaLeitura = 0;
unsigned long ultimaTentativaWifi = 0;

bool primeiraLeitura = true;
bool wifiEstavaConectado = false;
bool configurado = false;

// ==========================================
// WI-FI
// ==========================================

void iniciarWifi() {
  ultimaTentativaWifi = millis();

  WiFi.begin(WIFI_NOME, WIFI_SENHA);

  Serial.println("[Wi-Fi] Tentando conectar...");
}

void verificarWifi() {

  if (WiFi.status() == WL_CONNECTED) {

    if (!wifiEstavaConectado) {

      wifiEstavaConectado = true;

      Serial.printf(
        "[Wi-Fi] Conectado. IP: %s | RSSI: %ld dBm\n",
        WiFi.localIP().toString().c_str(),
        (long)WiFi.RSSI()
      );

      configTime(0, 0, "pool.ntp.org", "time.google.com");
    }

    return;
  }

  if (wifiEstavaConectado) {

    wifiEstavaConectado = false;
    ultimaTentativaWifi = millis();

    Serial.println("[Wi-Fi] Conexão perdida.");
  }

  if (millis() - ultimaTentativaWifi >= INTERVALO_WIFI) {

    WiFi.disconnect(false, false);

    iniciarWifi();
  }
}

// ==========================================
// LEITURA DOS SENSORES
// ==========================================

void fazerLeitura() {

  // Leituras
  float temperatura = dht.readTemperature();
  float umidadeAr = dht.readHumidity();

  // LDR: valor bruto do ADC
  int ldr = analogRead(PINO_LDR);

  // Solo: valor bruto do ADC
  int umidadeSolo = analogRead(PINO_SOLO);

  // Validação
  bool temperaturaValida =
    isfinite(temperatura) &&
    temperatura >= -40 &&
    temperatura <= 80;

  bool umidadeArValida =
    isfinite(umidadeAr) &&
    umidadeAr >= 0 &&
    umidadeAr <= 100;

  bool ldrValido =
    ldr >= 0 &&
    ldr <= 4095;

  bool soloValido =
    umidadeSolo >= 0 &&
    umidadeSolo <= 4095;

  // Conversão do solo para percentual
  float umidadeSoloPercentual = converterSoloParaPercentual(
    umidadeSolo,
    SOLO_ADC_SECO,
    SOLO_ADC_UMIDO
  );

  // ========================================
  // MONITOR SERIAL
  // ========================================

  Serial.printf(
    "[Leitura] %.1f °C | ar: %.1f %% | LDR: %d | solo: %d\n",
    temperatura,
    umidadeAr,
    ldr,
    umidadeSolo
  );

  Serial.printf(
    "[Conversão] luminosidade ADC: %d | solo: %.1f %%\n",
    ldr,
    umidadeSoloPercentual
  );

  // ========================================
  // VERIFICAÇÃO WI-FI
  // ========================================

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("[Envio] Sem Wi-Fi. Leitura descartada.");

    return;
  }

  // ========================================
  // HORÁRIO
  // ========================================

  time_t agora = time(nullptr);

  if (agora < 1704067200) {

    Serial.println("[Envio] Aguardando sincronização do horário.");

    return;
  }

  struct tm horario;

  gmtime_r(&agora, &horario);

  char horarioLeitura[25];

  strftime(
    horarioLeitura,
    sizeof(horarioLeitura),
    "%Y-%m-%dT%H:%M:%SZ",
    &horario
  );

  // ========================================
  // MONTAGEM DO JSON
  // ========================================

  String json = "{\"id_controlador\":" + String(ID_CONTROLADOR);

  json += ",\"tipo_planta\":" + String(TIPO_PLANTA);

  json += ",\"horario_leitura\":\"" +
    String(horarioLeitura) + "\"";

  json += ",\"temperatura\":" +
    (temperaturaValida
      ? String(temperatura, 1)
      : String("null"));

  json += ",\"umidade_ar\":" +
    (umidadeArValida
      ? String(umidadeAr, 1)
      : String("null"));

  // LDR enviado como número inteiro
  json += ",\"ldr\":" +
    (ldrValido
      ? String(ldr)
      : String("null"));

  // Solo enviado como porcentagem
  json += ",\"umidade_solo\":" +
    (isfinite(umidadeSoloPercentual)
      ? String(umidadeSoloPercentual, 1)
      : String("null"));

  json += "}";

  // ========================================
  // ENVIO PARA API
  // ========================================

  WiFiClient cliente;
  HTTPClient http;

  http.setConnectTimeout(4000);
  http.setTimeout(5000);

  if (!http.begin(cliente, API_URL)) {

    Serial.println("[HTTP] Falha ao iniciar conexão.");

    http.end();

    return;
  }

  http.addHeader("Content-Type", "application/json");

  Serial.println("[JSON] Enviando:");
  Serial.println(json);

  int resposta = http.POST(json);

  Serial.printf("[HTTP] %d\n", resposta);

  if (resposta < 0) {

    Serial.println(HTTPClient::errorToString(resposta));

  } else if (resposta != 201) {

    Serial.println("[HTTP] Resposta diferente do 201 esperado.");
  }

  http.end();
}

// ==========================================
// SETUP
// ==========================================

void setup() {

  Serial.begin(115200);

  Serial.println("\n[Início] Botânica ESP32");

  if (
    strlen(WIFI_NOME) == 0 ||
    strlen(WIFI_SENHA) == 0 ||
    strncmp(API_URL, "http://", 7) != 0
  ) {

    Serial.println("[Config] Verifique Wi-Fi e API.");

    return;
  }

  dht.begin();

  analogReadResolution(12);

  analogSetPinAttenuation(PINO_LDR, ADC_11db);
  analogSetPinAttenuation(PINO_SOLO, ADC_11db);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);

  iniciarWifi();

  ultimaLeitura = millis();

  configurado = true;
}

// ==========================================
// LOOP
// ==========================================

void loop() {

  if (!configurado) {

    delay(100);

    return;
  }

  verificarWifi();

  unsigned long intervalo =
    primeiraLeitura
      ? PRIMEIRA_LEITURA
      : INTERVALO_LEITURA;

  if (millis() - ultimaLeitura >= intervalo) {

    ultimaLeitura = millis();

    primeiraLeitura = false;

    fazerLeitura();
  }

  delay(10);
}
