const wheel = document.querySelector("#wheel");
const spinButton = document.querySelector("#spinButton");
const attemptsText = document.querySelector("#attemptsText");
const resultMessage = document.querySelector("#resultMessage");
const rewardModal = document.querySelector("#rewardModal");
const offerTimer = document.querySelector("#offerTimer");
const confettiCanvas = document.querySelector("#confettiCanvas");

const sounds = {
  click: new Audio("./assets/audio/click.mp3"),
  spin: new Audio("./assets/audio/spin.mp3"),
  win: new Audio("./assets/audio/win.mp3"),
};

let round = 0;
let attempts = 2;
let currentRotation = 0;
let isSpinning = false;
let rewardUnlocked = false;
let timerId;
let confettiFrame;

function playSound(name) {
  const sound = sounds[name];

  if (!sound) {
    return;
  }

  sound.currentTime = 0;
  sound.play().catch(() => {
    // Missing audio files or browser autoplay rules should not interrupt the funnel.
  });
}

function updateAttempts() {
  attemptsText.textContent = `Tentativas disponíveis: ${attempts}`;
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
  const colors = ["#ffffff", "#66e2ff", "#00b7ff"];
  const particles = Array.from({ length: 52 }, () => ({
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
      particle.rotation += 0.06;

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
  setMessage("50 giros grátis liberados.", true);
  spinButton.disabled = false;
  spinButton.querySelector("span").textContent = "RESGATAR";
  startTimer();
  startConfetti();
}

function finishSpin() {
  isSpinning = false;

  if (round === 1) {
    attempts = 1;
    updateAttempts();
    setMessage("Quase! Você desbloqueou uma segunda tentativa.");
    spinButton.disabled = false;
    spinButton.querySelector("span").textContent = "GIRAR NOVAMENTE";
    return;
  }

  attempts = 0;
  updateAttempts();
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
  playSound("click");
  playSound("spin");

  const isFinalRound = round === 2;
  const targetRotation = isFinalRound ? 2025 : 1305;
  const duration = isFinalRound ? "5.2s" : "4.1s";

  currentRotation += targetRotation;
  wheel.style.transitionDuration = duration;
  wheel.style.transform = `rotate(${currentRotation}deg)`;
  setMessage(isFinalRound ? "Girando valendo 50 giros grátis..." : "Girando...");
}

spinButton.addEventListener("click", spinWheel);
wheel.addEventListener("transitionend", finishSpin);
updateAttempts();
