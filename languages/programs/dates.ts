const day = new Date(Date.UTC(2026, 11, 30, 15, 4, 5));
const later = new Date(Date.UTC(2027, 0, 2, 9, 30));
for (const style of ["full", "long", "medium", "short"] as const) {
  console.log(new Intl.DateTimeFormat("de", { dateStyle: style, timeStyle: style, timeZone: "Europe/Berlin" }).format(day));
  console.log(new Intl.DateTimeFormat("fr", { dateStyle: style, timeStyle: style, timeZone: "UTC" }).format(day));
}
console.log(new Intl.DateTimeFormat("de", { dateStyle: "long", timeZone: "UTC" }).formatRange(day, later));
console.log(JSON.stringify(new Intl.DateTimeFormat("fr", { weekday: "short", month: "narrow", era: "long", year: "numeric", timeZone: "UTC" }).formatToParts(day)));
const relative = new Intl.RelativeTimeFormat("de", { numeric: "auto" });
console.log([-2, -1, 0, 1, 3].map(days => relative.format(days, "day")).join(" | "), relative.format(-5, "quarter"));
console.log(day.toLocaleDateString("fr", { month: "long", day: "numeric", timeZone: "UTC" }), day.toLocaleTimeString("de", { timeZone: "Asia/Tokyo", timeZoneName: "long" }));
