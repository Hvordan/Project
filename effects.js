// Ігрові ефекти: відкриття карток (переворот в Еквестрії, чорнильний слід у Гоґвортсі),
// банери ходу, драматичні Дискорд і Чорна мітка, фінальний екран, пульсація таймера,
// звук і вібрація.
//
// Сторінка й далі перемальовується цілком (render() у main.js), тому анімації прив'язані
// до часу події, а не до DOM-елемента: після кожного render() decorate() знову вішає клас
// і від'ємний animation-delay, і анімація продовжується з того ж місця, а не починається заново.
// Банер, спалах і фінальний екран живуть поза #app, тож перемальовування їх не зачіпає.
import { esc } from "./ui.js";
import { roomStyle } from "./worlds.js";

const FLIP_MS = 700;
const INK_MS = 900;
const DISCORD_MS = 2300;
const BANNER_MS = 2200;
const soundKey = "equestria.sound";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const fresh = new Map(); // індекс картки → момент відкриття (performance.now())
let soundEnabled = localStorage.getItem(soundKey) !== "off";
let audio = null;
let bannerTimer, finaleTimer, quakeTimer;
let lastTick = "",
  lastBuzz = "",
  focusBeforeFinale = null;

const $id = (id) => document.getElementById(id);
const meIn = (s) => s.players.find((p) => p.id === s.you);

/* ---------- Звук (синтез через Web Audio, без файлів) і вібрація ---------- */

export const soundOn = () => soundEnabled;
export function setSound(on) {
  soundEnabled = on;
  localStorage.setItem(soundKey, on ? "on" : "off");
  if (on) {
    unlockAudio();
    play("turn");
    vibrate(30);
  }
}
// Браузери дозволяють запустити звук лише після дії користувача, тому AudioContext
// створюється при першому натисканні або клавіші.
function unlockAudio() {
  if (!soundEnabled || navigator.userActivation?.isActive === false) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch {
    audio = null;
  }
}
for (const type of ["pointerdown", "pointerup", "keydown"])
  document.addEventListener(type, unlockAudio, true);

function tone(a, freq, at, dur, { type = "sine", gain = 0.07, to } = {}) {
  const t = a.currentTime + at;
  const osc = a.createOscillator(),
    amp = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
const sounds = {
  flip: (a) => tone(a, 420, 0, 0.14, { type: "triangle", to: 760, gain: 0.05 }),
  turn: (a) => {
    tone(a, 659, 0, 0.2);
    tone(a, 988, 0.13, 0.32);
  },
  clue: (a) => {
    tone(a, 784, 0, 0.16);
    tone(a, 1175, 0.1, 0.24, { gain: 0.05 });
  },
  tick: (a) => tone(a, 1320, 0, 0.06, { type: "square", gain: 0.02 }),
  discord: (a) => {
    tone(a, 140, 0, 1.1, { type: "sawtooth", to: 55, gain: 0.06 });
    tone(a, 149, 0.05, 1.1, { type: "sawtooth", to: 52, gain: 0.05 });
    tone(a, 1400, 0, 0.25, { type: "square", to: 300, gain: 0.03 });
  },
  // Re:Zero: короткий «магічний» дзвін при відкритті звичайної картки.
  magic: (a) => {
    tone(a, 880, 0, 0.18, { gain: 0.04, to: 1320 });
    tone(a, 1760, 0.06, 0.3, { gain: 0.022 });
  },
  // Re:Zero: «Повернення через смерть» — два удари серця, перемотка часу назад
  // і тривожне низьке відлуння.
  rewind: (a) => {
    tone(a, 60, 0, 0.16, { gain: 0.14, to: 38 });
    tone(a, 55, 0.24, 0.2, { gain: 0.12, to: 36 });
    tone(a, 180, 0.6, 0.9, { type: "sawtooth", to: 1500, gain: 0.03 });
    tone(a, 1500, 1.5, 0.9, { type: "sawtooth", to: 70, gain: 0.04 });
    tone(a, 1480, 1.5, 0.9, { type: "square", to: 66, gain: 0.015 });
    tone(a, 98, 2.35, 1.3, { type: "triangle", gain: 0.06, to: 82 });
    tone(a, 104, 2.35, 1.3, { type: "triangle", gain: 0.04, to: 78 });
  },
  win: (a) => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(a, f, i * 0.1, 0.4, { gain: 0.06 })),
  lose: (a) =>
    [440, 370, 294].forEach((f, i) => tone(a, f, i * 0.18, 0.45, { type: "triangle", gain: 0.06 })),
};
// Звук грає лише у видимій вкладці: у демо з кількома вкладками на одному ноутбуці
// не буде какофонії.
function play(name) {
  if (!soundEnabled || !audio || audio.state === "closed" || document.visibilityState !== "visible")
    return;
  try {
    sounds[name](audio);
  } catch {}
}
function vibrate(pattern) {
  if (
    soundEnabled &&
    typeof navigator.vibrate === "function" &&
    navigator.userActivation?.hasBeenActive !== false &&
    document.visibilityState === "visible"
  )
    navigator.vibrate(pattern);
}

/* ---------- Що змінилося між двома станами кімнати ---------- */

export function diff(prev, next) {
  const events = [];
  if (!prev || prev.code !== next.code) return events; // перший стан після входу: нічого не програємо
  const you = meIn(next);
  if (prev.stage === "lobby" && next.stage === "playing") events.push({ type: "start" });
  const sameBoard =
    prev.cards.length === next.cards.length &&
    prev.cards.every((c, i) => c.word === next.cards[i].word);
  if (sameBoard && next.stage !== "lobby")
    next.cards.forEach((c, i) => {
      if (c.open && !prev.cards[i].open) events.push({ type: "reveal", index: i, kind: c.kind });
    });
  if (prev.stage === "playing" && next.stage === "finished") events.push({ type: "finish" });
  if (prev.stage !== "lobby" && next.stage === "lobby") events.push({ type: "lobby" });
  if (prev.stage === "playing" && next.stage === "playing" && you?.team === next.turn.team) {
    if (next.turn.id !== prev.turn.id) events.push({ type: "turn" });
    else if (prev.turn.phase === "clue" && next.turn.phase === "guess" && you.role === "scout")
      events.push({ type: "clue" });
  }
  return events;
}

// Викликається до render(): реєструє нові перевороти, щоб render() одразу їх показав.
export function prepare(events) {
  if (events.some((e) => e.type === "start" || e.type === "lobby")) fresh.clear();
  if (reducedMotion.matches) return;
  const now = performance.now();
  for (const e of events) if (e.type === "reveal") fresh.set(e.index, now);
}

// Викликається після кожного render(): продовжує анімації переворотів.
// В Еквестрії картка перевертається, у Гоґвортсі на Карті Мародерів проступає чорнило
// й пробігають сліди. Туман Чорної мітки теж прив'язаний до часу події.
export function decorate(root) {
  const now = performance.now();
  const world = document.documentElement.dataset.world;
  const ink = world === "hogwarts";
  const rez = world === "rezero";
  for (const [index, start] of fresh) {
    const tile = root.querySelector(`.board [data-card="${index}"]`);
    const danger = tile?.classList.contains("discord");
    const life = danger ? DISCORD_MS : ink ? INK_MS : FLIP_MS;
    if (now - start > life) {
      fresh.delete(index);
      continue;
    }
    if (!tile) continue;
    const delay = `${Math.round(start - now)}ms`;
    tile.classList.add(ink ? "inking" : rez ? "rezero-seal" : "flipping");
    tile.style.setProperty("--fx-delay", delay);
    // Re:Zero: поверх перевороту спалахує магічна іскра кольору команди.
    if (rez && !tile.querySelector(".spark"))
      tile.insertAdjacentHTML("beforeend", '<span class="spark" aria-hidden="true"></span>');
    if (ink && !tile.querySelector(".ink-steps"))
      tile.insertAdjacentHTML("beforeend", '<span class="ink-steps" aria-hidden="true"></span>');
    if (ink && danger) {
      const board = tile.closest(".board");
      board.classList.add("dark-mark");
      board.style.setProperty("--fx-delay", delay);
    }
    // Re:Zero: серпанок «Поцілунку Відьми» над полем при картці небезпеки.
    if (rez && danger) {
      const board = tile.closest(".board");
      board.classList.add("witch-kiss");
      board.style.setProperty("--fx-delay", delay);
    }
  }
}

/* ---------- Реакція на події: банери, Дискорд, фінал ---------- */

export function handle(events, s) {
  if (!events.length) return;
  const has = (type) => events.some((e) => e.type === type);
  const you = meIn(s);
  const { names, world, wizard, rezero } = roomStyle(s);
  if (has("lobby")) closeFinale();
  if (has("start") || has("lobby"))
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  const reveals = events.filter((e) => e.type === "reveal");
  const discord = reveals.some((e) => e.kind === "discord");
  if (reveals.length && !(rezero && discord)) play(rezero ? "magic" : "flip");
  if (discord) {
    play(rezero ? "rewind" : "discord");
    vibrate(rezero ? [60, 120, 60, 300] : [90, 50, 90, 50, 220]);
    quake();
    banner(
      world.danger + "!",
      wizard ? "Темна магія вирвалася на волю" : rezero ? "Час повернувся назад" : "Хаос вирвався на волю",
      "danger",
    );
  }
  if (has("finish")) {
    clearTimeout(finaleTimer);
    // Даємо догратися перевороту (і спалаху Дискорда), а потім відкриваємо фінал.
    finaleTimer = setTimeout(() => openFinale(s), discord ? 1900 : reveals.length ? 900 : 200);
    return;
  }
  const first = s.turn?.team;
  if (has("start")) {
    const mine = you?.team === first;
    banner(
      "Партія почалася!",
      mine
        ? you.role === "captain"
          ? "Твоя команда ходить першою — дай підказку"
          : "Твоя команда ходить першою"
        : `Першою ходить команда «${names[first]}»`,
      first,
    );
    if (mine) {
      play("turn");
      vibrate([80, 40, 80]);
    }
  } else if (has("turn")) {
    banner(
      "Ваш хід!",
      you.role === "captain" ? "Дай підказку розвідникам" : "Чекай на підказку капітана",
      you.team,
    );
    play("turn");
    vibrate([80, 40, 80]);
  } else if (has("clue")) {
    const clue = s.turn.clues[0];
    // З невидимим чорнилом слово може вже зникнути — тоді лишається число.
    banner(clue.word ? `«${clue.word}» — ${clue.count}` : `Підказка — ${clue.count}`, "Підказка капітана. Обери картку", you.team);
    play("clue");
    vibrate(60);
  }
}

function banner(title, text, tone) {
  const el = $id("banner");
  el.classList.remove("show");
  el.dataset.tone = tone || "";
  el.innerHTML = `<b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ""}`;
  void el.offsetWidth; // перезапуск CSS-анімації
  el.classList.add("show");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove("show"), BANNER_MS);
}

function quake() {
  if (reducedMotion.matches) return;
  const app = $id("app"),
    flash = $id("flash");
  for (const el of [app, flash]) {
    el.classList.remove(el === app ? "quake" : "show");
    void el.offsetWidth;
    el.classList.add(el === app ? "quake" : "show");
  }
  clearTimeout(quakeTimer);
  quakeTimer = setTimeout(() => {
    app.classList.remove("quake");
    flash.classList.remove("show");
  }, 1200);
}

function confetti(winner, worldId) {
  if (reducedMotion.matches) return "";
  // Кольори переможця беремо з CSS-змінних теми: у Гоґвортсі це факультет (main.js),
  // у Re:Zero — --sun/--moon із rezero.css.
  const css = getComputedStyle(document.documentElement);
  const cssColor = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const loser = winner === "sun" ? "moon" : "sun";
  const palettes = {
    hogwarts: [cssColor("--house-" + winner, "#e18b76"), cssColor("--ink-" + winner, "#823d34"), "#ebcb8c", "#f6eedc", "#f3e5bd"],
    rezero: [cssColor("--" + winner, "#ff9eb5"), cssColor("--" + loser, "#98d2ff"), "#f5cf8c", "#f7f3ff", cssColor("--" + winner, "#ff9eb5")],
    equestria:
      winner === "sun"
        ? ["#f6cc88", "#ffe4b4", "#eac795", "#fff5e7", "#d6b5f6"]
        : ["#c2b7f9", "#e5dcff", "#8978b2", "#fff5e7", "#f1ce93"],
  };
  const palette = palettes[worldId] || palettes.equestria;
  const rnd = (min, max) => min + Math.random() * (max - min);
  let pieces = "";
  for (let i = 0; i < 90; i++) {
    pieces += `<i style="--x:${rnd(0, 100).toFixed(1)}%;--c:${palette[i % palette.length]};--t:${rnd(2.4, 4.4).toFixed(2)}s;--d:${rnd(0, 1.2).toFixed(2)}s;--r:${Math.round(rnd(-720, 720))}deg;--drift:${Math.round(rnd(-80, 80))}px;--w:${Math.round(rnd(6, 11))}px"></i>`;
  }
  return `<div class="confetti" aria-hidden="true">${pieces}</div>`;
}

function openFinale(s) {
  const el = $id("finale");
  const { names, marks } = roomStyle(s);
  const you = meIn(s);
  const won = Boolean(you?.team) && you.team === s.winner;
  const lost = Boolean(you?.team) && !won;
  const host = s.host === s.you;
  const title = won
    ? "Перемога!"
    : lost
      ? `Цього разу перемогла команда «${names[s.winner]}»`
      : `Перемогла команда «${names[s.winner]}»`;
  el.innerHTML = `${confetti(s.winner, s.world)}
    <div class="finale-card ${s.winner}${lost ? " lost" : ""}" role="dialog" aria-modal="true" aria-labelledby="finale-title">
      <span class="finale-mark" aria-hidden="true">${marks[s.winner]}</span>
      <h2 id="finale-title">${esc(title)}</h2>
      <p>${esc(s.reason)}</p>
      <p class="finale-score">${["sun", "moon"].map((t) => `<span>${marks[t]} ${names[t]}: ${s.remaining[t] ? "лишилось " + s.remaining[t] : "усі знаки знайдено"}</span>`).join(" · ")}</p>
      <div class="row">${host ? '<button class="primary" data-act="lobby">Зіграти ще раз</button>' : ""}<button class="secondary" data-finale-close>Подивитися поле</button></div>
      ${host ? "" : '<p class="note">Ведучий може відкрити нову партію.</p>'}
    </div>`;
  focusBeforeFinale = document.activeElement;
  el.hidden = false;
  el.querySelector("button")?.focus({ preventScroll: true });
  if (lost) {
    play("lose");
    vibrate(200);
  } else {
    play("win");
    vibrate([60, 40, 60, 40, 160]);
  }
}

export function closeFinale() {
  clearTimeout(finaleTimer);
  const el = $id("finale");
  if (el.hidden) return;
  el.hidden = true;
  el.innerHTML = "";
  const back = focusBeforeFinale?.isConnected ? focusBeforeFinale : $id("app");
  back.focus({ preventScroll: true });
}

// Повне скидання, коли гравець виходить із кімнати.
export function reset() {
  fresh.clear();
  closeFinale();
  $id("banner").classList.remove("show");
}

$id("finale").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) closeFinale();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$id("finale").hidden) closeFinale();
});

/* ---------- Таймер: пульсація в останні 10 секунд, тікання й вібрація ---------- */

export function countdown(clocks, ms, s) {
  // Пульс синхронізовано з моментом, коли змінюється цифра, тому перемальовування
  // його не збиває.
  const phase = (1000 - (ms % 1000)) % 1000;
  for (const clock of clocks) clock.style.setProperty("--pulse-delay", `${-phase}ms`);
  const you = meIn(s);
  if (s.stage !== "playing" || you?.team !== s.turn.team) return;
  const n = Math.ceil(ms / 1000);
  const key = s.turn.id + ":" + n;
  if (n >= 1 && n <= 5 && key !== lastTick) {
    lastTick = key;
    play("tick");
  }
  if (n === 10 && key !== lastBuzz) {
    lastBuzz = key;
    vibrate(40);
  }
}
