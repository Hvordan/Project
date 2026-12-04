// Модуль появи НОВОГО персонажа Re:Zero, коли відкрито картку «Повернення через смерть».
// Не плутати з rem.js: Рем з'являється по кліку на логотип, цей персонаж — лише в кінці гри.
//
// Щоб підключити свого персонажа, змініть:
//   1) CHAR_SRC — шлях до картинки (PNG з прозорим фоном, персонаж по пояс або в повний зріст);
//   2) репліки — у worlds.js, поле rezero.discordLines;
//   3) кольори хмаринки — BUBBLE_BG / BUBBLE_BORDER / BUBBLE_TEXT нижче.
const CHAR_SRC = "/art/rezero-discord.webp"; // <- шлях до спрайта нового персонажа
const BUBBLE_BG = "#f3eefc";
const BUBBLE_BORDER = "#b79cff";
const BUBBLE_TEXT = "#1d1630";
const HIDE_AFTER_MS = 5200; // скільки персонаж залишається на екрані
const SAY_DELAY_MS = 420; // затримка перед появою хмаринки з реплікою

const FALLBACK_LINES = ["Повернення через смерть... Цього разу відмотати вже не вийде."];

const STYLES = `
.rzd-scene{position:fixed;right:16px;bottom:-36px;z-index:2147482950;pointer-events:none;
  user-select:none;-webkit-user-select:none;height:min(34vh,265px);aspect-ratio:1/1;
  visibility:hidden;transform:translate(12%,115%) rotate(-6deg);transform-origin:85% 100%;
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s .55s}
.rzd-scene.show{visibility:visible;transform:translate(0,12%) rotate(0deg);
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s 0s}
.rzd-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;
  filter:drop-shadow(0 8px 18px rgba(0,0,0,.5))}
.rzd-bubble{position:absolute;right:82%;bottom:44%;width:max-content;
  max-width:min(260px,calc(100vw - 100% - 24px));padding:11px 15px;background:${BUBBLE_BG};
  color:${BUBBLE_TEXT};border:2px solid ${BUBBLE_BORDER};border-radius:16px;
  box-shadow:0 8px 22px rgba(0,0,0,.4);font-family:inherit;font-weight:650;
  font-size:14.5px;line-height:1.35;opacity:0;transform:translateX(14px) scale(.85);
  transform-origin:100% 60%;transition:opacity .22s ease,transform .35s cubic-bezier(.2,1.4,.4,1)}
.rzd-bubble::after{content:"";position:absolute;right:-8px;bottom:16px;width:12px;height:12px;
  background:${BUBBLE_BG};border:2px solid ${BUBBLE_BORDER};border-left:0;border-bottom:0;transform:rotate(45deg)}
.rzd-bubble.say{opacity:1;transform:translateX(0) scale(1)}
@media (max-width:520px){
  .rzd-scene{height:min(27vh,205px);bottom:-30px}
  .rzd-bubble{bottom:46%;max-width:min(210px,calc(100vw - 100% - 16px));font-size:13.5px}
}
@media (prefers-reduced-motion: reduce){
  .rzd-scene{transform:translate(0,12%);opacity:0;transition:opacity .2s,visibility 0s .2s}
  .rzd-scene.show{opacity:1;transform:translate(0,12%);transition:opacity .2s,visibility 0s 0s}
  .rzd-bubble{transform:none;transition:none}
}`;

let scene, bubble, hideTimer, sayTimer, lastLine = -1;
let broken = false; // прапорець, якщо картинка не завантажилась

function isWorldActive() {
  return document.documentElement.dataset.world === "rezero";
}

function hideCharacter() {
  clearTimeout(hideTimer);
  clearTimeout(sayTimer);
  bubble?.classList.remove("say");
  scene?.classList.remove("show");
}

// Випадкова репліка без повтору попередньої поспіль
function pickLine(customLines) {
  const pool = customLines?.length ? customLines : FALLBACK_LINES;
  let idx;
  do {
    idx = Math.floor(Math.random() * pool.length);
  } while (pool.length > 1 && idx === lastLine);
  lastLine = idx;
  return pool[idx];
}

function sayLine(customLines) {
  bubble.classList.remove("say");
  bubble.textContent = pickLine(customLines);
  void bubble.offsetWidth; // примусовий reflow для перезапуску анімації хмаринки
  bubble.classList.add("say");
}

function createScene() {
  const style = document.createElement("style");
  style.textContent = STYLES;
  document.head.append(style);

  const root = document.createElement("div");
  root.className = "rzd-scene";
  root.setAttribute("aria-hidden", "true");

  const img = document.createElement("img");
  img.className = "rzd-img";
  img.src = CHAR_SRC;
  img.alt = "";
  img.draggable = false;
  img.addEventListener("error", () => {
    broken = true;
    hideCharacter();
    console.warn("Re:Zero Дискорд: не знайдено картинку " + CHAR_SRC);
  });
  root.append(img);

  bubble = document.createElement("div");
  bubble.className = "rzd-bubble";
  root.append(bubble);

  document.body.append(root);
  return root;
}

export function showRezeroDiscord(customLines) {
  if (broken || !isWorldActive()) return;
  if (!scene) scene = createScene();
  clearTimeout(hideTimer);
  clearTimeout(sayTimer);

  if (!scene.classList.contains("show")) {
    void scene.offsetWidth;
    scene.classList.add("show");
    sayTimer = setTimeout(() => sayLine(customLines), SAY_DELAY_MS);
  } else {
    sayLine(customLines);
  }

  hideTimer = setTimeout(hideCharacter, HIDE_AFTER_MS);
}
