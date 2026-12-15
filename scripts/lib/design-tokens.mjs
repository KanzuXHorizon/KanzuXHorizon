export const FONT_SERIF =
  "Georgia,'Iowan Old Style','Palatino Linotype',Palatino,'Times New Roman',serif";
export const FONT_SANS =
  "Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
export const FONT_MONO =
  "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";

// HORIZON — Quiet Infinity. Two separately art-directed editions.
// Obsidian Dark: deep void, champagne corona, lunar secondary.
// Celestial Ivory Light: warm ivory paper, ink linework, bronze accents.
export const PALETTES = {
  dark: {
    id: "obsidian",
    label: "Obsidian Dark",
    background: "#090C12",
    backgroundSoft: "#0E141E",
    panel: "#131A25",
    ink: "#F3EEE5",
    ivory: "#F3EEE5",
    muted: "#7B8CA8",
    lunar: "#7B8CA8",
    faint: "#3B465C",
    champagne: "#C8B28A",
    rule: "#C8B28A",
    star: "#F3EEE5",
    disc: "#02040A",
    glow: "#C8B28A",
    languageTint: "#C8B28A",
    heat: ["#161D29", "#2C3648", "#585443", "#927F5C", "#C8B28A"],
  },
  light: {
    id: "ivory",
    label: "Celestial Ivory",
    background: "#F3EEE5",
    backgroundSoft: "#EBE3D5",
    panel: "#FAF6EE",
    ink: "#1B2331",
    ivory: "#1B2331",
    muted: "#5C6B85",
    lunar: "#5C6B85",
    faint: "#C9BEAE",
    champagne: "#8A6E3F",
    rule: "#B7A383",
    star: "#8A6E3F",
    disc: "#1B2331",
    glow: "#B79B68",
    languageTint: "#8A6E3F",
    heat: ["#E6DCCB", "#D5C6AC", "#B9A37D", "#987D52", "#6B542E"],
  },
};

export const THEMES = ["dark", "light"];
export const VARIANTS = ["desktop", "mobile"];
