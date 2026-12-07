// Crisp monochrome 24x24 vector SVG glyph paths for all 12 zodiac signs and 12 celestial bodies
// (including Earth for Heliocentric Magi charts). Eliminates iOS WebKit color-emoji overrides inside SVG wheels.

export const ZODIAC_PATHS = {
  Aries: "M6 9C6 5.8 9.2 4.5 12 9.5C14.8 4.5 18 5.8 18 9M12 9.5V20",
  Taurus: "M6 5.5C7.6 8.2 10 9.5 12 9.5C14 9.5 16.4 8.2 18 5.5M12 9.5A5.2 5.2 0 1 0 12 19.9A5.2 5.2 0 1 0 12 9.5Z",
  Gemini: "M6 5.5C9.5 7.2 14.5 7.2 18 5.5M6 18.5C9.5 16.8 14.5 16.8 18 18.5M9.5 6.6V17.4M14.5 6.6V17.4",
  Cancer: "M17.5 8.5A3.2 3.2 0 1 0 11.1 8.5A3.2 3.2 0 1 0 17.5 8.5ZM14.3 5.3C9.2 5.3 6 7.8 5.5 11M6.5 15.5A3.2 3.2 0 1 0 12.9 15.5A3.2 3.2 0 1 0 6.5 15.5ZM9.7 18.7C14.8 18.7 18 16.2 18.5 13",
  Leo: "M8.5 13.5A3.3 3.3 0 1 1 5.2 10.2A3.3 3.3 0 0 1 8.5 13.5ZM7.8 11.2C9.2 6.2 14.8 5.5 15.8 10.5C16.6 14.5 14.2 18.2 16.8 19.2C17.8 19.6 18.8 19 19.2 18",
  Virgo: "M5.5 6.5V16.5M5.5 9C5.5 6.5 9.2 6.5 9.2 9V16.5M9.2 9C9.2 6.5 12.9 6.5 12.9 9V16.5C12.9 18.5 14.8 19.5 17.5 18M12.9 11C15.5 9.2 18.2 11.2 16.2 14.8L12 19.2",
  Libra: "M5 18H19M5 14.2H9.2A3.8 3.8 0 1 1 14.8 14.2H19",
  Scorpio: "M5 6.5V16.5M5 9.2C5 6.6 8.8 6.6 8.8 9.2V16.5M8.8 9.2C8.8 6.6 12.6 6.6 12.6 9.2V16.2C12.6 18.4 14.6 19 17.8 16.8M15.8 15.8L18.4 16.4L17.4 19",
  Sagittarius: "M6 18L18 6M11.5 6H18V12.5M7.8 12.2L11.8 16.2",
  Capricorn: "M5.5 7L9.5 16.5L13.2 8.5C14.2 6.5 17 7 17 9.8C17 13.2 14.5 15.5 14.5 17.5A2.2 2.2 0 1 0 18.9 17.5C18.9 15.5 16.2 14.8 13.8 16.5",
  Aquarius: "M4.5 10.5L7.5 7.5L10.5 10.5L13.5 7.5L16.5 10.5L19.5 7.5M4.5 16.5L7.5 13.5L10.5 16.5L13.5 13.5L16.5 16.5L19.5 13.5",
  Pisces: "M7.5 5C10.5 9 10.5 15 7.5 19M16.5 5C13.5 9 13.5 15 16.5 19M5.5 12H18.5"
};

export const BODY_PATHS = {
  sun: "M12 6.2A5.8 5.8 0 1 0 12 17.8A5.8 5.8 0 1 0 12 6.2ZM12 11.3A0.7 0.7 0 1 0 12 12.7A0.7 0.7 0 1 0 12 11.3Z",
  earth: "M12 5.8A6.2 6.2 0 1 0 12 18.2A6.2 6.2 0 1 0 12 5.8ZM5.8 12H18.2M12 5.8V18.2",
  moon: "M14.8 5.5A6.5 6.5 0 1 0 14.8 18.5A5.2 5.2 0 1 1 14.8 5.5Z",
  mercury: "M8.8 4.6C9.8 6.4 14.2 6.4 15.2 4.6M12 6.5A4.1 4.1 0 1 0 12 14.7A4.1 4.1 0 1 0 12 6.5ZM12 14.7V20M9.2 17.5H14.8",
  venus: "M12 5.5A4.6 4.6 0 1 0 12 14.7A4.6 4.6 0 1 0 12 5.5ZM12 14.7V20M9 17.5H15",
  mars: "M10.2 9.2A4.8 4.8 0 1 0 10.2 18.8A4.8 4.8 0 1 0 10.2 9.2ZM13.6 10.6L18.5 5.7M14.2 5.7H18.5V10",
  jupiter: "M7 8.5C7 5.8 11.5 5.8 11.5 9.2C11.5 11.8 7.5 14.5 6.2 15.2H17.8M14.5 5.5V19.5",
  saturn: "M6.5 7.5H12.5M9.5 5V16.8M9.5 11.2C12.2 9.2 15.5 10.5 14.8 13.8C14.2 16.5 13.5 18.2 16.5 19",
  uranus: "M7 5.8V12.5M17 5.8V12.5M7 9.2H17M12 5.5V14.2M12 14.2A2.8 2.8 0 1 0 12 19.8A2.8 2.8 0 1 0 12 14.2Z",
  neptune: "M7 6.2V11.2C7 14 17 14 17 11.2V6.2M12 5.5V19.8M9 17H15",
  pluto: "M8.5 5.8A3.5 3.5 0 1 0 15.5 5.8M7 9.8C7 13.2 17 13.2 17 9.8M12 12.6V19.8M9 16.6H15",
  chiron: "M12 13.2A3.3 3.3 0 1 0 12 19.8A3.3 3.3 0 1 0 12 13.2ZM12 13.2V5.2M12 9.5L16.2 5.8M12 9.5L16.2 12.2"
};

export function renderVectorGlyph(pathData, cx, cy, size, color, strokeWidth = 1.75) {
  if (!pathData) return "";
  const scale = size / 24;
  const tx = (cx - 12 * scale).toFixed(2);
  const ty = (cy - 12 * scale).toFixed(2);
  return `<g transform="translate(${tx},${ty}) scale(${scale.toFixed(3)})" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"><path d="${pathData}" /></g>`;
}
