/**
 * LHD Remote Control — ESP32 WebSocket Server
 * ─────────────────────────────────────────────
 * Motor driver : L298N (dual H-bridge)
 * WiFi mode    : Access Point ("LHD-Car")
 * WS endpoint  : ws://192.168.4.1:81/ws
 *
 * Required libraries (Arduino Library Manager):
 *   - AsyncTCP           by dvarrel
 *   - ESPAsyncWebServer  by lacamera
 *   - ArduinoJson        by Benoit Blanchon
 *
 * Wiring (change pin defines below if needed):
 *   ENA ─── GPIO 25  (PWM speed, Motor A = LEFT wheels)
 *   IN1 ─── GPIO 26
 *   IN2 ─── GPIO 27
 *   ENB ─── GPIO 14  (PWM speed, Motor B = RIGHT wheels)
 *   IN3 ─── GPIO 12
 *   IN4 ─── GPIO 13
 *
 * Servos:
 *   SERVO_CAM_PIN    ─── GPIO 18  (camera pan, left/right)
 *   SERVO_BUCKET_PIN ─── GPIO 19  (bucket tilt, up/down)
 */

#include <WiFi.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>

// ─── WiFi AP credentials ────────────────────────────────────
const char* AP_SSID = "LHD-Car";
const char* AP_PASS = "lhd12345";

// ─── L298N Pin Definitions ──────────────────────────────────
#define ENA         25   // PWM — Motor A speed
#define IN1         26   // Motor A direction
#define IN2         27   // Motor A direction
#define ENB         14   // PWM — Motor B speed
#define IN3         12   // Motor B direction
#define IN4         13   // Motor B direction

// ─── PWM config (LEDC) ──────────────────────────────────────
// ESP32 Arduino core v3.x: no explicit channels — use pin directly
#define PWM_FREQ    1000
#define PWM_RES     8     // 8-bit: 0–255

// ─── Buzzer ─────────────────────────────────────────────────
// Connect passive or active buzzer to BUZZER_PIN (change as needed)
#define BUZZER_PIN   32
#define BUZZER_FREQ  2000  // Hz — ignored for active buzzers

// ─── Servos ─────────────────────────────────────────────────
#define SERVO_CAM_PIN    18   // camera pan (left/right)
#define SERVO_BUCKET_PIN 19   // bucket tilt (up/down)
// 50 Hz, 16-bit resolution: 500 µs (0°) → 2500 µs (180°)
#define SERVO_MIN_DUTY  1638
#define SERVO_MAX_DUTY  8191

// Reverse speed is limited to this fraction of the requested speed
#define REVERSE_FACTOR  0.6f

static uint32_t angleToDuty(int angle) {
  angle = constrain(angle, 0, 180);
  return SERVO_MIN_DUTY + (uint32_t)((angle / 180.0f) * (SERVO_MAX_DUTY - SERVO_MIN_DUTY));
}


// ─── Server & WebSocket ─────────────────────────────────────
AsyncWebServer server(81);
AsyncWebSocket ws("/ws");

// ─── State ──────────────────────────────────────────────────
volatile int  currentSpeed  = 0;      // 0–255
volatile bool motorRunning  = false;
String        currentCmd    = "STOP";
unsigned long startTime;

// ════════════════════════════════════════════════════════════
// Motor control helpers
// ════════════════════════════════════════════════════════════

void motorsStop() {
  ledcWrite(ENA, 0);
  ledcWrite(ENB, 0);
  digitalWrite(IN1, LOW); digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW); digitalWrite(IN4, LOW);
  motorRunning = false;
}

// spd: 0–255
void motorAForward(int spd)  { digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH); ledcWrite(ENA, spd); }
void motorABackward(int spd) { digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);  ledcWrite(ENA, spd); }
void motorBForward(int spd)  { digitalWrite(IN3, HIGH); digitalWrite(IN4, LOW);  ledcWrite(ENB, spd); }
void motorBBackward(int spd) { digitalWrite(IN3, LOW);  digitalWrite(IN4, HIGH); ledcWrite(ENB, spd); }

void executeCommand(const String& cmd, int spd) {
  currentCmd   = cmd;
  currentSpeed = spd;

  if (cmd == "STOP") {
    motorsStop();
  } else if (cmd == "FORWARD") {
    motorAForward(spd);  motorBForward(spd);
    motorRunning = true;
  } else if (cmd == "BACKWARD") {
    int rspd = (int)(spd * REVERSE_FACTOR);
    motorABackward(rspd); motorBBackward(rspd);
    motorRunning = true;
  } else if (cmd == "LEFT") {
    motorAForward(spd / 2); motorBBackward(spd / 2);
    motorRunning = true;
  } else if (cmd == "RIGHT") {
    motorABackward(spd / 2); motorBForward(spd / 2);
    motorRunning = true;
  } else if (cmd == "FORWARD_LEFT") {
    motorAForward(spd);  motorBForward(spd / 2);
    motorRunning = true;
  } else if (cmd == "FORWARD_RIGHT") {
    motorAForward(spd / 2); motorBForward(spd);
    motorRunning = true;
  } else if (cmd == "BACKWARD_LEFT") {
    int rspd = (int)(spd * REVERSE_FACTOR);
    motorABackward(rspd);  motorBBackward(rspd / 2);
    motorRunning = true;
  } else if (cmd == "BACKWARD_RIGHT") {
    int rspd = (int)(spd * REVERSE_FACTOR);
    motorABackward(rspd / 2); motorBBackward(rspd);
    motorRunning = true;
  } else {
    motorsStop();
  }
}

// ════════════════════════════════════════════════════════════
// Telemetry (sent to dashboard)
// ════════════════════════════════════════════════════════════

void sendTelemetry() {
  if (ws.count() == 0) return;

  int speedPct = (int)((currentSpeed / 255.0f) * 100.0f);

  StaticJsonDocument<96> doc;
  doc["speedPct"] = speedPct;
  doc["uptime"]   = millis() - startTime;
  doc["cmd"]      = currentCmd;

  char buf[96];
  serializeJson(doc, buf);
  ws.textAll(buf);
}

// ════════════════════════════════════════════════════════════
// WebSocket event handler
// ════════════════════════════════════════════════════════════

void onWsEvent(AsyncWebSocket* server, AsyncWebSocketClient* client,
               AwsEventType type, void* arg, uint8_t* data, size_t len)
{
  switch (type) {
    case WS_EVT_CONNECT:
      Serial.printf("[WS] Client #%u connected from %s\n",
                    client->id(), client->remoteIP().toString().c_str());
      break;

    case WS_EVT_DISCONNECT:
      Serial.printf("[WS] Client #%u disconnected\n", client->id());
      // Safety: stop motors when client disconnects
      motorsStop();
      break;

    case WS_EVT_DATA: {
      AwsFrameInfo* info = (AwsFrameInfo*)arg;
      if (info->final && info->index == 0 && info->len == len
          && info->opcode == WS_TEXT) {

        data[len] = '\0';
        StaticJsonDocument<128> doc;
        DeserializationError err = deserializeJson(doc, (char*)data);
        if (err) {
          Serial.printf("[WS] JSON error: %s\n", err.c_str());
          break;
        }

        const char* cmd = doc["cmd"] | "STOP";

        // Camera pan servo — left/right only (angle inverted for physical mounting)
        if (strcmp(cmd, "SERVO") == 0) {
          int pan = constrain((int)(doc["pan"] | 90), 0, 180);
          ledcWrite(SERVO_CAM_PIN, angleToDuty(180 - pan));
          Serial.printf("[SERVO] pan=%d\n", pan);
          break;
        }

        // Bucket tilt servo — up/down only
        if (strcmp(cmd, "BUCKET") == 0) {
          int angle = constrain((int)(doc["angle"] | 90), 0, 180);
          ledcWrite(SERVO_BUCKET_PIN, angleToDuty(angle));
          Serial.printf("[BUCKET] angle=%d\n", angle);
          break;
        }

        int spd = doc["speed"] | 200;
        spd = constrain(spd, 0, 255);

        executeCommand(String(cmd), spd);
        Serial.printf("[CMD] %s  speed=%d\n", cmd, spd);
      }
      break;
    }

    case WS_EVT_ERROR:
      Serial.printf("[WS] Error: client #%u\n", client->id());
      break;

    default:
      break;
  }
}

// ════════════════════════════════════════════════════════════
// Setup
// ════════════════════════════════════════════════════════════

void setup() {
  Serial.begin(115200);
  startTime = millis();

  // Motor direction pins
  pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT); pinMode(IN4, OUTPUT);
  motorsStop();

  // PWM (ESP32 core v3.x API)
  ledcAttach(ENA, PWM_FREQ, PWM_RES);
  ledcAttach(ENB, PWM_FREQ, PWM_RES);

  // Buzzer (passive: LEDC PWM tone; active: just needs HIGH/LOW)
  ledcAttach(BUZZER_PIN, BUZZER_FREQ, PWM_RES);
  ledcWrite(BUZZER_PIN, 0);  // silent

  // Servos — 50 Hz, 16-bit, centered on boot
  ledcAttach(SERVO_CAM_PIN,    50, 16);
  ledcAttach(SERVO_BUCKET_PIN, 50, 16);
  ledcWrite(SERVO_CAM_PIN,    angleToDuty(90));
  ledcWrite(SERVO_BUCKET_PIN, angleToDuty(90));

  // WiFi Access Point
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.printf("\n[WiFi] AP started — SSID: %s\n", AP_SSID);
  Serial.printf("[WiFi] IP:   %s\n", WiFi.softAPIP().toString().c_str());
  Serial.printf("[WiFi] Port: 81\n");
  Serial.printf("[WiFi] URL:  ws://%s:81/ws\n\n", WiFi.softAPIP().toString().c_str());

  // WebSocket
  ws.onEvent(onWsEvent);
  server.addHandler(&ws);

  // Health-check endpoint
  server.on("/", HTTP_GET, [](AsyncWebServerRequest* req) {
    req->send(200, "text/plain", "LHD Car OK — connect ws://" + WiFi.softAPIP().toString() + ":81/ws");
  });

  server.begin();
  Serial.println("[SRV] WebSocket server started");
}

// ════════════════════════════════════════════════════════════
// Loop
// ════════════════════════════════════════════════════════════

unsigned long lastTelemetry = 0;
const unsigned long TELEMETRY_INTERVAL = 100; // ms

// Buzzer beep pattern: 400 ms on / 400 ms off when reversing
void updateBuzzer(unsigned long now) {
  if (currentCmd.startsWith("BACKWARD")) {
    bool beepOn = ((now / 400) % 2) == 0;
    ledcWrite(BUZZER_PIN, beepOn ? 128 : 0);
  } else {
    ledcWrite(BUZZER_PIN, 0);
  }
}

void loop() {
  ws.cleanupClients();

  unsigned long now = millis();

  updateBuzzer(now);

  if (now - lastTelemetry >= TELEMETRY_INTERVAL) {
    lastTelemetry = now;
    sendTelemetry();
  }
}
