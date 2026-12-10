// config.js
// Konfigurasi koneksi MQTT untuk versi web online (folder docs/).
//
// PERINGATAN KEAMANAN:
// File ini dikirim ke browser, jadi siapa pun bisa membacanya.
// Jangan simpan kredensial admin. Gunakan user broker dengan ACL
// terbatas (hanya boleh subscribe state/status dan publish set/get).
window.RGB_CONFIG = {
    // Endpoint WebSocket broker. Harus wss:// kalau web di-host via HTTPS.
    // Uji cepat: wss://broker.emqx.io:8084/mqtt
    // HiveMQ Cloud: wss://<cluster-id>.s1.eu.hivemq.cloud:8884/mqtt
    brokerUrl: "wss://broker.emqx.io:8084/mqtt",

    username: "",
    password: "",

    // Harus sama dengan MQTT_BASE_TOPIC dan MQTT_DEVICE_ID di config.h
    baseTopic: "rgb",
    deviceId: "lampu-1",

    // Prefix client ID acak untuk tiap tab browser
    clientIdPrefix: "web"
};
