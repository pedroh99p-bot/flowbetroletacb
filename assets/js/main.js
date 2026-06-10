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

const TOTAL_SPINS = 3;
const SEGMENT_COUNT = 8;
const SEGMENT_ANGLE = 360 / SEGMENT_COUNT;
const SPIN_FADE_MS = 220;
const SPIN_START_RATE = 1.18;
const SPIN_END_RATE = 0.74;
const SPIN_MID_VOLUME = 0.18;

const SPIN_SEQUENCE = [
  {
    result: "loss",
    targetSegment: 4,
    durationMs: 4300,
    fullTurns: 6,
    event: "SpinFirstClick",
    startMessage: "Girando para revelar sua chance...",
    buttonText: "GIRANDO",
    feedbackTitle: "QUASE LA!",
    feedbackText: "Voce ainda tem 2 giros disponiveis para tentar desbloquear sua oferta.",
    feedbackCta: "GIRAR NOVAMENTE",
    afterMessage: "Quase! Voce ainda tem 2 giros disponiveis.",
    attemptsLabel: "2 giros disponiveis",
  },
  {
    result: "loss",
    targetSegment: 7,
    durationMs: 5200,
    fullTurns: 7,
    event: "SpinSecondClick",
    startMessage: "Foi por pouco. Preparando o proximo resultado...",
    buttonText: "GIRANDO",
    feedbackTitle: "FOI POR POUCO!",
    feedbackText: "Ultimo giro disponivel. Continue para tentar liberar sua oferta especial.",
    feedbackCta: "FAZER ULTIMO GIRO",
    afterMessage: "Foi por pouco! Ultimo giro disponivel.",
    attemptsLabel: "1 giro disponivel",
  },
  {
    result: "bonus",
    targetSegment: 0,
    durationMs: 6100,
    fullTurns: 7,
    event: "SpinThirdClick",
    startMessage: "Ultimo giro em andamento...",
    buttonText: "GIRANDO",
    afterMessage: "Oferta desbloqueada! Ative R$200 em saldo bonus com deposito de R$20.",
    attemptsLabel: "Oferta desbloqueada",
  },
];

window.CONFIG = CONFIG;

const wheel = document.querySelector("#wheel");
const spinButton = document.querySelector("#spinButton");
const spinButtonText = spinButton.querySelector(".spin-button-text");
const attemptsText = document.querySelector("#attemptsText");
const resultMessage = document.querySelector("#resultMessage");
const introModal = document.querySelector("#introModal");
const introClose = document.querySelector("#introClose");
const introStart = document.querySelector("#introStart");
const feedbackModal = document.querySelector("#feedbackModal");
const feedbackTitle = document.querySelector("#feedbackTitle");
const feedbackText = document.querySelector("#feedbackText");
const feedbackCta = document.querySelector("#feedbackCta");
const rewardModal = document.querySelector("#rewardModal");
const offerTimer = document.querySelector("#offerTimer");
const confettiCanvas = document.querySelector("#confettiCanvas");
const registerCta = document.querySelector("#registerCta");

const AUDIO_PATHS = {
  click: "assets/audio/click.mp3",
  tick: "assets/audio/tick.mp3",
  spin: "assets/audio/spin.mp3",
  almost: "assets/audio/almost.mp3",
  win: "assets/audio/win.mp3",
  popup: "assets/audio/popup.mp3",
};

const audioState = {
  context: null,
  availability: {},
  probes: {},
  warned: new Set(),
  sounds: {},
  spinController: null,
  unlocked: false,
};

let spinsUsed = 0;
let currentRotation = 0;
let isSpinning = false;
let rewardUnlocked = false;
let timerId;
let confettiFrame;

registerCta.href = CTA_URL;

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function easeInOutCubic(value) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function setWheelAngle(angle) {
  wheel.style.setProperty("--wheel-angle", `${angle}deg`);
  wheel.style.setProperty("--wheel-counter-angle", `${-angle}deg`);
}

function getTargetRotation(segmentIndex, fullTurns) {
  const targetModulo = normalizeAngle(-segmentIndex * SEGMENT_ANGLE);
  const currentModulo = normalizeAngle(currentRotation);
  const deltaModulo = normalizeAngle(targetModulo - currentModulo);

  return currentRotation + fullTurns * 360 + deltaModulo;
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

function unlockAudio() {
  audioState.unlocked = true;
  getAudioContext();

  Object.values(audioState.sounds).forEach((sound) => {
    sound.load();
  });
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

function playTone(frequency, duration, type, volume, delay = 0) {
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

function playFileCue(name, volume, playbackRate = 1) {
  const sound = getFileSound(name);

  if (!sound) {
    return false;
  }

  try {
    const cue = name === "tick" ? sound.cloneNode(true) : sound;
    cue.pause();
    cue.currentTime = 0;
    cue.volume = volume;
    cue.playbackRate = playbackRate;
    const playRequest = cue.play();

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

function getSpinEnvelope(progress) {
  if (progress < 0.22) {
    const phase = progress / 0.22;
    return {
      tickFrequency: lerp(360, 920, phase),
      tickDuration: lerp(0.028, 0.04, phase),
      tickVolume: lerp(0.018, 0.04, phase),
      rate: lerp(SPIN_START_RATE, 1.06, phase),
      volume: lerp(0.04, SPIN_MID_VOLUME, phase),
    };
  }

  if (progress < 0.74) {
    const phase = (progress - 0.22) / 0.52;
    return {
      tickFrequency: lerp(920, 700, phase),
      tickDuration: lerp(0.04, 0.034, phase),
      tickVolume: lerp(0.04, 0.03, phase),
      rate: lerp(1.06, 0.96, phase),
      volume: lerp(SPIN_MID_VOLUME, 0.14, phase),
    };
  }

  const phase = (progress - 0.74) / 0.26;
  return {
    tickFrequency: lerp(700, 300, phase),
    tickDuration: lerp(0.034, 0.024, phase),
    tickVolume: lerp(0.03, 0.014, phase),
    rate: lerp(0.96, SPIN_END_RATE, phase),
    volume: lerp(0.14, 0.03, phase),
  };
}

function playClickSound() {
  if (playFileCue("click", 0.36)) {
    return;
  }

  playTone(920, 0.045, "square", 0.032);
}

function playPopupSound() {
  if (playFileCue("popup", 0.34)) {
    return;
  }

  playTone(660, 0.05, "triangle", 0.026);
  playTone(940, 0.08, "triangle", 0.026, 0.035);
}

function playSegmentTick(envelope) {
  if (playFileCue("tick", clamp(envelope.tickVolume * 1.9, 0.03, 0.08), clamp(envelope.rate, 0.78, 1.2))) {
    return;
  }

  playTone(envelope.tickFrequency, envelope.tickDuration, "triangle", envelope.tickVolume);
}

function playAlmostSound() {
  if (playFileCue("almost", 0.48)) {
    return;
  }

  [
    [520, 0.11, 0],
    [460, 0.13, 0.08],
    [390, 0.16, 0.17],
  ].forEach(([frequency, duration, delay]) => {
    playTone(frequency, duration, "triangle", 0.05, delay);
  });
}

function playWinSound() {
  if (playFileCue("win", 0.62)) {
    return;
  }

  [
    [440, 0.11, 0],
    [620, 0.12, 0.08],
    [820, 0.14, 0.16],
    [1080, 0.2, 0.24],
  ].forEach(([frequency, duration, delay]) => {
    playTone(frequency, duration, "triangle", 0.068, delay);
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

function startSpinLoopSound(durationMs) {
  const spinSound = getFileSound("spin");

  if (!spinSound) {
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
        warnAudioOnce("spin-play", "nao foi possivel tocar spin.mp3.");
      });
    }

    const controller = {
      audio: spinSound,
      startTime: performance.now(),
      durationMs,
      rafId: 0,
    };

    audioState.spinController = controller;
    controller.rafId = requestAnimationFrame(() => updateFileSpinEnvelope(controller));
  } catch (error) {
    warnAudioOnce("spin-play", "nao foi possivel tocar spin.mp3.");
  }
}

function stopSpinSoundWithFade(fadeMs = SPIN_FADE_MS) {
  const controller = audioState.spinController;

  if (!controller) {
    return;
  }

  cleanupSpinController();

  const startVolume = controller.audio.volume;
  const startRate = controller.audio.playbackRate;
  const startedAt = performance.now();

  function fadeStep() {
    const progress = clamp((performance.now() - startedAt) / fadeMs, 0, 1);
    controller.audio.volume = lerp(startVolume, 0.001, progress);
    controller.audio.playbackRate = lerp(startRate, SPIN_END_RATE, progress);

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
}

function updateAttempts(label) {
  const remaining = TOTAL_SPINS - spinsUsed;
  attemptsText.textContent = label || `${remaining} ${remaining === 1 ? "giro disponivel" : "giros disponiveis"}`;
}

function setMessage(message, isWin = false) {
  resultMessage.textContent = message;
  resultMessage.classList.toggle("is-win", isWin);
}

function setSpinButtonState(label, disabled) {
  spinButton.disabled = disabled;
  spinButtonText.textContent = label;
}

function closeIntroModal() {
  introModal.hidden = true;
  unlockAudio();
  playPopupSound();
  setMessage("Toque no centro para girar sua primeira chance.");
  trackEvent("IntroOfferClosed");
}

function closeFeedbackModal() {
  feedbackModal.hidden = true;
  playPopupSound();
  setSpinButtonState(spinsUsed === 2 ? "ULTIMO GIRO" : "GIRAR NOVAMENTE", false);
  setMessage(spinsUsed === 2 ? "Ultimo giro disponivel." : "Toque para girar novamente.");
  spinButton.focus({ preventScroll: true });
}

function openFeedbackModal(spin) {
  feedbackTitle.textContent = spin.feedbackTitle;
  feedbackText.textContent = spin.feedbackText;
  feedbackCta.textContent = spin.feedbackCta;
  feedbackModal.hidden = false;
  playPopupSound();
  playAlmostSound();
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
  const colors = ["#ffffff", "#65e7ff", "#35ff87", "#ffd447"];
  const particles = Array.from({ length: 48 }, () => ({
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
  setSpinButtonState("RESGATAR", false);
  setMessage("Oferta desbloqueada. Ative seu bonus agora.", true);
  updateAttempts("Oferta desbloqueada");
  playPopupSound();
  playWinSound();
  startTimer();
  startConfetti();

  if (isFirstOpen) {
    trackEvent("RewardShown", {
      round: spinsUsed,
      offer: "deposit_20_bonus_200",
    });
  }
}

function finishSpin(spin) {
  stopSpinSoundWithFade();
  isSpinning = false;
  spinsUsed += 1;
  updateAttempts(spin.attemptsLabel);
  setMessage(spin.afterMessage, spin.result === "bonus");

  if (spin.result === "bonus") {
    openRewardModal();
    return;
  }

  setSpinButtonState(spinsUsed === 2 ? "ULTIMO GIRO" : "GIRAR NOVAMENTE", false);
  openFeedbackModal(spin);
}

function animateWheelTo(targetRotation, durationMs, onFinish) {
  const startRotation = currentRotation;
  const startTime = performance.now();
  let lastBoundary = Math.floor(startRotation / SEGMENT_ANGLE);
  let lastTickAt = 0;

  function step(now) {
    const rawProgress = clamp((now - startTime) / durationMs, 0, 1);
    const easedProgress = easeInOutCubic(rawProgress);
    const nextRotation = lerp(startRotation, targetRotation, easedProgress);
    const currentBoundary = Math.floor(nextRotation / SEGMENT_ANGLE);

    setWheelAngle(nextRotation);

    if (currentBoundary > lastBoundary && now - lastTickAt > 28) {
      playSegmentTick(getSpinEnvelope(rawProgress));
      lastBoundary = currentBoundary;
      lastTickAt = now;
    }

    if (rawProgress < 1) {
      requestAnimationFrame(step);
      return;
    }

    currentRotation = targetRotation;
    setWheelAngle(currentRotation);
    onFinish();
  }

  requestAnimationFrame(step);
}

function spinWheel() {
  unlockAudio();

  if (isSpinning) {
    return;
  }

  if (rewardUnlocked) {
    openRewardModal();
    return;
  }

  const spin = SPIN_SEQUENCE[spinsUsed];

  if (!spin) {
    return;
  }

  const targetRotation = getTargetRotation(spin.targetSegment, spin.fullTurns);
  isSpinning = true;
  setSpinButtonState(spin.buttonText, true);
  setMessage(spin.startMessage);
  playClickSound();
  startSpinLoopSound(spin.durationMs);

  trackEvent(spin.event, {
    round: spinsUsed + 1,
    remainingBeforeSpin: TOTAL_SPINS - spinsUsed,
    offer: "deposit_20_bonus_200",
  });

  animateWheelTo(targetRotation, spin.durationMs, () => finishSpin(spin));
}

introClose.addEventListener("click", closeIntroModal);
introStart.addEventListener("click", closeIntroModal);
feedbackCta.addEventListener("click", closeFeedbackModal);

registerCta.addEventListener("click", () => {
  trackEvent("RegisterClick", { url: CTA_URL, offer: "deposit_20_bonus_200" });
  trackEvent("TelegramClick", { url: CTA_URL, legacy: true });
});

spinButton.addEventListener("click", spinWheel);
document.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });

trackEvent("PageView", {
  gtmId: GTM_ID,
  metaPixelId: META_PIXEL_ID,
  tiktokPixelId: TIKTOK_PIXEL_ID,
  offer: "deposit_20_bonus_200",
});
primeAudioAvailability();
setWheelAngle(0);
updateAttempts();
