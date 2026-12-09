const EMOJIS = ["🍕", "🚀", "🎧", "🐙", "🌙", "🔥", "🎲", "🍩"];

const board = document.getElementById("game-board");
const movesCountEl = document.getElementById("moves-count");
const timerDisplayEl = document.getElementById("timer-display");
const restartBtn = document.getElementById("restart-btn");
const winBanner = document.getElementById("win-banner");
const winMessage = document.getElementById("win-message");
const playAgainBtn = document.getElementById("play-again-btn");

let firstCard = null;
let secondCard = null;
let isLocked = false;
let moves = 0;
let matchedPairs = 0;
let secondsElapsed = 0;
let timerId = null;
let timerStarted = false;

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startTimer() {
  if (timerStarted) return;
  timerStarted = true;
  timerId = setInterval(() => {
    secondsElapsed++;
    timerDisplayEl.textContent = `${secondsElapsed}s`;
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function createCardElement(emoji, index) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.dataset.emoji = emoji;
  card.dataset.index = String(index);
  card.setAttribute("aria-label", "Hidden card");

  card.innerHTML = `
    <span class="card-inner">
      <span class="card-face card-back">?</span>
      <span class="card-face card-front">${emoji}</span>
    </span>
  `;

  card.addEventListener("click", () => handleCardClick(card));
  return card;
}

function handleCardClick(card) {
  if (isLocked) return;
  if (card === firstCard) return;
  if (card.classList.contains("matched")) return;

  startTimer();
  card.classList.add("flipped");
  card.setAttribute("aria-label", card.dataset.emoji);

  if (!firstCard) {
    firstCard = card;
    return;
  }

  secondCard = card;
  moves++;
  movesCountEl.textContent = String(moves);

  if (firstCard.dataset.emoji === secondCard.dataset.emoji) {
    firstCard.classList.add("matched");
    secondCard.classList.add("matched");
    firstCard.disabled = true;
    secondCard.disabled = true;
    matchedPairs++;
    resetTurn();

    if (matchedPairs === EMOJIS.length) {
      stopTimer();
      winMessage.textContent = `You won in ${moves} moves and ${secondsElapsed}s!`;
      winBanner.classList.remove("hidden");
    }
  } else {
    isLocked = true;
    setTimeout(() => {
      firstCard.classList.remove("flipped");
      secondCard.classList.remove("flipped");
      firstCard.setAttribute("aria-label", "Hidden card");
      secondCard.setAttribute("aria-label", "Hidden card");
      resetTurn();
    }, 800);
  }
}

function resetTurn() {
  firstCard = null;
  secondCard = null;
  isLocked = false;
}

function initGame() {
  stopTimer();
  resetTurn();
  moves = 0;
  matchedPairs = 0;
  secondsElapsed = 0;
  timerStarted = false;

  movesCountEl.textContent = "0";
  timerDisplayEl.textContent = "0s";
  winBanner.classList.add("hidden");

  const deck = shuffle([...EMOJIS, ...EMOJIS]);
  board.innerHTML = "";
  deck.forEach((emoji, index) => {
    board.appendChild(createCardElement(emoji, index));
  });
}

restartBtn.addEventListener("click", initGame);
playAgainBtn.addEventListener("click", initGame);

initGame();
