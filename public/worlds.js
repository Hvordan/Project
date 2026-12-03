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
  },
  equestria: {
    title: "Еквестрія", genitive: "Еквестрії", magic: "Магія поні",
    intro: "Дай підказку. Знайди знаки своєї команди. Остерігайся Дискорда.",
    spells: { twilight: "Твайлайт", fluttershy: "Флаттершай" },
    symbols: { twilight: "✶", fluttershy: "❀" }, danger: "Дискорд",
  },
  rezero: {
    title: "Re:Zero", genitive: "Re:Zero", magic: "Магія духів і мана",
    intro: "Дай точну підказку й тримайся обраного шляху. Остерігайся Повернення через смерть.",
    spells: { twilight: "Пак", fluttershy: "Беатрис" },
    symbols: { twilight: "❄", fluttershy: "✦" }, danger: "Повернення через смерть",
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
