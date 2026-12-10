// Lighting Control / script.js (versi MQTT untuk web online)

// ======================================================
// Konfigurasi koneksi (dari config.js)
// ======================================================
const CFG = window.RGB_CONFIG || {};

const BROKER_URL = CFG.brokerUrl || "wss://broker.emqx.io:8084/mqtt";
const BASE_TOPIC = String(CFG.baseTopic || "rgb").replace(/\/+$/, "");
const DEVICE_ID = String(CFG.deviceId || "lampu-1");

const TOPIC_SET = `${BASE_TOPIC}/${DEVICE_ID}/set`;
const TOPIC_GET = `${BASE_TOPIC}/${DEVICE_ID}/get`;
const TOPIC_STATE = `${BASE_TOPIC}/${DEVICE_ID}/state`;
const TOPIC_STATUS = `${BASE_TOPIC}/${DEVICE_ID}/status`;

// Jeda sebelum slider mengirim perintah (ms)
const SLIDER_DEBOUNCE = 140;

// 15 warna bawaan (palet)
const PALETTE = [
    { key: "red",     label: "Red",     rgb: [255, 0, 0] },
    { key: "orange",  label: "Orange",  rgb: [255, 80, 0] },
    { key: "amber",   label: "Amber",   rgb: [255, 160, 0] },
    { key: "yellow",  label: "Yellow",  rgb: [255, 230, 0] },
    { key: "lime",    label: "Lime",    rgb: [160, 255, 0] },
    { key: "green",   label: "Green",   rgb: [0, 255, 60] },
    { key: "teal",    label: "Teal",    rgb: [0, 255, 180] },
    { key: "cyan",    label: "Cyan",    rgb: [0, 230, 255] },
    { key: "sky",     label: "Sky",     rgb: [0, 150, 255] },
    { key: "blue",    label: "Blue",    rgb: [0, 60, 255] },
    { key: "indigo",  label: "Indigo",  rgb: [80, 0, 255] },
    { key: "purple",  label: "Purple",  rgb: [170, 0, 255] },
    { key: "magenta", label: "Magenta", rgb: [255, 0, 200] },
    { key: "pink",    label: "Pink",    rgb: [255, 70, 120] },
    { key: "white",   label: "White",   rgb: [255, 255, 255] }
];

// Elemen HTML
const outputDisplay = document.getElementById("outputDisplay");
const currentColor = document.getElementById("currentColor");
const outputCaption = document.getElementById("outputCaption");
const overviewOutput = document.getElementById("overviewOutput");
const deviceStatus = document.getElementById("deviceStatus");
const linkLabel = document.getElementById("linkLabel");

const swatchGrid = document.getElementById("swatchGrid");

const sliders = {
    r: document.getElementById("sliderR"),
    g: document.getElementById("sliderG"),
    b: document.getElementById("sliderB")
};

const sliderValues = {
    r: document.getElementById("sliderValR"),
    g: document.getElementById("sliderValG"),
    b: document.getElementById("sliderValB")
};

const channels = {
    r: { fill: document.getElementById("chR"), value: document.getElementById("valR") },
    g: { fill: document.getElementById("chG"), value: document.getElementById("valG") },
    b: { fill: document.getElementById("chB"), value: document.getElementById("valB") }
};

// State LED yang sedang ditampilkan
let state = { r: 0, g: 0, b: 0, mode: "off" };

let client = null;
let mqttOnline = false;
let sendTimer = null;

// Format nilai channel menjadi 3 digit
const pad = (value) => String(value).padStart(3, "0");

// Warna dalam format CSS
const cssColor = (r, g, b) => `rgb(${r} ${g} ${b})`;

// Cari warna palet yang persis sama dengan nilai RGB
function paletteByRGB(r, g, b) {
    return PALETTE.find((color) =>
        color.rgb[0] === r && color.rgb[1] === g && color.rgb[2] === b
    );
}

// Label yang ditampilkan pada output
function labelFor(mode, r, g, b) {
    if (r === 0 && g === 0 && b === 0) {
        return "Off";
    }

    if (mode === "custom") {
        return "Custom";
    }

    const color = PALETTE.find((item) => item.key === mode);
    return color ? color.label : "Custom";
}

// Membangun tombol palet dari daftar warna
function buildPalette() {
    PALETTE.forEach((color) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "swatch";
        button.dataset.key = color.key;
        button.dataset.r = String(color.rgb[0]);
        button.dataset.g = String(color.rgb[1]);
        button.dataset.b = String(color.rgb[2]);
        button.style.setProperty("--swatch", cssColor(...color.rgb));
        button.setAttribute("aria-pressed", "false");

        const chip = document.createElement("span");
        chip.className = "swatch-chip";
        chip.setAttribute("aria-hidden", "true");

        const name = document.createElement("span");
        name.className = "swatch-name";
        name.textContent = color.label;

        button.append(chip, name);
        swatchGrid.append(button);
    });
}

// Menampilkan state pada UI
function render(next) {
    state = {
        r: Number(next.r) || 0,
        g: Number(next.g) || 0,
        b: Number(next.b) || 0,
        mode: next.mode || "custom"
    };

    const { r, g, b } = state;
    const isOff = r === 0 && g === 0 && b === 0;
    const label = labelFor(state.mode, r, g, b);
    const color = isOff ? "rgb(138 138 138)" : cssColor(r, g, b);

    // Output utama
    outputDisplay.dataset.state = isOff ? "off" : "on";
    outputDisplay.style.setProperty("--accent", color);

    currentColor.textContent = label;
    outputCaption.textContent = isOff
        ? "All channels idle"
        : `${r} · ${g} · ${b}`;
    overviewOutput.textContent = label;

    // Slider
    const values = { r, g, b };

    Object.entries(values).forEach(([channel, value]) => {
        // Jangan paksa nilai slider saat pengguna sedang menggeser
        if (document.activeElement !== sliders[channel]) {
            sliders[channel].value = String(value);
        }
        sliderValues[channel].textContent = pad(value);
    });

    // Channel RGB
    Object.entries(values).forEach(([channel, value]) => {
        channels[channel].value.textContent = pad(value);
        channels[channel].fill.style.width = `${(value / 255) * 100}%`;
    });

    // Status tombol palet
    swatchGrid.querySelectorAll(".swatch").forEach((button) => {
        const match =
            Number(button.dataset.r) === r &&
            Number(button.dataset.g) === g &&
            Number(button.dataset.b) === b;

        button.setAttribute("aria-pressed", String(match));
    });
}

// Menandai status koneksi ke broker / perangkat
function setConnected(connected) {
    mqttOnline = connected;

    deviceStatus.textContent = connected ? "Connected" : "Not connected";

    if (linkLabel) {
        linkLabel.textContent = connected ? "MQTT · online" : "MQTT · offline";
    }
}

// ======================================================
// MQTT
// ======================================================

// Mengirim perintah RGB ke perangkat lewat broker
function publishSet(r, g, b, mode) {
    if (!client || !mqttOnline) {
        console.warn("MQTT belum terhubung, perintah tidak dikirim.");
        return false;
    }

    // Retain: perangkat yang baru reconnect tetap menerima perintah terakhir.
    client.publish(
        TOPIC_SET,
        JSON.stringify({ r, g, b, mode }),
        { qos: 1, retain: true }
    );

    return true;
}

function handleMessage(topic, payload) {
    const text = payload.toString();

    if (topic === TOPIC_STATUS) {
        const online = text === "online";
        setConnected(online);

        if (!online) {
            outputCaption.textContent = "Device offline";
        }
        return;
    }

    if (topic !== TOPIC_STATE) {
        return;
    }

    try {
        const data = JSON.parse(text);
        setConnected(true);
        render(data);
    } catch (error) {
        console.error("Payload state tidak valid:", text, error);
    }
}

function connectBroker() {
    if (typeof window.mqtt === "undefined") {
        console.error("Library MQTT.js tidak termuat. Periksa koneksi internet / CDN.");
        setConnected(false);
        return;
    }

    const clientId =
        `${CFG.clientIdPrefix || "web"}-${Math.random().toString(16).slice(2, 10)}`;

    client = window.mqtt.connect(BROKER_URL, {
        clientId,
        username: CFG.username || undefined,
        password: CFG.password || undefined,
        clean: true,
        reconnectPeriod: 3000,
        connectTimeout: 8000,
        keepalive: 30
    });

    client.on("connect", () => {
        setConnected(true);

        client.subscribe(
            [TOPIC_STATE, TOPIC_STATUS],
            { qos: 1 },
            (error) => {
                if (error) {
                    console.error("Gagal subscribe:", error);
                    return;
                }

                // Minta state terkini dari perangkat.
                client.publish(TOPIC_GET, "1", { qos: 0 });
            }
        );
    });

    client.on("reconnect", () => setConnected(false));
    client.on("close", () => setConnected(false));

    client.on("error", (error) => {
        console.error("Kesalahan MQTT:", error);
        setConnected(false);
    });

    client.on("message", handleMessage);
}

// ======================================================
// Interaksi UI
// ======================================================

// Menerapkan pilihan palet
function selectPalette(button) {
    const r = Number(button.dataset.r);
    const g = Number(button.dataset.g);
    const b = Number(button.dataset.b);

    // Umpan balik langsung, lalu kirim ke perangkat
    render({ r, g, b, mode: button.dataset.key });
    publishSet(r, g, b, button.dataset.key);
}

// Menangani perubahan slider
function handleSliderInput() {
    const r = Number(sliders.r.value);
    const g = Number(sliders.g.value);
    const b = Number(sliders.b.value);

    // Cari apakah nilai ini cocok dengan salah satu palet
    const match = paletteByRGB(r, g, b);
    const mode = match ? match.key : (r === 0 && g === 0 && b === 0 ? "off" : "custom");

    // Tampilkan langsung tanpa menunggu jaringan
    render({ r, g, b, mode });

    clearTimeout(sendTimer);
    sendTimer = setTimeout(() => {
        publishSet(r, g, b, mode);
    }, SLIDER_DEBOUNCE);
}

// ======================================================
// Inisialisasi
// ======================================================
buildPalette();

swatchGrid.querySelectorAll(".swatch").forEach((button) => {
    button.addEventListener("click", () => selectPalette(button));
});

Object.values(sliders).forEach((slider) => {
    slider.addEventListener("input", handleSliderInput);
});

// Keadaan awal, lalu sambungkan ke broker
render({ r: 0, g: 0, b: 0, mode: "off" });
setConnected(false);
connectBroker();
