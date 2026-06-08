const CONFIG = {
  CTA_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
  TELEGRAM_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
  GTM_ID: "",
  META_PIXEL_ID: "36368843496064161",
  TIKTOK_PIXEL_ID: "",
  USE_AUDIO_FILES: false,
  ...(window.CONFIG || {}),
};

const CTA_URL = CONFIG.CTA_URL || CONFIG.TELEGRAM_URL;
const TELEGRAM_URL = CTA_URL;
const GTM_ID = CONFIG.GTM_ID;
const META_PIXEL_ID = CONFIG.META_PIXEL_ID;
const TIKTOK_PIXEL_ID = CONFIG.TIKTOK_PIXEL_ID;
const USE_AUDIO_FILES = CONFIG.USE_AUDIO_FILES;

window.CONFIG = CONFIG;

const wheel = document.querySelector("#wheel");
const spinButton = document.querySelector("#spinButton");
const spinButtonText = spinButton.querySelector(".spin-button-text");
const attemptsText = document.querySelector("#attemptsText");
const resultMessage = document.querySelector("#resultMessage");
const rewardModal = document.querySelector("#rewardModal");
const offerTimer = document.querySelector("#offerTimer");
const confettiCanvas = document.querySelector("#confettiCanvas");
const registerCta = document.querySelector("#registerCta");

const AUDIO_PATHS = {
  click: "/assets/audio/click.mp3",
  spin: "/assets/audio/spin.mp3",
  win: "/assets/audio/win.mp3",
};

const sounds = USE_AUDIO_FILES ? {
  click: new Audio(AUDIO_PATHS.click),
  spin: new Audio(AUDIO_PATHS.spin),
  win: new Audio(AUDIO_PATHS.win),
} : {
  click: null,
  spin: null,
  win: null,
};

let round = 0;
let attempts = 2;
let currentRotation = 0;
let isSpinning = false;
let rewardUnlocked = false;
let timerId;
let confettiFrame;
let audioContext;
let spinTone;

if (sounds.spin) {
  sounds.spin.loop = true;
}
registerCta.href = CTA_URL;

function trackEvent(eventName, params = {}) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: eventName, ...params });

  if (typeof window.fbq === "function") {
    window.fbq("trackCustom", eventName, params);
  }

  if (window.ttq && typeof window.ttq.track === "function") {
    window.ttq.track(eventName, params);
  }
}

function getAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) {
    return null;
  }

  if (!audioContext) {
    audioContext = new AudioContext();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }

  return audioContext;
}

function playTone(frequency, duration, type = "sine", volume = 0.06, delay = 0) {
  const context = getAudioContext();

  if (!context) {
    return;
  }

  const startAt = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration);
}

function playSyntheticSound(name) {
  if (name === "click") {
    playTone(880, 0.055, "square", 0.035);
    return;
  }

  if (name === "spin") {
    const context = getAudioContext();

    if (!context || spinTone) {
      return;
    }

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(118, context.currentTime);
    oscillator.frequency.linearRampToValueAtTime(178, context.currentTime + 0.25);
    gain.gain.setValueAtTime(0.018, context.currentTime);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    spinTone = { oscillator, gain };
    return;
  }

  if (name === "win") {
    [440, 620, 780, 1040].forEach((frequency, index) => {
      playTone(frequency, 0.13, "triangle", 0.06, index * 0.09);
    });
  }
}

function playFileSound(name) {
  const sound = sounds[name];

  if (!sound) {
    return;
  }

  try {
    sound.currentTime = 0;
    const playRequest = sound.play();

    if (playRequest && typeof playRequest.catch === "function") {
      playRequest.catch(() => {});
    }
  } catch (error) {
    // Missing files, unsupported codecs, or autoplay limits should not block the page.
  }
}

function playSound(name) {
  if (USE_AUDIO_FILES) {
    playFileSound(name);
    return;
  }

  playSyntheticSound(name);
}

function stopSpinSound() {
  try {
    if (sounds.spin) {
      sounds.spin.pause();
      sounds.spin.currentTime = 0;
    }
  } catch (error) {
    // Audio fallback only.
  }

  if (spinTone) {
    try {
      spinTone.gain.gain.exponentialRampToValueAtTime(0.001, getAudioContext().currentTime + 0.12);
      spinTone.oscillator.stop(getAudioContext().currentTime + 0.14);
    } catch (error) {
      // Synthetic audio fallback only.
    }

    spinTone = null;
  }
}

function updateAttempts(label) {
  attemptsText.textContent = label || `Tentativas restantes: ${attempts}`;
}

function setMessage(message, isWin = false) {
  resultMessage.textContent = message;
  resultMessage.classList.toggle("is-win", isWin);
}

function startTimer(durationInSeconds = 299) {
  let remaining = durationInSeconds;
  clearInterval(timerId);

  function renderTimer() {
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const seconds = String(remaining % 60).padStart(2, "0");
    offerTimer.textContent = `${minutes}:${seconds}`;
    remaining = Math.max(remaining - 1, 0);
  }

  renderTimer();
  timerId = setInterval(renderTimer, 1000);
}

function startConfetti() {
  const context = confettiCanvas.getContext("2d");
  const colors = ["#ffffff", "#65e7ff", "#00b7ff"];
  const particles = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random() * -0.7,
    size: 3 + Math.random() * 4,
    speed: 0.006 + Math.random() * 0.012,
    drift: -0.004 + Math.random() * 0.008,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI,
  }));

  function resizeCanvas() {
    confettiCanvas.width = window.innerWidth * window.devicePixelRatio;
    confettiCanvas.height = window.innerHeight * window.devicePixelRatio;
    context.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }

  function draw() {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);

    particles.forEach((particle) => {
      particle.x += particle.drift;
      particle.y += particle.speed;
      particle.rotation += 0.055;

      if (particle.y > 1.08) {
        particle.y = -0.08;
        particle.x = Math.random();
      }

      const x = particle.x * window.innerWidth;
      const y = particle.y * window.innerHeight;
      context.save();
      context.translate(x, y);
      context.rotate(particle.rotation);
      context.fillStyle = particle.color;
      context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 1.7);
      context.restore();
    });

    confettiFrame = requestAnimationFrame(draw);
  }

  cancelAnimationFrame(confettiFrame);
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas, { passive: true });
  draw();
}

function openRewardModal() {
  rewardUnlocked = true;
  rewardModal.hidden = false;
  spinButton.disabled = false;
  spinButtonText.textContent = "RESGATAR";
  setMessage("50 giros grátis liberados.", true);
  updateAttempts("Recompensa liberada");
  startTimer();
  startConfetti();
  trackEvent("RewardShown", { round });
}

function finishSpin() {
  stopSpinSound();
  isSpinning = false;

  if (round === 1) {
    attempts = 1;
    updateAttempts("Rodada final liberada");
    setMessage("Quase! Você desbloqueou sua rodada final.");
    spinButton.disabled = false;
    spinButtonText.textContent = "GIRAR NOVAMENTE";
    return;
  }

  attempts = 0;
  updateAttempts("Recompensa liberada");
  playSound("win");
  openRewardModal();
}

function spinWheel() {
  if (isSpinning) {
    return;
  }

  if (rewardUnlocked) {
    openRewardModal();
    return;
  }

  round += 1;
  isSpinning = true;
  spinButton.disabled = true;
  spinButtonText.textContent = "GIRANDO";
  playSound("click");
  playSound("spin");

  const isFinalRound = round === 2;
  const targetRotation = isFinalRound ? 1980 : 1710;
  const duration = isFinalRound ? "5.25s" : "4.15s";

  trackEvent(isFinalRound ? "SpinSecondClick" : "SpinFirstClick", { round });

  currentRotation += targetRotation;
  wheel.style.transitionDuration = duration;
  wheel.style.transform = `rotate(${currentRotation}deg)`;
  setMessage(isFinalRound ? "Girando para revelar sua recompensa..." : "Girando...");
}

registerCta.addEventListener("click", () => {
  trackEvent("RegisterClick", { url: CTA_URL });
  trackEvent("TelegramClick", { url: CTA_URL, legacy: true });
});

spinButton.addEventListener("click", spinWheel);
wheel.addEventListener("transitionend", finishSpin);

trackEvent("PageView", {
  gtmId: GTM_ID,
  metaPixelId: META_PIXEL_ID,
  tiktokPixelId: TIKTOK_PIXEL_ID,
});
updateAttempts();
