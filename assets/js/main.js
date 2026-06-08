const wheel = document.querySelector("#wheel");
const spinButton = document.querySelector("#spinButton");
const statusMessage = document.querySelector("#statusMessage");
const resultModal = document.querySelector("#resultModal");

const sounds = {
  click: new Audio("./assets/audio/click.mp3"),
  spin: new Audio("./assets/audio/spin.mp3"),
  win: new Audio("./assets/audio/win.mp3"),
};

let round = 0;
let currentRotation = 0;
let isSpinning = false;

function playSound(name) {
  const sound = sounds[name];

  if (!sound) {
    return;
  }

  sound.currentTime = 0;
  sound.play().catch(() => {
    // Missing files or blocked autoplay should never break the experience.
  });
}

function setStatus(message) {
  statusMessage.textContent = message;
}

function finishRound() {
  isSpinning = false;
  spinButton.disabled = false;

  if (round === 1) {
    setStatus("Quase! Voce ganhou mais uma tentativa.");
    spinButton.textContent = "Girar novamente";
    return;
  }

  setStatus("Premio liberado!");
  playSound("win");
  resultModal.hidden = false;
}

function spinWheel() {
  if (isSpinning || round >= 2) {
    return;
  }

  isSpinning = true;
  round += 1;
  spinButton.disabled = true;
  playSound("click");
  playSound("spin");

  const targetRotation = round === 1 ? 1085 : 2520;
  currentRotation += targetRotation;
  wheel.style.transform = `rotate(${currentRotation}deg)`;
  setStatus(round === 1 ? "Girando..." : "Valendo 50 giros gratis...");
}

spinButton.addEventListener("click", spinWheel);
wheel.addEventListener("transitionend", finishRound);
