const CONFIG = {
  CTA_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
  TELEGRAM_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
  GTM_ID: "",
  META_PIXEL_ID: "36368843496064161",
  TIKTOK_PIXEL_ID: "",
  USE_AUDIO_FILES: true,
  ...(window.CONFIG || {}),
};

const CTA_URL = CONFIG.CTA_URL || CONFIG.TELEGRAM_URL;
const GTM_ID = CONFIG.GTM_ID;
const META_PIXEL_ID = CONFIG.META_PIXEL_ID;
const TIKTOK_PIXEL_ID = CONFIG.TIKTOK_PIXEL_ID;
const USE_AUDIO_FILES = CONFIG.USE_AUDIO_FILES;

const FIRST_SPIN_DURATION = 4200;
const SECOND_SPIN_DURATION = 5200;
const SPIN_FADE_MS = 220;
const SPIN_START_RATE = 1.22;
const SPIN_MID_RATE = 1.0;
const SPIN_END_RATE = 0.72;
const SPIN_START_VOLUME = 0.08;
const SPIN_MID_VOLUME = 0.2;
const SPIN_END_VOLUME = 0.06;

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
  almost: "/assets/audio/almost.mp3",
  win: "/assets/audio/win.mp3",
};

const audioState = {
  context: null,
  availability: {},
  probes: {},
  warned: new Set(),
  sounds: {},
  spinController: null,
};

let round = 0;
let attempts = 2;
let currentRotation = 0;
let isSpinning = false;
let rewardUnlocked = false;
let timerId;
let confettiFrame;

registerCta.href = CTA_URL;

function setWheelAngle(angle, durationMs) {
  wheel.style.setProperty("--wheel-angle", `${angle}deg`);
  wheel.style.setProperty("--wheel-counter-angle", `${-angle}deg`);
  wheel.style.setProperty("--spin-duration", `${durationMs}ms`);
}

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

function warnAudioOnce(key, message) {
  if (audioState.warned.has(key)) {
    return;
  }

  audioState.warned.add(key);
  console.warn(`[audio] ${message}`);
}

function shouldUseAudioFiles() {
  return USE_AUDIO_FILES && /^https?:$/.test(window.location.protocol);
}

function primeAudioAvailability() {
  if (!shouldUseAudioFiles()) {
    return;
  }

  Object.keys(AUDIO_PATHS).forEach((name) => {
    probeAudioAvailability(name);
  });
}

function probeAudioAvailability(name) {
  if (!shouldUseAudioFiles()) {
    return Promise.resolve(false);
  }

  if (typeof audioState.availability[name] === "boolean") {
    return Promise.resolve(audioState.availability[name]);
  }

  if (audioState.probes[name]) {
    return audioState.probes[name];
  }

  audioState.probes[name] = fetch(AUDIO_PATHS[name], {
    method: "HEAD",
    cache: "no-store",
  })
    .then((response) => {
      audioState.availability[name] = response.ok;

      if (!response.ok) {
        warnAudioOnce(name, `${name}.mp3 ausente, usando fallback sintetico.`);
      }

      return response.ok;
    })
    .catch(() => {
      audioState.availability[name] = false;
      warnAudioOnce(name, `${name}.mp3 indisponivel, usando fallback sintetico.`);
      return false;
    });

  return audioState.probes[name];
}

function getAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) {
    return null;
  }

  if (!audioState.context) {
    audioState.context = new AudioContext();
  }

  if (audioState.context.state === "suspended") {
    audioState.context.resume().catch(() => {});
  }

  return audioState.context;
}

function getFileSound(name) {
  if (!shouldUseAudioFiles() || !audioState.availability[name]) {
    return null;
  }

  if (!audioState.sounds[name]) {
    const sound = new Audio(AUDIO_PATHS[name]);
    sound.preload = "auto";

    if (name === "spin") {
      sound.loop = true;
    }

    audioState.sounds[name] = sound;
  }

  return audioState.sounds[name];
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getSpinEnvelope(progress) {
  if (progress < 0.18) {
    const phase = progress / 0.18;
    return {
      rate: lerp(SPIN_START_RATE, 1.08, phase),
      volume: lerp(SPIN_START_VOLUME, SPIN_MID_VOLUME, phase),
      frequency: lerp(126, 178, phase),
      gain: lerp(0.02, 0.045, phase),
    };
  }

  if (progress < 0.72) {
    const phase = (progress - 0.18) / 0.54;
    return {
      rate: lerp(1.08, SPIN_MID_RATE, phase),
      volume: lerp(SPIN_MID_VOLUME, 0.17, phase),
      frequency: lerp(178, 152, phase),
      gain: lerp(0.045, 0.03, phase),
    };
  }

  const phase = (progress - 0.72) / 0.28;
  return {
    rate: lerp(SPIN_MID_RATE, SPIN_END_RATE, phase),
    volume: lerp(0.17, SPIN_END_VOLUME, phase),
    frequency: lerp(152, 96, phase),
    gain: lerp(0.03, 0.01, phase),
  };
}

function playTone(frequency, duration, type, volume, delay) {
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

function playFileCue(name, volume) {
  const sound = getFileSound(name);

  if (!sound) {
    return false;
  }

  try {
    sound.pause();
    sound.currentTime = 0;
    sound.volume = volume;
    sound.playbackRate = 1;
    const playRequest = sound.play();

    if (playRequest && typeof playRequest.catch === "function") {
      playRequest.catch(() => {
        warnAudioOnce(`${name}-play`, `nao foi possivel tocar ${name}.mp3, usando fallback sintetico.`);
      });
    }

    return true;
  } catch (error) {
    warnAudioOnce(`${name}-play`, `nao foi possivel tocar ${name}.mp3, usando fallback sintetico.`);
    return false;
  }
}

function playClickSound() {
  if (playFileCue("click", 0.42)) {
    return;
  }

  playTone(920, 0.05, "square", 0.036, 0);
}

function playAlmostSound() {
  if (playFileCue("almost", 0.55)) {
    return;
  }

  [
    [520, 0.12, 0],
    [470, 0.14, 0.08],
    [410, 0.18, 0.16],
  ].forEach(([frequency, duration, delay]) => {
    playTone(frequency, duration, "triangle", 0.055, delay);
  });
}

function playWinSound() {
  if (playFileCue("win", 0.68)) {
    return;
  }

  [
    [440, 0.12, 0],
    [620, 0.12, 0.08],
    [820, 0.15, 0.16],
    [1080, 0.2, 0.24],
  ].forEach(([frequency, duration, delay]) => {
    playTone(frequency, duration, "triangle", 0.072, delay);
  });
}

function cleanupSpinController() {
  if (!audioState.spinController) {
    return;
  }

  if (audioState.spinController.rafId) {
    cancelAnimationFrame(audioState.spinController.rafId);
  }

  audioState.spinController = null;
}

function updateSyntheticSpinEnvelope(controller) {
  const progress = clamp((performance.now() - controller.startTime) / controller.durationMs, 0, 1);
  const envelope = getSpinEnvelope(progress);

  try {
    controller.oscillator.frequency.setValueAtTime(envelope.frequency, controller.context.currentTime);
    controller.gain.gain.setValueAtTime(envelope.gain, controller.context.currentTime);
  } catch (error) {
    warnAudioOnce("spin-synth-update", "falha ao atualizar o fallback sintetico do giro.");
  }

  if (progress < 1 && audioState.spinController === controller) {
    controller.rafId = requestAnimationFrame(() => updateSyntheticSpinEnvelope(controller));
  }
}

function updateFileSpinEnvelope(controller) {
  const progress = clamp((performance.now() - controller.startTime) / controller.durationMs, 0, 1);
  const envelope = getSpinEnvelope(progress);

  try {
    controller.audio.playbackRate = envelope.rate;
    controller.audio.volume = envelope.volume;
  } catch (error) {
    warnAudioOnce("spin-file-update", "falha ao atualizar o audio de giro, usando valores atuais.");
  }

  if (progress < 1 && audioState.spinController === controller) {
    controller.rafId = requestAnimationFrame(() => updateFileSpinEnvelope(controller));
  }
}

function startSyntheticSpinSound(durationMs) {
  const context = getAudioContext();

  if (!context) {
    return;
  }

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sawtooth";
  oscillator.frequency.setValueAtTime(126, context.currentTime);
  gain.gain.setValueAtTime(0.001, context.currentTime);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();

  const controller = {
    kind: "synthetic",
    context,
    oscillator,
    gain,
    startTime: performance.now(),
    durationMs,
    rafId: 0,
  };

  audioState.spinController = controller;
  controller.rafId = requestAnimationFrame(() => updateSyntheticSpinEnvelope(controller));
}

function startFileSpinSound(durationMs) {
  const spinSound = getFileSound("spin");

  if (!spinSound) {
    startSyntheticSpinSound(durationMs);
    return;
  }

  try {
    spinSound.pause();
    spinSound.currentTime = 0;
    spinSound.volume = 0.001;
    spinSound.playbackRate = SPIN_START_RATE;
    const playRequest = spinSound.play();

    if (playRequest && typeof playRequest.catch === "function") {
      playRequest.catch(() => {
        warnAudioOnce("spin-play", "nao foi possivel tocar spin.mp3, usando fallback sintetico.");
      });
    }

    const controller = {
      kind: "file",
      audio: spinSound,
      startTime: performance.now(),
      durationMs,
      rafId: 0,
    };

    audioState.spinController = controller;
    controller.rafId = requestAnimationFrame(() => updateFileSpinEnvelope(controller));
  } catch (error) {
    warnAudioOnce("spin-play", "nao foi possivel tocar spin.mp3, usando fallback sintetico.");
    startSyntheticSpinSound(durationMs);
  }
}

function startSpinSound(durationMs) {
  stopSpinSoundWithFade(0);

  if (shouldUseAudioFiles() && audioState.availability.spin) {
    startFileSpinSound(durationMs);
    return;
  }

  startSyntheticSpinSound(durationMs);
}

function stopSpinSoundWithFade(fadeMs = SPIN_FADE_MS) {
  const controller = audioState.spinController;

  if (!controller) {
    return;
  }

  cleanupSpinController();

  if (controller.kind === "file") {
    const startVolume = controller.audio.volume;
    const startRate = controller.audio.playbackRate;
    const startedAt = performance.now();

    function fadeStep() {
      const progress = clamp((performance.now() - startedAt) / fadeMs, 0, 1);
      const nextVolume = lerp(startVolume, 0.001, progress);
      const nextRate = lerp(startRate, SPIN_END_RATE, progress);
      controller.audio.volume = nextVolume;
      controller.audio.playbackRate = nextRate;

      if (progress < 1) {
        requestAnimationFrame(fadeStep);
        return;
      }

      controller.audio.pause();
      controller.audio.currentTime = 0;
      controller.audio.volume = SPIN_MID_VOLUME;
      controller.audio.playbackRate = 1;
    }

    requestAnimationFrame(fadeStep);
    return;
  }

  if (controller.kind === "synthetic") {
    try {
      const now = controller.context.currentTime;
      controller.gain.gain.cancelScheduledValues(now);
      controller.gain.gain.setValueAtTime(controller.gain.gain.value || 0.01, now);
      controller.gain.gain.exponentialRampToValueAtTime(0.001, now + fadeMs / 1000);
      controller.oscillator.frequency.cancelScheduledValues(now);
      controller.oscillator.frequency.setValueAtTime(controller.oscillator.frequency.value || 100, now);
      controller.oscillator.frequency.exponentialRampToValueAtTime(82, now + fadeMs / 1000);
      controller.oscillator.stop(now + fadeMs / 1000 + 0.02);
    } catch (error) {
      warnAudioOnce("spin-stop", "falha ao encerrar o fallback sintetico do giro.");
    }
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
  const isFirstOpen = !rewardUnlocked;
  rewardUnlocked = true;
  rewardModal.hidden = false;
  spinButton.disabled = false;
  spinButtonText.textContent = "RESGATAR";
  setMessage("50 giros gratis liberados.", true);
  updateAttempts("Recompensa liberada");
  startTimer();
  startConfetti();

  if (isFirstOpen) {
    trackEvent("RewardShown", { round });
  }
}

function finishSpin() {
  stopSpinSoundWithFade();
  isSpinning = false;

  if (round === 1) {
    attempts = 1;
    updateAttempts("Rodada final liberada");
    playAlmostSound();
    setMessage("Quase! Voce desbloqueou sua rodada final.");
    spinButton.disabled = false;
    spinButtonText.textContent = "GIRAR NOVAMENTE";
    return;
  }

  attempts = 0;
  updateAttempts("Recompensa liberada");
  playWinSound();
  openRewardModal();
}

function getSpinConfig(roundNumber) {
  if (roundNumber === 1) {
    return {
      durationMs: FIRST_SPIN_DURATION,
      rotationDelta: 1710,
      buttonText: "GIRANDO",
      message: "Girando...",
    };
  }

  return {
    durationMs: SECOND_SPIN_DURATION,
    rotationDelta: 1980,
    buttonText: "GIRANDO",
    message: "Girando para revelar sua recompensa...",
  };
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
  const spin = getSpinConfig(round);
  isSpinning = true;
  spinButton.disabled = true;
  spinButtonText.textContent = spin.buttonText;
  playClickSound();
  startSpinSound(spin.durationMs);

  trackEvent(round === 2 ? "SpinSecondClick" : "SpinFirstClick", { round });

  currentRotation += spin.rotationDelta;
  setWheelAngle(currentRotation, spin.durationMs);
  setMessage(spin.message);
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
primeAudioAvailability();
setWheelAngle(0, FIRST_SPIN_DURATION);
updateAttempts();
