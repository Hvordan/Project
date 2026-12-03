const REPLIES = [
  "«Не замерзнеш? Якщо підказка надто складна, мороз ударить прямо по команді!»",
  "«Ой-ой, чи не занадто ризиковано вибирати цю картку?»",
  "«Я наглядаю! Головне — не потягти те, чого не варто чіпати.»",
  "«Зібратися з думками — це теж частина договору.»",
];

let hostEl = null;
let hideTimer = null;
let replyIdx = 0;

function ensureHost() {
  if (hostEl) return hostEl;
  const el = document.createElement("div");
  el.className = "puck-scene";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `
    <div class="puck-bubble"></div>
    <img class="puck-img" src="/art/puck.png" alt="" onerror="this.style.display='none'">
  `;
  document.body.appendChild(el);
  hostEl = el;
  return el;
}

export function syncPuckWorld(world) {
  if (!hostEl) return;
  if (world !== "rezero") {
    clearTimeout(hideTimer);
    hostEl.classList.remove("show");
  }
}

export function triggerPuck() {
  if (document.documentElement.dataset.world !== "rezero") return false;
  const el = ensureHost();
  const bubble = el.querySelector(".puck-bubble");
  bubble.textContent = REPLIES[replyIdx % REPLIES.length];
  replyIdx += 1;

  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 4200);
  return true;
}
