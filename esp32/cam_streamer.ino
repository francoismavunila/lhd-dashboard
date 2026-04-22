/**
 * LHD Camera Streamer — ESP32-CAM MJPEG over HTTP
 * ─────────────────────────────────────────────────
 * Board      : AI Thinker ESP32-CAM  (select in Arduino IDE)
 * WiFi mode  : Station — joins the LHD-Car AP (created by car_controller)
 * Stream URL : http://<cam-ip>/stream   (MJPEG, port 80)
 * Status URL : http://<cam-ip>/
 *
 * Required library (Arduino Library Manager):
 *   none beyond what the ESP32 board package provides
 *   (esp_camera and esp_http_server are bundled with the Espressif ESP32 core)
 *
 * Arduino IDE board setting:
 *   Tools → Board → "AI Thinker ESP32-CAM"
 *   Tools → Partition Scheme → "Huge APP (3MB No OTA)"
 *
 * Wiring: use the standard AI Thinker ESP32-CAM module.
 *   - Attach FTDI (3.3 V) for programming: U0TXD→RX, U0RXD→TX, GND→GND, 3V3→3V3
 *   - Tie GPIO0 to GND during upload, remove for run
 *
 * Network setup:
 *   1. Flash and run car_controller first — it creates the "LHD-Car" AP.
 *   2. Flash and run this sketch — it joins "LHD-Car" and prints its IP.
 *   3. In the dashboard, enter that IP under CAMERA and click START FEED.
 *      The stream URL will be: http://192.168.4.2/stream
 */

#include "esp_camera.h"
#include <WiFi.h>
#include "esp_http_server.h"

// ─── WiFi credentials (join the car's AP) ───────────────────
#define WIFI_SSID   "LHD-Car"
#define WIFI_PASS   "lhd12345"

// ─── Camera model: AI Thinker ───────────────────────────────
#define PWDN_GPIO_NUM   32
#define RESET_GPIO_NUM  -1
#define XCLK_GPIO_NUM    0
#define SIOD_GPIO_NUM   26
#define SIOC_GPIO_NUM   27
#define Y9_GPIO_NUM     35
#define Y8_GPIO_NUM     34
#define Y7_GPIO_NUM     39
#define Y6_GPIO_NUM     36
#define Y5_GPIO_NUM     21
#define Y4_GPIO_NUM     19
#define Y3_GPIO_NUM     18
#define Y2_GPIO_NUM      5
#define VSYNC_GPIO_NUM  25
#define HREF_GPIO_NUM   23
#define PCLK_GPIO_NUM   22

// ─── Flash LED ──────────────────────────────────────────────
// AI Thinker ESP32-CAM: onboard white LED is on GPIO 4
#define FLASH_PIN 4

// ─── Stream config ───────────────────────────────────────────
#define STREAM_CONTENT_TYPE \
  "multipart/x-mixed-replace;boundary=gc0"
#define STREAM_BOUNDARY     "\r\n--gc0\r\n"
#define STREAM_PART         "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n"

static httpd_handle_t stream_httpd  = NULL;
static httpd_handle_t control_httpd = NULL;

// ════════════════════════════════════════════════════════════
// MJPEG stream handler
// ════════════════════════════════════════════════════════════

static esp_err_t stream_handler(httpd_req_t* req) {
  camera_fb_t*   fb       = NULL;
  esp_err_t      res      = ESP_OK;
  size_t         _jpg_buf_len = 0;
  uint8_t*       _jpg_buf = NULL;
  char           part_buf[64];

  res = httpd_resp_set_type(req, STREAM_CONTENT_TYPE);
  if (res != ESP_OK) return res;

  // Disable chunked transfer so the browser gets a clean multipart stream
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");

  while (true) {
    fb = esp_camera_fb_get();
    if (!fb) {
      // Buffer overflow or transient miss — drain and retry rather than aborting
      vTaskDelay(pdMS_TO_TICKS(50));
      continue;
    }

    if (fb->format != PIXFORMAT_JPEG) {
      // Convert to JPEG if sensor returned raw
      bool jpeg_ok = frame2jpg(fb, 80, &_jpg_buf, &_jpg_buf_len);
      esp_camera_fb_return(fb);
      fb = NULL;
      if (!jpeg_ok) {
        Serial.println("[CAM] JPEG conversion failed");
        res = ESP_FAIL;
        break;
      }
    } else {
      _jpg_buf_len = fb->len;
      _jpg_buf     = fb->buf;
    }

    // -- boundary
    res = httpd_resp_send_chunk(req, STREAM_BOUNDARY, strlen(STREAM_BOUNDARY));
    if (res != ESP_OK) break;

    // -- part header
    size_t hlen = snprintf(part_buf, sizeof(part_buf), STREAM_PART, _jpg_buf_len);
    res = httpd_resp_send_chunk(req, part_buf, hlen);
    if (res != ESP_OK) break;

    // -- JPEG payload
    res = httpd_resp_send_chunk(req, (const char*)_jpg_buf, _jpg_buf_len);

    // -- cleanup
    if (fb) {
      esp_camera_fb_return(fb);
      fb = NULL;
    } else {
      free(_jpg_buf);
    }
    _jpg_buf     = NULL;
    _jpg_buf_len = 0;

    if (res != ESP_OK) break;
  }

  return res;
}

// ─── Flash control ───────────────────────────────────────────
static esp_err_t flash_handler(httpd_req_t* req) {
  char query[32] = {};
  int  state     = 0;
  if (httpd_req_get_url_query_str(req, query, sizeof(query)) == ESP_OK) {
    char val[8] = {};
    if (httpd_query_key_value(query, "state", val, sizeof(val)) == ESP_OK) {
      state = atoi(val);
    }
  }
  digitalWrite(FLASH_PIN, state ? HIGH : LOW);
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
  httpd_resp_sendstr(req, state ? "ON" : "OFF");
  Serial.printf("[FLASH] %s\n", state ? "ON" : "OFF");
  return ESP_OK;
}

// ─── Status page ─────────────────────────────────────────────
static esp_err_t index_handler(httpd_req_t* req) {
  char buf[128];
  snprintf(buf, sizeof(buf),
    "LHD-CAM OK\nStream: http://%s/stream\n",
    WiFi.localIP().toString().c_str());
  httpd_resp_send(req, buf, strlen(buf));
  return ESP_OK;
}

// ════════════════════════════════════════════════════════════
// Start HTTP server
// ════════════════════════════════════════════════════════════

static void startServer() {
  httpd_uri_t index_uri = {
    .uri = "/", .method = HTTP_GET, .handler = index_handler, .user_ctx = NULL
  };
  httpd_uri_t stream_uri = {
    .uri = "/stream", .method = HTTP_GET, .handler = stream_handler, .user_ctx = NULL
  };
  httpd_uri_t flash_uri = {
    .uri = "/flash", .method = HTTP_GET, .handler = flash_handler, .user_ctx = NULL
  };

  // ── Stream server (port 80) ──────────────────────────────────
  // Its task will block inside stream_handler indefinitely.
  httpd_config_t scfg      = HTTPD_DEFAULT_CONFIG();
  scfg.server_port         = 80;
  scfg.max_open_sockets    = 2;

  if (httpd_start(&stream_httpd, &scfg) == ESP_OK) {
    httpd_register_uri_handler(stream_httpd, &index_uri);
    httpd_register_uri_handler(stream_httpd, &stream_uri);
    Serial.println("[HTTP] Stream server started on port 80");
  } else {
    Serial.println("[HTTP] Stream server FAILED");
  }

  // ── Control server (port 81) ─────────────────────────────────
  // Separate server/task so flash requests are always dispatched
  // even while port 80's task is blocked in the stream loop.
  httpd_config_t ccfg      = HTTPD_DEFAULT_CONFIG();
  ccfg.server_port         = 81;
  ccfg.ctrl_port           = 32769;  // must differ from stream server's ctrl_port (32768)
  ccfg.max_open_sockets    = 4;

  if (httpd_start(&control_httpd, &ccfg) == ESP_OK) {
    httpd_register_uri_handler(control_httpd, &flash_uri);
    Serial.println("[HTTP] Control server started on port 81  (flash: /flash)");
  } else {
    Serial.println("[HTTP] Control server FAILED");
  }
}

// ════════════════════════════════════════════════════════════
// Camera init
// ════════════════════════════════════════════════════════════

static bool initCamera() {
  camera_config_t config;

  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;
  config.pin_d0       = Y2_GPIO_NUM;
  config.pin_d1       = Y3_GPIO_NUM;
  config.pin_d2       = Y4_GPIO_NUM;
  config.pin_d3       = Y5_GPIO_NUM;
  config.pin_d4       = Y6_GPIO_NUM;
  config.pin_d5       = Y7_GPIO_NUM;
  config.pin_d6       = Y8_GPIO_NUM;
  config.pin_d7       = Y9_GPIO_NUM;
  config.pin_xclk     = XCLK_GPIO_NUM;
  config.pin_pclk     = PCLK_GPIO_NUM;
  config.pin_vsync    = VSYNC_GPIO_NUM;
  config.pin_href     = HREF_GPIO_NUM;
  config.pin_sscb_sda = SIOD_GPIO_NUM;
  config.pin_sscb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn     = PWDN_GPIO_NUM;
  config.pin_reset    = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;

  bool hasPsram = psramFound();
  Serial.printf("[CAM] PSRAM: %s\n", hasPsram ? "YES" : "NO");
  Serial.printf("[CAM] Free heap before init: %u bytes\n", ESP.getFreeHeap());

  if (hasPsram) {
    config.frame_size   = FRAMESIZE_VGA;        // 640×480
    config.jpeg_quality = 15;                   // slightly smaller frames → less transmission time
    config.fb_count     = 1;                    // single buffer = always freshest frame, no queue lag
    config.fb_location  = CAMERA_FB_IN_PSRAM;
  } else {
    config.frame_size   = FRAMESIZE_QQVGA;      // 160×120
    config.jpeg_quality = 20;
    config.fb_count     = 1;
    config.fb_location  = CAMERA_FB_IN_DRAM;    // force internal RAM
  }

  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    Serial.printf("[CAM] Init failed: 0x%x\n", err);
    Serial.printf("[CAM] Free heap: %u  Free DMA heap: %u\n",
                  ESP.getFreeHeap(), heap_caps_get_free_size(MALLOC_CAP_DMA));
    Serial.println("[CAM] Checklist:");
    Serial.println("  1. Board → AI Thinker ESP32-CAM  (not generic ESP32)");
    Serial.println("  2. Tools → PSRAM → Enabled");
    Serial.println("  3. Tools → Partition Scheme → Huge APP (3MB No OTA)");
    return false;
  }

  // Tune sensor (optional tweaks for better image)
  sensor_t* s = esp_camera_sensor_get();
  s->set_brightness(s, 0);     // -2 to 2
  s->set_contrast(s, 0);       // -2 to 2
  s->set_saturation(s, 0);     // -2 to 2
  s->set_whitebal(s, 1);       // auto white balance
  s->set_awb_gain(s, 1);
  s->set_wb_mode(s, 0);        // 0=auto
  s->set_exposure_ctrl(s, 1);  // auto exposure
  s->set_aec2(s, 0);
  s->set_gain_ctrl(s, 1);      // auto gain
  s->set_agc_gain(s, 0);
  s->set_gainceiling(s, (gainceiling_t)0);
  s->set_bpc(s, 0);
  s->set_wpc(s, 1);
  s->set_raw_gma(s, 1);
  s->set_lenc(s, 1);
  s->set_hmirror(s, 1);        // 1 = correct horizontal flip for this mounting
  s->set_vflip(s, 0);          // set to 1 if image is upside-down
  s->set_dcw(s, 0);        // 0 = scale full sensor frame (wider FOV); 1 = centre crop (narrower)
  s->set_colorbar(s, 0);

  Serial.println("[CAM] Init OK");
  return true;
}

// ════════════════════════════════════════════════════════════
// Setup & Loop
// ════════════════════════════════════════════════════════════

void setup() {
  Serial.begin(115200);
  Serial.println("\n[LHD-CAM] Booting…");

  // Flash LED — off by default
  pinMode(FLASH_PIN, OUTPUT);
  digitalWrite(FLASH_PIN, LOW);

  // Camera must init before WiFi to avoid power issues on AI Thinker
  if (!initCamera()) {
    Serial.println("[LHD-CAM] FATAL: camera init failed — halting");
    while (true) delay(1000);
  }

  // Connect to the car's AP
  Serial.printf("[WiFi] Connecting to %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print('.');
    if (millis() - t0 > 15000) {
      Serial.println("\n[WiFi] Connection timeout — restarting");
      ESP.restart();
    }
  }

  Serial.println();
  Serial.printf("[WiFi] Connected! IP: %s\n", WiFi.localIP().toString().c_str());
  Serial.printf("[CAM]  Stream URL: http://%s/stream\n",   WiFi.localIP().toString().c_str());
  Serial.printf("[CAM]  Flash URL:  http://%s:81/flash\n\n", WiFi.localIP().toString().c_str());
  Serial.println("─── Enter the stream URL in the dashboard CAMERA section ───");

  startServer();
}

void loop() {
  // HTTP server is async — nothing to do here.
  // Print IP every 10 s so you can grab it from Serial Monitor.
  static unsigned long lastPrint = 0;
  if (millis() - lastPrint > 10000) {
    lastPrint = millis();
    if (WiFi.status() == WL_CONNECTED) {
      Serial.printf("[CAM] Streaming at http://%s/stream\n", WiFi.localIP().toString().c_str());
    } else {
      Serial.println("[WiFi] Lost connection — restarting");
      ESP.restart();
    }
  }
}
