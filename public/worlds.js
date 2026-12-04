export const houses = {
  gryffindor: { name: "Ґрифіндор", mark: "🦁", color: "#e18b76", ink: "#823d34" },
  slytherin: { name: "Слизерин", mark: "🐍", color: "#89cbb2", ink: "#235d50" },
  ravenclaw: { name: "Рейвенклов", mark: "🦅", color: "#95bce3", ink: "#335779" },
  hufflepuff: { name: "Гафелпаф", mark: "🦡", color: "#e7c368", ink: "#7d6327" },
};
export const defaultHouses = { sun: "gryffindor", moon: "slytherin" };
export const worlds = {
  hogwarts: {
    title: "Гоґвортс", genitive: "Гоґвортсу", magic: "Магія Гоґвортсу",
    intro: "Розшифруйте підказки капітана на Карті Мародерів. Обійдіть Чорну мітку.",
    spells: { twilight: "Чаша спогадів", fluttershy: "Ревеліо" },
    symbols: { twilight: "♜", fluttershy: "✴" }, danger: "Чорна мітка",
    // Репліки маскота (Амбридж), коли відкрито Чорну мітку
    discordLines: [
      "Ох, Чорна мітка! Я ж казала: без дисципліни добра не буде, дорогі мої.",
      "Яка прикрість. Це піде до вашого особистого досьє.",
      "Хі-хі. Я попереджала про наслідки. Ну, майже попереджала.",
      "Вас ніхто не змушував бути такими необережними, дорогі мої.",
    ],
  },
  equestria: {
    title: "Еквестрія", genitive: "Еквестрії", magic: "Магія поні",
    intro: "Дай підказку. Знайди знаки своєї команди. Остерігайся Дискорда.",
    spells: { twilight: "Твайлайт", fluttershy: "Флаттершай" },
    symbols: { twilight: "✶", fluttershy: "❀" }, danger: "Дискорд",
    // Репліки маскота (поні), коли відкрито картку Дискорда
    discordLines: [
      "Дискорд сміється з вас. І я теж, трішки.",
      "Хаос переміг. Ти сама це обрала.",
      "Моя сила росте, а ваша гра — ні. Кінець.",
      "Не та картка. Зовсім не та.",
    ],
  },
  rezero: {
    title: "Re:Zero", genitive: "Re:Zero", magic: "Магія духів і мана",
    intro: "Дай точну підказку й тримайся обраного шляху. Остерігайся Повернення через смерть.",
    spells: { twilight: "Пак", fluttershy: "Беатрис" },
    symbols: { twilight: "❄", fluttershy: "✦" }, danger: "Повернення через смерть",
    // Репліки НОВОГО персонажа (не Рем), коли відкрито «Повернення через смерть».
    // Тимчасові: перепишіть під свого персонажа.
    discordLines: [
      "Повернення через смерть... Цього разу відмотати вже не вийде.",
      "Один хибний вибір, і весь шлях пішов нанівець.",
      "Світ не прощає таких помилок. Партію завершено.",
      "Ви обрали не ту картку. Усе скінчено.",
    ],
  },
};
export function roomStyle(room) {
  const wizard = room.world === "hogwarts";
  const rezero = room.world === "rezero";
  const world = worlds[room.world] || worlds.equestria;
  const first = houses[room.houses?.sun] || houses.gryffindor;
  const second = houses[room.houses?.moon] || houses.slytherin;
  return {
    world,
    wizard,
    rezero,
    names: {
      sun: wizard ? first.name : rezero ? "Луґніка" : "Селестія",
      moon: wizard ? second.name : rezero ? "Відьми" : "Луна",
      neutral: "Нейтральна",
      discord: world.danger,
    },
    marks: {
      sun: wizard ? first.mark : rezero ? "❄" : "☀",
      moon: wizard ? second.mark : rezero ? "✦" : "☾",
      neutral: "◇",
      discord: wizard ? "☠" : rezero ? "↺" : "ϟ",
    },
  };
}
