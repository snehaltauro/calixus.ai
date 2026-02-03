const robot = document.getElementById("robot");
const head = document.getElementById("head");
const body = document.getElementById("body");
const leftEye = document.getElementById("eye-left");
const rightEye = document.getElementById("eye-right");
const speech = document.getElementById("speech");
const status = document.getElementById("status");
const toggleCamera = document.getElementById("toggle-camera");
const video = document.getElementById("video");

const idleMessages = [
  "I'm here if you need guidance.",
  "Ready to explore?",
  "Move your cursor and I'll follow.",
];

let idleTimer;
let cameraActive = false;
let handController;
let camera;

const setSpeech = (message) => {
  speech.textContent = message;
};

const resetIdle = () => {
  window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    setSpeech(idleMessages[Math.floor(Math.random() * idleMessages.length)]);
  }, 7000);
};

const moveEyes = (x, y) => {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const offsetX = clamp(x, -12, 12);
  const offsetY = clamp(y, -10, 10);

  leftEye.querySelector(".pupil").style.transform = `translate(${offsetX}px, ${offsetY}px)`;
  rightEye.querySelector(".pupil").style.transform = `translate(${offsetX}px, ${offsetY}px)`;
};

const onPointerMove = (event) => {
  const bounds = body.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;

  const deltaX = event.clientX - centerX;
  const deltaY = event.clientY - centerY;

  const rotationX = (deltaY / bounds.height) * 12;
  const rotationY = (deltaX / bounds.width) * 12;

  head.style.transform = `rotateX(${rotationX}deg) rotateY(${rotationY}deg)`;
  body.style.transform = `rotateX(${rotationX * 0.4}deg) rotateY(${rotationY * 0.4}deg)`;

  moveEyes(deltaX / 15, deltaY / 15);

  if (Math.abs(deltaX) < 40 && Math.abs(deltaY) < 40) {
    robot.style.transform = "translateY(8px) scale(1.02)";
  } else {
    robot.style.transform = "";
  }

  resetIdle();
};

const onClick = () => {
  robot.classList.remove("nod");
  void robot.offsetWidth;
  robot.classList.add("nod");
  setSpeech("Nice click! I'm listening.");
  resetIdle();
};

const onFastMove = () => {
  setSpeech("Woah! That was quick. Curious about something?");
  resetIdle();
};

let lastMove = 0;
window.addEventListener("pointermove", (event) => {
  const now = performance.now();
  if (now - lastMove < 30) {
    onFastMove();
  }
  lastMove = now;
  onPointerMove(event);
});

window.addEventListener("click", onClick);

const handleGesture = (gesture) => {
  robot.classList.remove("happy", "standby", "listening");

  switch (gesture) {
    case "open_palm":
      setSpeech("Hello there! Welcome to Calixus.ai.");
      break;
    case "thumbs_up":
      robot.classList.add("happy");
      setSpeech("Awesome! I'm glad you like it.");
      break;
    case "pointing":
      setSpeech("Got it. I'll look that way.");
      break;
    case "fist":
      robot.classList.add("standby");
      setSpeech("Standing by. Wave when you're ready.");
      break;
    case "two_hands":
      robot.classList.add("listening");
      setSpeech("Listening mode activated. Ask away!");
      break;
    default:
      setSpeech("I'm tracking your gestures.");
      break;
  }

  resetIdle();
};

const detectGesture = (landmarks) => {
  if (!landmarks || landmarks.length === 0) {
    return null;
  }

  const isFingerExtended = (tip, pip, mcp) => {
    return tip.y < pip.y && pip.y < mcp.y;
  };

  const [hand] = landmarks;
  const thumbTip = hand[4];
  const thumbIp = hand[3];
  const thumbMcp = hand[2];
  const indexTip = hand[8];
  const indexPip = hand[6];
  const indexMcp = hand[5];
  const middleTip = hand[12];
  const middlePip = hand[10];
  const middleMcp = hand[9];
  const ringTip = hand[16];
  const ringPip = hand[14];
  const ringMcp = hand[13];
  const pinkyTip = hand[20];
  const pinkyPip = hand[18];
  const pinkyMcp = hand[17];

  const indexExtended = isFingerExtended(indexTip, indexPip, indexMcp);
  const middleExtended = isFingerExtended(middleTip, middlePip, middleMcp);
  const ringExtended = isFingerExtended(ringTip, ringPip, ringMcp);
  const pinkyExtended = isFingerExtended(pinkyTip, pinkyPip, pinkyMcp);
  const thumbExtended = thumbTip.x < thumbIp.x && thumbIp.x < thumbMcp.x;

  if (indexExtended && middleExtended && ringExtended && pinkyExtended && thumbExtended) {
    if (landmarks.length > 1) {
      return "two_hands";
    }
    return "open_palm";
  }

  if (thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return "thumbs_up";
  }

  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return "pointing";
  }

  if (!indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return "fist";
  }

  return "unknown";
};

const setupCamera = async () => {
  status.textContent = "Camera: starting";
  handController = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  handController.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });

  handController.onResults((results) => {
    const gesture = detectGesture(results.multiHandLandmarks || []);
    if (gesture) {
      handleGesture(gesture);
    }
  });

  camera = new Camera(video, {
    onFrame: async () => {
      await handController.send({ image: video });
    },
    width: 640,
    height: 480,
  });

  await camera.start();
  status.textContent = "Camera: active";
};

const stopCamera = () => {
  if (camera) {
    camera.stop();
  }
  status.textContent = "Camera: off";
};

toggleCamera.addEventListener("click", async () => {
  if (!cameraActive) {
    try {
      await setupCamera();
      cameraActive = true;
      toggleCamera.textContent = "Disable camera gestures";
    } catch (error) {
      status.textContent = "Camera: unavailable";
      setSpeech("I couldn't access the camera. Check permissions.");
    }
  } else {
    stopCamera();
    cameraActive = false;
    toggleCamera.textContent = "Enable camera gestures";
  }
});

resetIdle();
