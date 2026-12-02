"use strict";

const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const HUMAN = "X", BOT = "O";

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const diffWrap = document.getElementById("difficultyWrap");
const diffSel = document.getElementById("difficulty");
const scoreEls = { X: document.getElementById("scoreX"), O: document.getElementById("scoreO"), D: document.getElementById("scoreD") };

const state = { cells: Array(9).fill(null), turn: "X", over: false, mode: "ai", locked: false, starter: "X",
                score: { X: 0, O: 0, D: 0 } };

/* ---------- board ---------- */
const buttons = Array.from({ length: 9 }, (_, i) => {
  const b = document.createElement("button");
  b.className = "cell";
  b.setAttribute("role", "gridcell");
  b.setAttribute("aria-label", `Cell ${i + 1}, empty`);
  b.addEventListener("click", () => onCellClick(i));
  boardEl.append(b);
  return b;
});

/* ---------- logic ---------- */
function winnerOf(cells) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return { player: cells[a], line };
  }
  return null;
}

function place(i, player) {
  state.cells[i] = player;
  const b = buttons[i];
  b.textContent = player;
  b.classList.add(player.toLowerCase());
  b.disabled = true;
  b.setAttribute("aria-label", `Cell ${i + 1}, ${player}`);
}

function finishIfOver() {
  const win = winnerOf(state.cells);
  if (win) {
    state.over = true;
    win.line.forEach((i) => buttons[i].classList.add("win"));
    state.score[win.player]++;
    setStatus(state.mode === "ai" ? (win.player === HUMAN ? "You win! 🎉" : "Computer wins") : `${win.player} wins! 🎉`);
  } else if (state.cells.every(Boolean)) {
    state.over = true;
    state.score.D++;
    setStatus("It’s a draw 🤝");
  } else {
    return false;
  }
  buttons.forEach((b) => (b.disabled = true));
  renderScore();
  return true;
}

function onCellClick(i) {
  if (state.over || state.locked || state.cells[i]) return;
  place(i, state.turn);
  if (finishIfOver()) return;
  state.turn = state.turn === "X" ? "O" : "X";
  if (state.mode === "ai" && state.turn === BOT) {
    state.locked = true;
    setStatus("Computer is thinking…");
    setTimeout(botMove, 450);
  } else {
    setStatus(turnText());
  }
}

function botMove() {
  const i = diffSel.value === "hard" ? bestMove(state.cells) : randomMove(state.cells);
  place(i, BOT);
  state.locked = false;
  if (finishIfOver()) return;
  state.turn = HUMAN;
  setStatus(turnText());
}

/* ---------- AI ---------- */
const emptyIdx = (cells) => cells.reduce((a, v, i) => (v ? a : [...a, i]), []);
const randomMove = (cells) => { const e = emptyIdx(cells); return e[Math.floor(Math.random() * e.length)]; };

function minimax(cells, player, depth) {
  const w = winnerOf(cells);
  if (w) return w.player === BOT ? 10 - depth : depth - 10;
  const free = emptyIdx(cells);
  if (!free.length) return 0;
  let best = player === BOT ? -Infinity : Infinity;
  for (const i of free) {
    cells[i] = player;
    const score = minimax(cells, player === BOT ? HUMAN : BOT, depth + 1);
    cells[i] = null;
    best = player === BOT ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function bestMove(cells) {
  const copy = [...cells];
  let bestScore = -Infinity, move = null;
  for (const i of emptyIdx(copy)) {
    copy[i] = BOT;
    const s = minimax(copy, HUMAN, 1);
    copy[i] = null;
    if (s > bestScore) { bestScore = s; move = i; }
  }
  return move;
}

/* ---------- UI ---------- */
function setStatus(t) { statusEl.textContent = t; }
function turnText() { return state.mode === "ai" ? "Your turn (X)" : `Turn: ${state.turn}`; }
function renderScore() { for (const k in scoreEls) scoreEls[k].textContent = state.score[k]; }

function newRound() {
  state.cells.fill(null);
  state.over = false;
  state.locked = false;
  state.starter = state.starter === "X" ? "O" : "X";   // alternate who starts
  state.turn = state.mode === "ai" ? HUMAN : state.starter;
  buttons.forEach((b, i) => {
    b.textContent = ""; b.disabled = false; b.className = "cell";
    b.setAttribute("aria-label", `Cell ${i + 1}, empty`);
  });
  setStatus(turnText());
}

function setMode(mode) {
  state.mode = mode;
  state.starter = "O";            // newRound flips it back to X
  state.score = { X: 0, O: 0, D: 0 };
  document.querySelectorAll(".mode-btn").forEach((b) => {
    const on = b.dataset.mode === mode;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", on);
  });
  diffWrap.hidden = mode !== "ai";
  renderScore();
  newRound();
}

document.querySelectorAll(".mode-btn").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
document.getElementById("newRound").addEventListener("click", newRound);
document.getElementById("resetScore").addEventListener("click", () => { state.score = { X: 0, O: 0, D: 0 }; renderScore(); });
setMode("ai");
