// Пасхалка світу Гоґвортс: Долорес Амбридж з'являється після кліку на логотип
const UMBRIDGE_SRC = "/art/umbridge.webp";
const HIDE_AFTER_MS = 4200;
const SAY_DELAY_MS = 420;
const HEADER_MAX_BOTTOM = 90;

const LINES = [
 "Кхм-кхм... Вважаю, Міністерство має втрутитися в цей мозковий штурм.",
  "Дозвольте нагадати, що дисципліна та правила - основа будь-якої гри.",
  "Яка чарівна спроба зобразити командну роботу, дорогі мої.",
  "Я уважно стежу за кожним вашим ходом. Не розчаруйте Міністерство.",
  "Хм... Досить примітивна асоціація. Втім, чого ще чекати без нагляду?",
  "Боюсь, за таку некомпетентність мені доведеться призначити вам відпрацювання.",
  "Сподіваюся, ваша підказка не порушує Декрет про освіту?",
  "Порядок має бути у всьому - особливо на ігровому полі.",
];

// Амбридж трохи нижче за інших і кумедно киває
const STYLES = `
.umbridge-scene{position:fixed;right:16px;bottom:-42px;z-index:2147482900;pointer-events:none;
  user-select:none;-webkit-user-select:none;height:min(33vh,260px);aspect-ratio:1/1;
  visibility:hidden;transform:translate(12%,115%) rotate(-6deg);transform-origin:85% 100%;
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s .55s}
.umbridge-scene.show{visibility:visible;transform:translate(0,14%) rotate(0deg);
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s 0s;
  animation:umbridge-bob 2.2s ease-in-out .55s infinite}
.umbridge-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;
  filter:drop-shadow(0 8px 18px rgba(0,0,0,.5))}
.umbridge-bubble{position:absolute;right:82%;bottom:44%;width:max-content;
  max-width:min(260px,calc(100vw - 100% - 24px));padding:11px 15px;background:#fff4fa;
  color:#2d1220;border:2px solid #e05a98;border-radius:16px;
  box-shadow:0 8px 22px rgba(0,0,0,.4);font-family:inherit;font-weight:650;
  font-size:14.5px;line-height:1.35;opacity:0;transform:translateX(14px) scale(.85);
  transform-origin:100% 60%;transition:opacity .22s ease,transform .35s cubic-bezier(.2,1.4,.4,1)}
.umbridge-bubble::after{content:"";position:absolute;right:-8px;bottom:16px;width:12px;height:12px;
  background:#fff4fa;border:2px solid #e05a98;border-left:0;border-bottom:0;transform:rotate(45deg)}
.umbridge-bubble.say{opacity:1;transform:translateX(0) scale(1)}
@keyframes umbridge-bob{
  0%,100%{transform:translate(0,14%) rotate(0deg)}
  50%{transform:translate(0,18%) rotate(-2.5deg)}
}
@media (max-width:520px){
  .umbridge-scene{height:min(27vh,205px);bottom:-34px}
  .umbridge-bubble{bottom:46%;max-width:min(210px,calc(100vw - 100% - 16px));font-size:13.5px}
}
@media (prefers-reduced-motion: reduce){
  .umbridge-scene{transform:translate(0,14%);opacity:0;animation:none;transition:opacity .2s,visibility 0s .2s}
  .umbridge-scene.show{opacity:1;transform:translate(0,14%);animation:none;transition:opacity .2s,visibility 0s 0s}
  .umbridge-bubble{transform:none;transition:none}
}`;

let scene, bubble, hideTimer, sayTimer, lastLine = -1;
let broken = false;

function isHogwartsBrandClick(target) {
  if (!(target instanceof Element)) return false;
  const brand = target.closest(".brand");
  if (!brand) return false;
  if (brand.getBoundingClientRect().bottom > HEADER_MAX_BOTTOM) return false;
  return document.documentElement.dataset.world === "hogwarts";
}

function hideUmbridge() {
  clearTimeout(hideTimer);
  clearTimeout(sayTimer);
  bubble?.classList.remove("say");
  scene?.classList.remove("show");
}

function createScene() {
  const style = document.createElement("style");
  style.textContent = STYLES;
  document.head.append(style);

  const root = document.createElement("div");
  root.className = "umbridge-scene";
  root.setAttribute("aria-hidden", "true");

  const img = document.createElement("img");
  img.className = "umbridge-img";
  img.src = UMBRIDGE_SRC;
  img.alt = "";
  img.draggable = false;
  img.addEventListener("error", () => {
    broken = true;
    hideUmbridge();
    console.warn("Амбридж: не знайдено картинку " + UMBRIDGE_SRC);
  });
  root.append(img);

  bubble = document.createElement("div");
  bubble.className = "umbridge-bubble";
  root.append(bubble);

  document.body.append(root);
  return root;
}

function pickLine(customLines) {
  const pool = customLines?.length ? customLines : LINES;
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
  void bubble.offsetWidth;
  bubble.classList.add("say");
}

export function showUmbridge(customLines) {
  if (broken) return;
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

  hideTimer = setTimeout(hideUmbridge, HIDE_AFTER_MS);
}

document.addEventListener("click", (e) => {
  if (isHogwartsBrandClick(e.target)) {
    showUmbridge();
    return;
  }
  if (e.target instanceof Element && e.target.closest("[data-world]") && !e.target.closest("[data-world='hogwarts']")) {
    hideUmbridge();
  }
});
