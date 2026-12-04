import { $, esc, notify, modal, closeModal, entryPage, rulesPage, decksPage, deckEditor, aiDeckEditor, libraryPage } from "./ui.js";
import { lobbyPage, gamePage } from "./room.js";
import * as pony from "./pony.js"; // маскот Еквестрії
import * as umbridge from "./umbridge.js"; // маскот Гоґвортсу (Амбридж)
import "./rem.js"; // Рем лишається на кліку по логотипу в Re:Zero
import { showRezeroDiscord } from "./ehidna.js"; // ехидна Re:Zero для картки Дискорда
import { worlds, houses, defaultHouses, roomStyle } from "./worlds.js";
import { roomVoice } from "./voice.js";
import * as effects from "./effects.js";

const app = $("#app"),
  socket = window.io({ autoConnect: false });
const voice = roomVoice(socket, emit, notify);
const keyName = "equestria.deck-key";
let key = localStorage.getItem(keyName);
if (!key) {
  key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  localStorage.setItem(keyName, key);
}
const savedName = "equestria.nickname",
  savedRoom = "equestria.room";
let room = null,
  decks = [],
  library = [], // колоди інших гравців
  libraryQuery = "", // пошуковий запит у бібліотеці
  page = "play",
  mode = "create",
  selectedWorld = "hogwarts",
  code = "",
  nick = localStorage.getItem(savedName) || "";
let renderedContext = "",
  online = false,
  clockOffset = 0,
  stickChat = false;

// Стабільний селектор для елемента у фокусі, щоб повернути фокус після перемальовування.
// Працює для полів форм, елементів з id і кнопок з data-атрибутами (картки, ролі, дії).
function focusKey(el) {
  if (!el || el === app || !app.contains(el)) return null;
  if (el.name && el.form?.id) return `#${CSS.escape(el.form.id)} [name="${CSS.escape(el.name)}"]`;
  if (el.id) return "#" + CSS.escape(el.id);
  const data = Object.entries(el.dataset).filter(([k]) => !["edited", "face", "fadesAt"].includes(k));
  if (!data.length) return null;
  const attr = (k) => "data-" + k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
  return el.tagName.toLowerCase() + data.map(([k, v]) => `[${attr(k)}="${CSS.escape(v)}"]`).join("");
}

function rememberEntry() {
  const form = $("#entry-form");
  if (form) {
    nick = form.elements.name?.value ?? nick;
    if (form.elements.code) code = form.elements.code.value;
  }
}

function render() {
  if (!app) return;
  rememberEntry();
  // Підтримка третього світу rezero поруч із hogwarts та equestria
  const worldId = room?.world || selectedWorld;
  const world = worlds[worldId] || worlds.equestria;
  const root = document.documentElement;
  root.dataset.world = worldId;
  document.title = "Таємні знаки " + world.genitive;
  const brandLabel = $(".brand span");
  if (brandLabel) brandLabel.textContent = world.title;
  const brandLink = $(".brand");
  if (brandLink) brandLink.setAttribute("aria-label", world.title + " — грати");
  const icon =
  worldId === "hogwarts" ? "/art/castle-seal.png" :
  worldId === "rezero" ? "/art/rezero-icon.png" :
  "/art/sigil.svg";
  const favicon = document.querySelector('link[rel="icon"]');
  const brandImg = $(".brand img");
  if (favicon && favicon.getAttribute("href") !== icon) {
    // Тип іконки має відповідати файлу: PNG для Гоґвортсу, SVG для Еквестрії й Re:Zero.
    favicon.setAttribute("type", icon.endsWith(".svg") ? "image/svg+xml" : "image/png");
    favicon.setAttribute("href", icon);
  }
  if (brandImg && brandImg.getAttribute("src") !== icon) {
    brandImg.setAttribute("src", icon);
  }
  for (const side of ["sun", "moon"]) {
    const house = houses[room?.houses?.[side] || defaultHouses[side]] || houses[defaultHouses[side]];
    if (house) {
      root.style.setProperty("--house-" + side, house.color);
      root.style.setProperty("--ink-" + side, house.ink);
    }
  }
  const visibleDecks = decks.filter((deck) => !deck.world || deck.world === worldId);
  const context = [page, worldId, room?.code, room?.stage, room?.turn?.id, mode].join("|");
  const active = document.activeElement;
  const focus = focusKey(active);
  const caret = typeof active?.selectionStart === "number" ? active.selectionStart : null;
  // Запам'ятовуємо прокрутку чату й історії, щоб не стрибати донизу, поки людина читає старе.
  const oldLog = $("#chat-list"),
    oldHistory = $(".history ol");
  const chatScroll = oldLog && {
    top: oldLog.scrollTop,
    atBottom: oldLog.scrollHeight - oldLog.scrollTop - oldLog.clientHeight < 40,
  };
  const historyTop = oldHistory?.scrollTop || 0;
  const drafts = [];
  if (renderedContext === context) {
    for (const field of app.querySelectorAll("input[name],textarea[name],select[name]")) {
      if (field.form && field.dataset.edited) drafts.push([field.form.id, field.name, field.type === "checkbox" ? field.checked : field.value]);
    }
  }
  renderedContext = context;
  document
    .querySelectorAll("nav [data-nav]")
    .forEach((b) => b.setAttribute("aria-current", b.dataset.nav === (page === "library" ? "decks" : page) ? "page" : "false"));
  if (page === "rules") app.innerHTML = rulesPage(worldId);
  else if (page === "decks") app.innerHTML = decksPage(visibleDecks);
  else if (page === "library") app.innerHTML = libraryPage(library, libraryQuery);
  else if (!room) app.innerHTML = entryPage(mode, nick, code, online, worldId);
  else
    app.innerHTML =
      (!online ? '<p class="network">З’єднання втрачено. Повертаємо тебе до кімнати…</p>' : "") +
      (room.stage === "lobby" ? lobbyPage(room, visibleDecks) : gamePage(room));
  for (const [form, name, value] of drafts) {
    const field = document.getElementById(form)?.elements.namedItem(name);
    if (field) {
      if (field.type === "checkbox") field.checked = value;
      else field.value = value;
      field.dataset.edited = "1";
    }
  }
  if (focus) {
    const field = app.querySelector(focus);
    if (field && !field.disabled) {
      field.focus({ preventScroll: true });
      if (caret !== null && field.setSelectionRange) {
        try {
          field.setSelectionRange(caret, caret);
        } catch {}
      }
    }
  }
  voice.paint();
  const log = $("#chat-list");
  if (log)
    log.scrollTop =
      !chatScroll || chatScroll.atBottom || stickChat ? log.scrollHeight : chatScroll.top;
  stickChat = false;
  const history = $(".history ol");
  if (history) history.scrollTop = historyTop;
  effects.decorate(app);
  tick();
}

function tick() {
  const now = Date.now() + clockOffset;
  for (const clue of document.querySelectorAll("[data-fades-at]")) {
    if (Number(clue.dataset.fadesAt) <= now) {
      clue.textContent = "Чорнило зникло";
      clue.classList.add("faded");
      clue.removeAttribute("data-fades-at");
    }
  }
  const clocks = document.querySelectorAll("[data-clock]");
  if (!clocks.length || !room?.turn) return;
  const ms = Math.max(0, room.turn.deadline - Date.now() - clockOffset);
  const n = Math.ceil(ms / 1000);
  const text = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  for (const clock of clocks) {
    clock.textContent = text;
    clock.classList.toggle("urgent", n < 11);
  }
  if (room.stage === "playing") effects.countdown(clocks, ms, room);
}

setInterval(tick, 300);

function emit(event, data) {
  if (!socket.connected) return Promise.reject(new Error("Немає з’єднання із сервером."));
  return new Promise((resolve, reject) =>
    socket.timeout(8000).emit(event, data, (err, reply) => {
      if (err || !reply?.ok)
        reject(new Error(reply?.error || "Сервер не відповідає. Перевір з’єднання."));
      else resolve(reply);
    }),
  );
}

const act = (data) => emit("action", { turnId: room?.turn?.id, ...data });

async function api(path, method = "GET", body) {
  const response = await fetch("/api/decks" + path, {
    method,
    headers: { "X-Deck-Key": key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok || (result === null && response.status !== 204))
    throw new Error(result?.error || "Сервер тимчасово недоступний. Спробуй за хвилину.");
  return result;
}

async function loadDecks() {
  decks = await api("");
  render();
}

function navigate(next) {
  page = next;
  render();
  window.scrollTo({ top: 0 });
  app?.focus({ preventScroll: true });
}

function updateCount() {
  const field = $("#deck-form")?.elements.words;
  if (field && $("#word-count"))
    $("#word-count").textContent =
      "Карток: " + field.value.split(/\r?\n/u).filter((w) => w.trim()).length;
}

function showEditor(deck) {
  modal(deckEditor(deck));
  updateCount();
}

function forget() {
  voice.leave();
  effects.reset();
  sessionStorage.removeItem(savedRoom);
  room = null;
  page = "play";
  closeModal();
  render();
}

socket.on("connect", async () => {
  online = true;
  const saved = sessionStorage.getItem(savedRoom);
  if (saved) {
    let data;
    try {
      data = JSON.parse(saved);
    } catch {
      sessionStorage.removeItem(savedRoom);
    }
    if (data) {
      try {
        await emit("resume", { ...data, key });
      } catch (error) {
        if (!socket.connected) return;
        if (/місце|Сесію|Кімнату не знайдено/u.test(error.message)) forget();
        notify(error.message);
      }
    }
  }
  render();
});

socket.on("disconnect", () => {
  voice.leave();
  online = false;
  render();
});

socket.on("connect_error", () => {
  online = false;
  render();
});

// Хто з'являється, коли відкрито картку Дискорда (по одному на світ)
// Беремо першу експортовану функцію модуля: так не важливо, як саме вона названа.
// Якщо модуль нічого не експортує, маскот просто не покажеться (у консолі буде попередження).
const firstExport = (mod, name) => {
  const fn = Object.values(mod).find((v) => typeof v === "function");
  if (!fn) console.warn(name + ": модуль нічого не експортує, маскот не покажеться.");
  return fn;
};
const discordMascots = {
  rezero: showRezeroDiscord,
  hogwarts: firstExport(umbridge, "umbridge.js"),
  equestria: firstExport(pony, "pony.js"),
};

// Спрацьовує лише в момент переходу «гра йде» -> «гру завершено» через Дискорд,
// тому при перепідключенні чи оновленні сторінки маскот не повторюється.
// У яких світах затемнювати екран, поки висить маскот (true / false)
const DIM_WORLDS = { rezero: true, hogwarts: false, equestria: false };
const DIM_MS = 5600; // трохи довше, ніж маскот на екрані (HIDE_AFTER_MS 5200 + затримка)

// Напівпрозорий чорний шар під маскотом: плавно з'являється й зникає
let dimEl, dimTimer;
function dimScreen(ms = DIM_MS) {
  if (!dimEl) {
    const style = document.createElement("style");
    style.textContent =
      ".mascot-dim{position:fixed;inset:0;z-index:2147482940;pointer-events:none;" +
      "background:rgba(4,2,12,.68);opacity:0;transition:opacity .5s ease}" +
      ".mascot-dim.on{opacity:1}" +
      "@media (prefers-reduced-motion: reduce){.mascot-dim{transition:none}}";
    document.head.append(style);
    dimEl = document.createElement("div");
    dimEl.className = "mascot-dim";
    dimEl.setAttribute("aria-hidden", "true");
    document.body.append(dimEl);
  }
  clearTimeout(dimTimer);
  void dimEl.offsetWidth; // щоб перехід спрацював навіть після швидкого повтору
  dimEl.classList.add("on");
  dimTimer = setTimeout(() => dimEl.classList.remove("on"), ms);
}

function announceDiscord(prev, next) {
  console.log("DISCORD CHECK", prev?.stage, next?.stage, next?.cause, next?.world); // TODO: прибрати після діагностики
  if (prev?.stage !== "playing" || next?.stage !== "finished" || next.cause !== "discord") return;
  console.log("DISCORD FIRED", next.world); // TODO: прибрати після діагностики
  const show = discordMascots[next.world];
  const lines = worlds[next.world]?.discordLines;
  setTimeout(() => {
    if (DIM_WORLDS[next.world]) dimScreen();
    show?.(lines);
  }, 1200); // даємо побачити саму картку й банер
}

socket.on("state", (state) => {
  if (
    room &&
    (room.stage !== state?.stage || room.turn?.id !== state?.turn?.id) &&
    $("#modal")?.open &&
    $("#modal-content")?.querySelector("[data-turn-id],#magic-form")
  )
    closeModal();
  // Ефекти порівнюють старий і новий стан: переворот, проявлення чи чорнильний слід, банери, фінал.
  const prev = room;
  const events = effects.diff(room, state);
  effects.prepare(events);
  room = state;
  clockOffset = (state?.serverNow ?? Date.now()) - Date.now();
  render();
  effects.handle(events, state);
  announceDiscord(prev, state);
});

socket.on("notice", notify);
socket.on("replaced", () => {
  forget();
  notify("Твоє місце вже відкрито в іншій вкладці.");
});

document.addEventListener("input", (e) => {
  if (e.target.form) e.target.dataset.edited = "1";
  if (e.target.closest("#deck-form")) updateCount();
});

document.addEventListener("change", async (e) => {
  if (e.target.id === "power-select") {
    try {
      await act({ type: "power", power: e.target.value });
    } catch (error) {
      notify(error.message);
      render();
    }
  }
});

// Модалка закривається лише тоді, коли і натискання, і відпускання були на фоні.
// Так виділення тексту, яке закінчилося за межами вікна, не закриває його.
let backdropPress = false;
document.addEventListener("pointerdown", (e) => {
  backdropPress = e.target === $("#modal");
});

document.addEventListener("click", async (e) => {
  if (e.target === $("#modal")) {
    if (backdropPress) closeModal();
    return;
  }
  const b = e.target.closest("button");
  if (!b || b.disabled || b.getAttribute("aria-busy") === "true") return;
  // Поки сервер відповідає, кнопка показує очікування й не приймає повторних натискань.
  b.setAttribute("aria-busy", "true");
  try {
    await handleButton(b);
  } catch (error) {
    notify(error.message);
  } finally {
    b.removeAttribute("aria-busy");
  }
});

async function handleButton(b) {
  const d = b.dataset;
  if (d.world && !room && Object.hasOwn(worlds, d.world)) {
    selectedWorld = d.world;
    render();
    return;
  }
  if (d.voice) return await voice.action(d.voice);
  if ("close" in d) return closeModal();
  if ("sound" in d) {
    effects.setSound(!effects.soundOn());
    return render();
  }
  if ("finaleClose" in d) return effects.closeFinale();
  if (d.nav) return navigate(d.nav);
  if (d.mode) {
    rememberEntry();
    mode = d.mode;
    return render();
  }
  if ("copy" in d) {
    try {
      await navigator.clipboard.writeText(room?.code || "");
      notify("Код скопійовано.");
    } catch {
      modal(
        '<h2>Код кімнати</h2><p class="big-code">' +
          esc(room?.code || "") +
          "</p><p>Передай друзям цей код і адресу гри.</p>",
      );
    }
    return;
  }
  if ("leave" in d)
    return modal(
      `<h2>Покинути кімнату?</h2><p>${room?.stage === "playing" ? "Якщо учасник команди вийде, партія повернеться до лобі. Для короткої перерви можна просто оновити вкладку." : "Твоє місце в кімнаті звільниться."}</p><div class="row"><button class="secondary" data-close>Залишитися</button><button class="primary" data-exit>Вийти</button></div>`,
    );
  if ("exit" in d) {
    await act({ type: "leave" });
    return forget();
  }
  if (d.seat) return await act({ type: "seat", team: d.seat, role: d.role });
  if (d.act) return await act({ type: d.act });
  if ("card" in d) {
    const card = room?.cards?.[Number(d.card)];
    if (!card) return;
    return modal(
      `<h2>Відкрити картку?</h2><div class="chosen-card"><span>${esc(card.icon)}</span><b>${esc(card.word)}</b></div><div class="row"><button class="secondary" data-close>Скасувати</button><button class="primary" data-guess="${d.card}" data-turn-id="${room?.turn?.id ?? ""}">Відкрити</button></div>`,
    );
  }
  if ("guess" in d) {
    await act({ type: "guess", index: Number(d.guess), turnId: d.turnId });
    return closeModal();
  }
  if ("magic" in d) {
    const you = room?.players?.find((p) => p.id === room.you);
    if (you && room?.powers?.[you.team] === "twilight")
      return modal(
        `<h2>${roomStyle(room).world.spells.twilight}</h2><form id="magic-form" data-turn-id="${room?.turn?.id ?? ""}"><label>Додаткове слово-підказка<input name="word" required maxlength="32" autofocus></label><button class="primary">Застосувати магію</button></form>`,
      );
    return modal(
      `<h2>${roomStyle(room).world.spells.fluttershy}</h2><p>Відкрити одну випадкову нейтральну картку? Ця здібність доступна раз за партію.</p><button class="primary" data-flutter data-turn-id="${room?.turn?.id ?? ""}">Відкрити нейтральну</button>`,
    );
  }
  if ("flutter" in d) {
    await act({ type: "magic", turnId: d.turnId });
    return closeModal();
  }
  if ("deckNew" in d) return showEditor(null);
  if ("deckAi" in d) return modal(aiDeckEditor());

  if (d.deckShare) {
    const share = d.shared === "1";
    await api("/" + d.deckShare + "/share", "POST", { shared: share });
    await loadDecks();
    notify(share ? "Колоду додано до спільних: її бачать усі гравці." : "Колоду прибрано зі спільних.");
    return;
  }

  // Бібліотека колод інших гравців
  if ("deckLibrary" in d) {
    libraryQuery = "";
    library = await api("/library");
    return navigate("library");
  }
  if (d.libraryView) {
    const deck = library.find((x) => x?.id === d.libraryView);
    if (!deck) return;
    return modal(
      `<h2>${esc(deck.title)}</h2><p>${deck.words.length} карток</p><div class="chips">${deck.words.map((w) => "<span>" + esc(w.icon) + " " + esc(w.word) + "</span>").join("")}</div>`,
    );
  }
  if (d.librarySave) {
    await api("/library/" + d.librarySave + "/save", "POST");
    await loadDecks();
    library = await api("/library?q=" + encodeURIComponent(libraryQuery));
    render();
    notify("Колоду додано до твоїх. Вона з’явилась на сторінці «Колоди».");
    return;
  }

  if (d.deckEdit) return showEditor(decks.find((x) => x?.id === d.deckEdit));
  if (d.deckView) {
    const deck = decks.find((x) => x?.id === d.deckView);
    if (!deck) return;
    return modal(
      `<h2>${esc(deck.title)}</h2><p>${deck.words.length} карток</p><div class="chips">${deck.words.map((w) => "<span>" + esc(w.icon) + " " + esc(w.word) + "</span>").join("")}</div>`,
    );
  }
  if (d.deckDelete)
    return modal(
      `<h2>Видалити цю колоду?</h2><p>Уже створені кімнати збережуть свою копію слів.</p><div class="row"><button class="secondary" data-close>Скасувати</button><button class="primary" data-delete="${esc(d.deckDelete)}">Видалити колоду</button></div>`,
    );
  if (d.delete) {
    await api("/" + d.delete, "DELETE");
    await loadDecks();
    closeModal();
    notify("Колоду видалено.");
  }
}

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.dataset.pending) return;
  form.dataset.pending = "1";
  const values = Object.fromEntries(new FormData(form));
  // Кнопка форми показує очікування; data-busy задає текст на час запиту.
  const button = e.submitter || form.querySelector("button:not([type=button])");
  const label = button?.textContent;
  if (button) {
    button.setAttribute("aria-busy", "true");
    if (button.dataset.busy) button.textContent = button.dataset.busy;
  }
  try {
    switch (form.id) {
      case "entry-form": {
        nick = String(values.name || "").trim();
        code = String(values.code || "").trim().toUpperCase();
        const result = await emit(mode === "create" ? "createRoom" : "joinRoom", {
          name: nick,
          world: selectedWorld,
          code,
          key,
        });
        localStorage.setItem(savedName, nick);
        if (result?.code) {
          sessionStorage.setItem(savedRoom, JSON.stringify({ code: result.code, token: result.token }));
        }
        break;
      }
      case "settings-form":
        await act({
          type: "settings",
          deckId: values.deckId,
          seconds: Number(values.seconds),
          ...(room?.world === "hogwarts"
            ? { houses: { sun: values.sunHouse, moon: values.moonHouse }, mischief: values.mischief === "on" }
            : {}),
        });
        notify("Налаштування збережено.");
        break;
      case "chat-form":
        stickChat = true; // Своє повідомлення завжди прокручуємо в кінець чату.
        await act({ type: "chat", text: values.text });
        if ($("#chat-form")) {
          $("#chat-form").reset();
          if ($("#chat-form").elements.text) {
            delete $("#chat-form").elements.text.dataset.edited;
          }
        }
        break;
      case "clue-form":
        await act({ type: "clue", word: values.word, count: Number(values.count) });
        break;
      case "magic-form":
        await act({ type: "magic", word: values.word, turnId: form.dataset.turnId });
        closeModal();
        break;
      case "deck-form": {
        const id = form.dataset.id;
        await api(id ? "/" + id : "", id ? "PUT" : "POST", {
          title: values.title,
          words: String(values.words || "")
            .split(/\r?\n/u)
            .map((w) => w.trim())
            .filter(Boolean),
        });
        await loadDecks();
        closeModal();
        notify("Колоду збережено.");
        break;
      }
      // Створення колоди через ШІ за темою
      case "ai-deck-form": {
        await api("/generate", "POST", { theme: values.theme });
        await loadDecks();
        closeModal();
        notify("Колоду створено. Вона з’явилася в списку.");
        break;
      }

      // Пошук у бібліотеці колод інших гравців
      case "library-form": {
        libraryQuery = String(values.q || "").trim();
        library = await api("/library?q=" + encodeURIComponent(libraryQuery));
        render();
        break;
      }
    }
  } catch (error) {
    notify(error.message);
  } finally {
    delete form.dataset.pending;
    if (button) {
      button.removeAttribute("aria-busy");
      if (button.dataset.busy) button.textContent = label;
    }
  }
});

render();
loadDecks().catch((error) => notify(error.message));
socket.connect();
