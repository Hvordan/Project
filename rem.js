// Модуль появи Рем по кліку на логотип у світі Re:Zero (за аналогією з umbridge.js та pony.js)
const REM_SRC = "/art/rem.webp"; // шлях до спрайта Рем
const HIDE_AFTER_MS = 4200; // скільки Рем залишається на екрані
const SAY_DELAY_MS = 420; // затримка перед появою хмаринки з реплікою
const HEADER_MAX_BOTTOM = 90; // захист від спрацьовування, якщо логотип не у верхній панелі


const LINES = [
  "Субару-кун знову діє наосліп... Добре, що Рем поруч, щоб підстрахувати.",
  "Сестра Рам назвала б це зайвою метушнею, але Рем вважає — краще перевірити ще раз.",
  "Пані Емілія надто добра до всіх. Хоча в цій грі нам усе одно знадобиться витримка.",
  "Беатріс знову замкнулася у своїй бібліотеці, мовляв, «я зовсім не...». Ну й нехай.",
  "Пак муркотить щось про мороз і небезпеку. Схоже, варто дивитися в обидва.",
  "Маркграф Розваль любить усе ускладнювати, але тут усе вирішує точний хід.",
  "Рем лише виконує свій обов’язок. Не збийтеся зі шляху, добре?",
  "Навіть якщо доведеться піти проти всього світу — Рем не відступить.",
];


const STYLES = `
.rem-scene{position:fixed;right:16px;bottom:-36px;z-index:2147482950;pointer-events:none;
  user-select:none;-webkit-user-select:none;height:min(34vh,265px);aspect-ratio:1/1;
  visibility:hidden;transform:translate(12%,115%) rotate(-6deg);transform-origin:85% 100%;
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s .55s}
.rem-scene.show{visibility:visible;transform:translate(0,12%) rotate(0deg);
  transition:transform .55s cubic-bezier(.22,1.2,.36,1),visibility 0s 0s}
.rem-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;
  filter:drop-shadow(0 8px 18px rgba(0,0,0,.5))}
.rem-bubble{position:absolute;right:82%;bottom:44%;width:max-content;
  max-width:min(260px,calc(100vw - 100% - 24px));padding:11px 15px;background:#eef6ff;
  color:#141b2e;border:2px solid #7ab8ff;border-radius:16px;
  box-shadow:0 8px 22px rgba(0,0,0,.4);font-family:inherit;font-weight:650;
  font-size:14.5px;line-height:1.35;opacity:0;transform:translateX(14px) scale(.85);
  transform-origin:100% 60%;transition:opacity .22s ease,transform .35s cubic-bezier(.2,1.4,.4,1)}
.rem-bubble::after{content:"";position:absolute;right:-8px;bottom:16px;width:12px;height:12px;
  background:#eef6ff;border:2px solid #7ab8ff;border-left:0;border-bottom:0;transform:rotate(45deg)}
.rem-bubble.say{opacity:1;transform:translateX(0) scale(1)}
@media (max-width:520px){
  .rem-scene{height:min(27vh,205px);bottom:-30px}
  .rem-bubble{bottom:46%;max-width:min(210px,calc(100vw - 100% - 16px));font-size:13.5px}
}
@media (prefers-reduced-motion: reduce){
  .rem-scene{transform:translate(0,12%);opacity:0;transition:opacity .2s,visibility 0s .2s}
  .rem-scene.show{opacity:1;transform:translate(0,12%);transition:opacity .2s,visibility 0s 0s}
  .rem-bubble{transform:none;transition:none}
}`;

let scene, bubble, hideTimer, sayTimer, lastLine = -1;
let broken = false; // прапорець, якщо зображення /art/rem.webp не завантажилось

// Активується лише у світі Re:Zero
function isWorldActive() {
  return document.documentElement.dataset.world === "rezero";
}

function isBrandClick(target) {
  if (!(target instanceof Element)) return false;
  const brand = target.closest(".brand");
  if (!brand) return false;
  if (brand.getBoundingClientRect().bottom > HEADER_MAX_BOTTOM) return false;
  return isWorldActive();
}

function hideCharacter() {
  clearTimeout(hideTimer);
  clearTimeout(sayTimer);
  bubble?.classList.remove("say");
  scene?.classList.remove("show");
}

// Вибирає випадкову фразу, уникаючи повтору попередньої репліки поспіль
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
  void bubble.offsetWidth; // примусовий reflow для перезапуску анімації хмаринки
  bubble.classList.add("say");
}

function createScene() {
  const style = document.createElement("style");
  style.textContent = STYLES;
  document.head.append(style);

  const root = document.createElement("div");
  root.className = "rem-scene";
  root.setAttribute("aria-hidden", "true");

  const img = document.createElement("img");
  img.className = "rem-img";
  img.src = REM_SRC;
  img.alt = "";
  img.draggable = false;
  img.addEventListener("error", () => {
    broken = true;
    hideCharacter();
    console.warn("Рем: не знайдено картинку " + REM_SRC);
  });
  root.append(img);

  bubble = document.createElement("div");
  bubble.className = "rem-bubble";
  root.append(bubble);

  document.body.append(root);
  return root;
}

export function showRem(customLines) {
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

// Відстежуємо клік по логотипу та перемикання світу
document.addEventListener("click", (e) => {
  if (isBrandClick(e.target)) {
    showRem();
    return;
  }
  if (e.target instanceof Element && e.target.closest("[data-world]") && !isWorldActive()) {
    hideCharacter();
  }
});


document.addEventListener("pointerover", (e) => {
  if (scene || broken || !isWorldActive()) return;
  if (e.target instanceof Element && e.target.closest(".brand")) scene = createScene();
});
