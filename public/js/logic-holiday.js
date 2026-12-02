// Which night of Hanukkah is it? Pure: no DOM, no data. The office menorah lights that many candles.
// First evening of each year's Hanukkah (the first candle is lit that evening), month and day.
// Sources checked 1 Dec 2026: 2026 Dec 4, 2027 Dec 24, 2028 Dec 12, 2029 Dec 1, 2030 Dec 20.
export const FIRST_EVENING = { 2026: [12, 4], 2027: [12, 24], 2028: [12, 12], 2029: [12, 1], 2030: [12, 20] };
const LIT_FROM = 16;   // the hour, local time, from which that evening's candles count (about dusk in December)

// 1..8 while it is Hanukkah where the player is (night k runs from late afternoon of its day to late
// afternoon of the next), otherwise 0. Dates are read in the player's own time zone.
export function hanukkahNight(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  if (!d) return 0;
  // A year's festival can run into January, so last year's is tried too.
  for (const year of [d.getFullYear(), d.getFullYear() - 1]) {
    const f = FIRST_EVENING[year];
    if (!f) continue;
    const start = new Date(year, f[0] - 1, f[1], LIT_FROM, 0, 0, 0).getTime();
    const hours = (d.getTime() - start) / 3600000;
    if (hours >= 0 && hours < 8 * 24) return Math.floor(hours / 24) + 1;
  }
  return 0;
}

// How many candles the office menorah shows: tonight's count during Hanukkah, all eight the rest of the time
// (so it never looks forgotten). The shamash is always there as well.
export const candlesTonight = (date = new Date()) => hanukkahNight(date) || 8;
