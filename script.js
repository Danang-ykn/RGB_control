// Lighting Control / script.js

// Mode yang tersedia beserta nilai channel RGB-nya
const modes = {
    red: { label: "Red", rgb: [255, 0, 0] },
    green: { label: "Green", rgb: [0, 255, 0] },
    blue: { label: "Blue", rgb: [0, 0, 255] },
    yellow: { label: "Yellow", rgb: [255, 214, 0] },
    purple: { label: "Purple", rgb: [168, 0, 255] },
    off: { label: "Off", rgb: [0, 0, 0] }
};

// Elemen HTML
const buttons = document.querySelectorAll("[data-color]");
const outputDisplay = document.getElementById("outputDisplay");
const currentColor = document.getElementById("currentColor");
const outputCaption = document.getElementById("outputCaption");
const overviewOutput = document.getElementById("overviewOutput");
const deviceStatus = document.getElementById("deviceStatus");

const channels = {
    r: { fill: document.getElementById("chR"), value: document.getElementById("valR") },
    g: { fill: document.getElementById("chG"), value: document.getElementById("valG") },
    b: { fill: document.getElementById("chB"), value: document.getElementById("valB") }
};

// Format nilai channel menjadi 3 digit
const pad = (value) => String(value).padStart(3, "0");

// Mengubah tampilan sesuai mode yang dipilih
function selectColor(key) {

    const mode = modes[key] || modes.off;

    // Status tombol
    buttons.forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.color === key));
    });

    // Output utama
    outputDisplay.dataset.state = key;
    currentColor.textContent = mode.label;
    outputCaption.textContent = key === "off" ? "All channels idle" : "Channel 01 active";
    overviewOutput.textContent = mode.label;

    // Channel RGB
    const values = { r: mode.rgb[0], g: mode.rgb[1], b: mode.rgb[2] };

    Object.entries(values).forEach(([channel, value]) => {
        channels[channel].value.textContent = pad(value);
        channels[channel].fill.style.width = `${(value / 255) * 100}%`;
    });

    console.log("Mode dipilih:", key);
}

// Mengirim perintah warna ke ESP32
async function sendColor(key) {

    try {
        const response = await fetch(`/color?value=${encodeURIComponent(key)}`);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        deviceStatus.textContent = "Connected";
        console.log("ESP32 merespons:", await response.text());

    } catch (error) {
        deviceStatus.textContent = "Not connected";
        console.error("Gagal mengirim warna ke ESP32:", error);
    }
}

// Event untuk setiap tombol
buttons.forEach((button) => {
    button.addEventListener("click", () => {

        const key = button.dataset.color;

        selectColor(key);
        sendColor(key);
    });
});

// Keadaan awal
selectColor("off");
