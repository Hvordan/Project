import { houses, roomStyle } from "./worlds.js";
import { esc, opt, spellRules } from "./ui.js";
import { soundOn } from "./effects.js";

const teams = ["sun", "moon"];
const me = (s) => s.players.find((p) => p.id === s.you);
export function roomHeader(s) {
  const host = s.players.find((p) => p.id === s.host);
  return `<div class="room-bar"><div><span class="muted">Кімната</span> <button class="code" title="Скопіювати код кімнати" data-copy>${esc(s.code)} ⧉</button></div><div class="row">
  ${host && !host.online ? '<button class="text-btn" data-act="claimHost">Стати ведучим</button>' : ""}
  <button class="text-btn sound-toggle" data-sound aria-pressed="${soundOn()}" aria-label="Звук" title="Звук і вібрація у грі"><span aria-hidden="true">♪</span><span class="sound-label" aria-hidden="true"> Звук</span></button>
  <button class="text-btn" data-leave>Покинути кімнату</button></div></div>
  <div class="row voice-row" role="group" aria-label="Спільний голосовий чат">
    <button class="secondary" data-voice="join">Приєднатися до голосового чату</button>
    <button class="secondary" data-voice="mute" hidden>Вимкнути мікрофон</button>
    <button class="secondary" data-voice="play" hidden>Увімкнути звук чату</button>
    <button class="text-btn" data-voice="leave" hidden>Вийти з голосового чату</button>
    <small class="muted" id="voice-status" role="status"></small>
  </div>`;
}
function chat(s) {
  return `<section class="panel chat"><h3>Спільний чат</h3><div id="chat-list" aria-label="Повідомлення">${s.chat.length ? s.chat.map((m) => `<p><b>${esc(m.name)}</b> ${esc(m.text)}</p>`).join("") : '<p class="muted">Тут можна привітатися з командою.</p>'}</div>
  <form id="chat-form" class="inline"><input name="text" aria-label="Повідомлення" required maxlength="240" placeholder="Повідомлення…"><button class="secondary">Надіслати</button></form></section>`;
}
function playerLine(p, s) {
  return `<li><span class="status ${p.online ? "on" : ""}" title="${p.online ? "Онлайн" : "Поза мережею"}"></span><b>${esc(p.name)}${p.id === s.you ? " (ти)" : ""}</b><small>${p.role === "captain" ? "Капітан" : "Розвідник"}${!p.online ? " · офлайн" : ""}</small></li>`;
}
export function lobbyPage(s, decks) {
  const { world, wizard, names, marks } = roomStyle(s);
  const spellNames = world.spells, spellMark = world.symbols;
  const you = me(s),
    host = s.host === s.you;
  const eligible = teams.every((t) =>
    ["captain", "scout"].every((role) =>
      s.players.some((p) => p.team === t && p.role === role && p.online),
    ),
  );
  const chosen = decks.some((d) => d.id === s.deck.id) ? decks : [s.deck, ...decks];
  const waiting = s.players.filter((p) => !p.team).map((p) => esc(p.name));
  return (
    roomHeader(s) +
    `<div class="page-head tight"><h1>${wizard ? "Велика зала" : "Лобі кімнати"}</h1><p>Передай друзям код <strong>${s.code}</strong>. Оберіть команди й ролі.</p></div>
  <div class="team-grid">${teams
    .map((t) => {
      const members = s.players.filter((p) => p.team === t),
        captain = members.find((p) => p.role === "captain");
      const power = s.powers[t];
      return `<section class="panel team ${t}"><header><span class="crest">${marks[t]}</span><div><small>${wizard ? "Факультет" : "Команда"}</small><h2>${names[t]}</h2></div><span class="member-count">${members.length}</span></header>
    <ul>${members.length ? members.map((p) => playerLine(p, s)).join("") : '<li class="muted">Місця ще вільні</li>'}</ul>
    <div class="row"><button class="secondary" data-seat="${t}" data-role="captain" ${captain ? "disabled" : ""}>Стати капітаном</button><button class="secondary" data-seat="${t}" data-role="scout" ${you.team === t && you.role === "scout" ? "disabled" : ""}>Стати розвідником</button></div>
    <div class="team-spell">${
      you.team === t && you.role === "captain"
        ? `<label>Магія команди<select id="power-select">${Object.keys(spellNames)
            .map((k) => opt(k, spellNames[k], power))
            .join("")}</select></label>`
        : `<strong>${spellMark[power]} ${spellNames[power]}</strong>`
    }<p>${spellRules[power]}</p></div></section>`;
    })
    .join("")}</div>
  ${waiting.length ? '<p class="muted waiting">Ще обирають команду: ' + waiting.join(", ") + ".</p>" : ""}
  <div class="lobby-bottom"><section class="panel settings"><h3>Налаштування партії</h3>${
    host
      ? `<form id="settings-form">${wizard ? teams.map((side, i) => `<label>${i ? "Другий факультет" : "Перший факультет"}<select name="${side}House">${Object.entries(houses).map(([id, house]) => opt(id, house.name, s.houses[side])).join("")}</select></label>`).join("") : ""}<label>Колода<select name="deckId">${chosen.map((d) => opt(d.id, d.title, s.deck.id)).join("")}</select></label><label>Час на хід<select name="seconds">${[45, 60, 90, 120, 180].map((n) => opt(n, n + " с", s.seconds)).join("")}</select></label>${wizard ? `<label class="ink-option"><input type="checkbox" name="mischief" ${s.mischief ? "checked" : ""}><span>Витівка Візлі · Невидиме чорнило<small>У перший хід кожного факультету підказка зникає за 3 секунди.</small></span></label>` : ""}<button class="secondary">Зберегти налаштування</button></form>
  <button class="primary full" data-act="start" ${eligible ? "" : "disabled"}>Почати гру</button>${eligible ? "" : '<p class="note">Потрібні капітан і розвідник онлайн у кожній команді.</p>'}`
      : `<p>${esc(s.deck.title)} · ${s.seconds} с на хід</p>${wizard && s.mischief ? "<p>Витівка Візлі · Невидиме чорнило</p>" : ""}<p class="muted">Коли обидві команди зберуться, ведучий почне партію.</p>`
  }</section>${chat(s)}</div>`
  );
}
function turnActions(s) {
  const { spells: spellNames, symbols: spellMark } = roomStyle(s).world;
  const you = me(s),
    t = s.turn;
  if (s.stage === "finished")
    return `<h3>Партію завершено</h3><p>${esc(s.reason)}</p>${s.host === s.you ? '<button class="primary" data-act="lobby">Зіграти ще раз</button>' : '<p class="note">Ведучий може відкрити нову партію.</p>'}`;
  const active = you.team === t.team;
  const captain = active && you.role === "captain";
  const scout = active && you.role === "scout";
  const power = you.team && s.powers[you.team];
  return `<h3>Підказка капітана</h3>${t.ink ? '<p class="ink-notice">🪶 Невидиме чорнило · підказку видно 3 секунди</p>' : ""}${t.clues.length ? t.clues.map((c) => `<div class="clue"><span ${c.fadesAt && c.word ? `data-fades-at="${c.fadesAt}"` : ""}>${esc(c.word ?? "Чорнило зникло")}</span> ${c.count ? "<b>" + c.count + "</b>" : "<small>магія</small>"}</div>`).join("") : '<p class="muted">Капітан добирає слово…</p>'}
    ${captain && t.phase === "clue" ? `<form id="clue-form"><label>Одне слово<input name="word" required maxlength="32" placeholder="Наприклад, ніч"></label><label>Кількість карток<select name="count">${Array.from({ length: s.remaining[you.team] }, (_, i) => opt(i + 1, i + 1, 1)).join("")}</select></label><button class="primary full">Дати підказку</button></form>` : ""}
    ${t.phase === "guess" ? '<p class="note">Залишок спроб: ' + t.guesses + "</p>" : ""}
    ${scout && t.phase === "guess" ? '<p class="note">Натисни картку на полі, щоб обрати її.</p><button class="secondary full" data-act="pass">Передати хід</button>' : ""}
    ${
      you.team
        ? `<div class="magic-area"><h3>${spellMark[power]} ${spellNames[power]}</h3><p>${spellRules[power]}</p>
    ${s.used[you.team] ? "<small>Магію вже використано</small>" : captain && (power === "fluttershy" || t.phase === "guess") ? '<button class="secondary full" data-magic>Застосувати магію</button>' : "<small>Один раз за партію</small>"}</div>`
        : ""
    }`;
}
// Підказка для гравця, чия команда зараз ходить.
function turnHint(s, you) {
  if (s.stage !== "playing" || you.team !== s.turn.team) return "";
  if (you.role === "captain" && s.turn.phase === "clue") return "Твій хід — дай підказку";
  if (you.role === "scout" && s.turn.phase === "guess") return "Твій хід — обери картку";
  return "Хід твоєї команди";
}
// Компактна липка смужка над полем: на телефоні підказка й таймер завжди на виду.
// Слово з невидимим чорнилом теж зникає тут (data-fades-at обробляє tick() у main.js).
function turnStrip(s, you, marks, names) {
  const t = s.turn,
    mine = you.team === t.team;
  const clues = t.clues.length
    ? t.clues
        .map(
          (c) =>
            `<b><span class="strip-word" ${c.fadesAt && c.word ? `data-fades-at="${c.fadesAt}"` : ""}>${esc(c.word ?? "Чорнило зникло")}</span>${c.count ? ` <span class="strip-count">${c.count}</span>` : ' <small>магія</small>'}</b>`,
        )
        .join('<i aria-hidden="true">+</i>')
    : `<span class="muted">${mine && you.role === "captain" ? "Дай підказку нижче" : "Капітан добирає слово…"}</span>`;
  return `<div class="turn-strip ${t.team}${mine ? " our-turn" : ""}">
    <span class="strip-team" title="Хід команди ${names[t.team]}" aria-hidden="true">${marks[t.team]}</span>
    <span class="strip-clue">${clues}</span>
    ${t.phase === "guess" ? `<span class="strip-guesses">Спроб: ${t.guesses}</span>` : ""}
    <span class="clock" data-clock aria-hidden="true">—</span></div>`;
}
// Довжина найдовшого слова: на вузьких екранах шрифт картки підлаштовується під неї,
// щоб «Мандрагора» не рвалася посередині.
const longest = (word) => Math.max(...word.split(/\s+/u).map((w) => [...w].length));
export function gamePage(s) {
  const { marks, names } = roomStyle(s);
  const you = me(s),
    finished = s.stage === "finished",
    current = finished ? s.winner : s.turn.team;
  const ourTurn = !finished && you.team === current;
  const canGuess = ourTurn && you.role === "scout" && s.turn.phase === "guess";
  const hint = turnHint(s, you);
  return (
    roomHeader(s) +
    `<div class="game-head"><div><small>${esc(s.deck.title)} · ${you.role === "captain" ? "Ти капітан" : you.role === "scout" ? "Ти розвідник" : "Ти спостерігач"}${you.team ? " · " + names[you.team] : ""}</small>
    <h1>${finished ? "Перемогла команда" : "Хід команди"} <em class="ink-${current}">${names[current]}</em></h1>${hint ? `<span class="turn-badge">${hint}</span>` : ""}</div>
    ${!finished ? '<span class="clock" data-clock aria-label="Час до кінця ходу">—</span>' : ""}</div>
  <div class="game-layout"><section>${finished ? "" : turnStrip(s, you, marks, names)}<div class="scorebar">${teams.map((t) => `<span class="score ${t}">${marks[t]} ${names[t]} <b>${s.remaining[t]}</b></span>`).join("")}<small>Знаків лишилось</small></div>
  <div class="board${ourTurn ? " our-turn" : ""}${canGuess ? " can-guess" : ""}${you.role === "captain" ? " captain-view" : ""}">${s.cards
    .map((c, i) => {
      const label = c.kind ? names[c.kind] : "Прихована";
      // Відкрита картка зберігає підпис типу й отримує позначку ✓ (в обох світах).
      return `<button class="tile ${c.kind || "hidden"} ${c.open ? "revealed" : ""}" aria-label="${esc(c.word)}, ${label}${c.open ? ", відкрито" : ""}" data-card="${i}" data-face="${esc(c.icon)}&#10;${esc(c.word)}" ${canGuess && !c.open ? "" : "disabled"}>
      <span class="card-mark" aria-hidden="true">${c.kind ? marks[c.kind] : "✧"}</span>${c.open ? '<span class="card-seal" aria-hidden="true">✓</span>' : ""}<span class="tile-icon" aria-hidden="true">${esc(c.icon)}</span>
      <b style="--len:${longest(c.word)}">${esc(c.word)}</b><small>${c.kind ? label : ""}</small></button>`;
    })
    .join("")}</div></section><aside class="panel turn">${turnActions(s)}</aside></div>
  <div class="lobby-bottom"><section class="panel history"><h3>Історія партії</h3><ol reversed>${[...s.history]
    .reverse()
    .map((line) => "<li>" + esc(line) + "</li>")
    .join("")}</ol></section>${chat(s)}</div>`
  );
}
