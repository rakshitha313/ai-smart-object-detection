
const video = document.getElementById("video");
const c1 = document.getElementById("c1");
const ctx1 = c1.getContext("2d");

const aiCheckbox = document.getElementById("ai");
const fpsSlider = document.getElementById("fps");
const fpsValue = document.getElementById("fpsValue");

const loadingText = document.getElementById("loadingText");
const cameraStatus = document.getElementById("cameraStatus");
const aiStatus = document.getElementById("aiStatus");
const objectCount = document.getElementById("objectCount");

const detectionResults = document.getElementById("detectionResults");
const historyList = document.getElementById("historyList");
const cameraMessage = document.getElementById("cameraMessage");

const startCameraBtn = document.getElementById("startCamera");
const stopCameraBtn = document.getElementById("stopCamera");
const captureBtn = document.getElementById("captureBtn");

let cameraAvailable = false;
let cameraStarting = false;
let aiEnabled = false;
let isDetecting = false;
let fps = 20;

let detectionHistory = [];
let latestResults = [];

const constraints = {
    audio: false,
    video: {
        facingMode: "environment"
    }
};

// START CAMERA ONLY WHEN BUTTON IS CLICKED
async function camera() {

    if (cameraAvailable || cameraStarting) return;

    cameraStarting = true;
    startCameraBtn.disabled = true;

    if (cameraMessage) {
        cameraMessage.style.display = "flex";
        cameraMessage.innerHTML = "<p>Connecting to camera...</p>";
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);

        video.srcObject = stream;
        await video.play();

        cameraAvailable = true;
        cameraStarting = false;

        cameraStatus.textContent = "ON";
        cameraStatus.classList.add("active-status");

        startCameraBtn.disabled = true;
        stopCameraBtn.disabled = false;
        startCameraBtn.innerHTML =
            '<i class="fa-solid fa-video"></i> Camera ON';

        cameraMessage.style.display = "none";

        updateReadyState();

    } catch (error) {

        cameraStarting = false;
        startCameraBtn.disabled = false;

        cameraStatus.textContent = "OFF";

        if (cameraMessage) {
            cameraMessage.style.display = "flex";
            cameraMessage.innerHTML =
                "<p>Camera access failed. Please allow permission and try again.</p>";
        }

        console.error("Camera error:", error);
    }
}

// STOP CAMERA
function stopCamera() {

    if (video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }

    cameraAvailable = false;
    aiEnabled = false;
    latestResults = [];

    aiCheckbox.checked = false;
    aiCheckbox.disabled = true;

    captureBtn.disabled = true;
    stopCameraBtn.disabled = true;
    startCameraBtn.disabled = false;

    startCameraBtn.innerHTML =
        '<i class="fa-solid fa-video"></i> Turn Camera ON';

    cameraStatus.textContent = "OFF";
    cameraStatus.classList.remove("active-status");

    aiStatus.textContent = "OFF";
    objectCount.textContent = "0";

    detectionResults.innerHTML =
        "<p>Start your camera to see detection results.</p>";

    ctx1.clearRect(0, 0, c1.width, c1.height);

    if (cameraMessage) {
        cameraMessage.style.display = "flex";
        cameraMessage.innerHTML =
            '<i class="fa-solid fa-camera"></i><p>Camera is turned OFF</p>';
    }
}

// CHECK CAMERA AND MODEL STATUS
function updateReadyState() {

    if (modelIsLoaded) {
        loadingText.textContent = "AI Model Ready";
    }

    if (modelIsLoaded && cameraAvailable) {
        aiCheckbox.disabled = false;
        captureBtn.disabled = false;
        aiStatus.textContent = "Ready";
    }
}

// AI DETECTION ON/OFF
function toggleAi() {

    aiEnabled = aiCheckbox.checked;

    aiStatus.textContent = aiEnabled
        ? "Detection ON"
        : "Detection OFF";

    if (!aiEnabled) {
        latestResults = [];
        objectCount.textContent = "0";
        detectionResults.innerHTML =
            "<p>AI detection is turned OFF.</p>";
    }
}

// FPS CONTROL
function changeFps() {

    const value = Number(fpsSlider.value);

    fps = 1000 / value;

    fpsValue.textContent = value;
}

// CAMERA FRAME LOOP
function timerCallback() {

    if (cameraAvailable && video.readyState >= 2) {

        setResolution();

        ctx1.drawImage(video, 0, 0, c1.width, c1.height);

        if (aiEnabled && !isDetecting && modelIsLoaded) {
            ai();
        }

        // Draw the latest detection boxes
        latestResults.forEach(item => {

            ctx1.strokeStyle = "#38bdf8";
            ctx1.lineWidth = 3;

            ctx1.strokeRect(
                item.x,
                item.y,
                item.width,
                item.height
            );

            ctx1.fillStyle = "#38bdf8";
            ctx1.font = "bold 15px Arial";

            ctx1.fillText(
                `${item.label} ${(item.confidence * 100).toFixed(1)}%`,
                item.x + 5,
                Math.max(18, item.y - 8)
            );
        });
    }

    setTimeout(timerCallback, fps);
}

// SET CANVAS RESOLUTION
function setResolution() {

    if (!video.videoWidth || !video.videoHeight) return;

    const maxWidth = Math.min(window.innerWidth * 0.9, 900);

    const scale = Math.min(1, maxWidth / video.videoWidth);

    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    if (c1.width !== width || c1.height !== height) {
        c1.width = width;
        c1.height = height;
    }
}

// DETECT OBJECTS
function ai() {

    if (isDetecting || !cameraAvailable) return;

    isDetecting = true;

    objectDetector.detect(c1, (error, results) => {

        isDetecting = false;

        if (!cameraAvailable) return;

        if (error || !results) {
            console.error("Detection error:", error);
            return;
        }

        latestResults = results;

        objectCount.textContent = results.length;

        detectionResults.innerHTML = "";

        if (results.length === 0) {
            detectionResults.innerHTML =
                "<p>No objects detected.</p>";
        }

        results.forEach(item => {

            const confidence =
                (item.confidence * 100).toFixed(1);

            const resultItem = document.createElement("div");

            resultItem.className = "detection-item";

            resultItem.textContent =
                `${item.label} — ${confidence}% confidence`;

            detectionResults.appendChild(resultItem);
        });

        if (results.length > 0) {
            addToHistory(results);
        }
    });
}

// DETECTION HISTORY
function addToHistory(results) {

    const labels = [
        ...new Set(results.map(item => item.label))
    ];

    const entry = {
        time: new Date().toLocaleTimeString(),
        labels: labels.join(", ")
    };

    const lastEntry = detectionHistory[0];

    // Avoid adding the same objects repeatedly
    if (lastEntry && lastEntry.labels === entry.labels) return;

    detectionHistory.unshift(entry);

    detectionHistory = detectionHistory.slice(0, 10);

    historyList.innerHTML = "";

    detectionHistory.forEach(item => {

        const li = document.createElement("li");

        li.textContent = `${item.time} — ${item.labels}`;

        historyList.appendChild(li);
    });
}

// CAPTURE IMAGE
function captureImage() {

    if (!cameraAvailable) return;

    const link = document.createElement("a");

    link.download = `AI-Detection-${Date.now()}.png`;

    link.href = c1.toDataURL("image/png");

    link.click();
}

// BUTTON EVENTS
startCameraBtn.addEventListener("click", camera);
stopCameraBtn.addEventListener("click", stopCamera);

captureBtn.addEventListener("click", captureImage);

aiCheckbox.addEventListener("change", toggleAi);
fpsSlider.addEventListener("input", changeFps);

// START APPLICATION WITHOUT STARTING CAMERA
window.addEventListener("load", () => {

    changeFps();

    timerCallback();

    cameraStatus.textContent = "OFF";
    aiStatus.textContent = "OFF";

    startCameraBtn.disabled = false;
    stopCameraBtn.disabled = true;
    captureBtn.disabled = true;
    aiCheckbox.disabled = true;

});
