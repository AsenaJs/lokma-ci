const noon = new Date("2026-06-01T12:00:00Z");
console.log(noon.getHours(), noon.getTimezoneOffset(), noon.toString());
console.log(new Intl.DateTimeFormat().resolvedOptions().timeZone, Temporal.Now.timeZoneId());
console.log(noon.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
console.log(Temporal.Instant.from("2026-06-01T12:00Z").toZonedDateTimeISO("America/New_York").toString());
console.log(new Date(2026, 9, 25, 12).toISOString());
