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
};
export function roomStyle(room) {
  const wizard = room.world === "hogwarts";
  const world = wizard ? worlds.hogwarts : worlds.equestria;
  const first = houses[room.houses?.sun] || houses.gryffindor;
  const second = houses[room.houses?.moon] || houses.slytherin;
  return {
    world, wizard,
    names: { sun: wizard ? first.name : "Селестія", moon: wizard ? second.name : "Луна", neutral: "Нейтральна", discord: world.danger },
    marks: { sun: wizard ? first.mark : "☀", moon: wizard ? second.mark : "☾", neutral: "◇", discord: wizard ? "☠" : "ϟ" },
  };
}
