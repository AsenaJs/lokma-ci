const winter = new Date(2025, 0, 15, 12);
const summer = new Date(2025, 6, 15, 12);
console.log(process.env.TZ, new Intl.DateTimeFormat().resolvedOptions().timeZone);
console.log(winter.toISOString(), summer.toISOString(), winter.getTimezoneOffset(), summer.getTimezoneOffset());
console.log(`${winter}`, "|", summer.toLocaleString("en-US"), "|", summer.toLocaleDateString("de-DE", { dateStyle: "full" } as any));
console.log(new Date("2025-03-30T01:30").toISOString(), Date.parse("Thu, 01 Jan 1970 00:00:00 GMT+0200"));
console.log(new Date(NaN).getTime(), Date.UTC(2024, 1, 29), new Date(2024, 1, 30).getDate());
