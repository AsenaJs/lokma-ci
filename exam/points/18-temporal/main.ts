const { PlainDate, PlainTime, PlainDateTime, ZonedDateTime, Instant, Duration, PlainYearMonth, Now } = Temporal;
console.log(PlainDate.from("2024-02-29").add({ years: 1 }).toString(), PlainDate.from("2025-01-31").add({ months: 1 }).toString());
console.log(PlainDate.from("2025-03-01").until("2026-05-09", { largestUnit: "year" }).toString(), PlainDate.from("2025-12-24").dayOfWeek, PlainDate.from("2025-12-29").weekOfYear);
console.log(PlainTime.from("23:59:59.999999999").add({ nanoseconds: 1 }).toString(), PlainDateTime.from("2025-06-01T12:34:56.789").round({ smallestUnit: "minute" }).toString());
const before = ZonedDateTime.from("2025-03-09T01:30[America/New_York]");
console.log(before.add({ hours: 1 }).toString(), before.add({ days: 1 }).toString(), before.hoursInDay);
console.log(before.withTimeZone("Asia/Kolkata").toString(), before.getTimeZoneTransition("next")!.toString());
console.log(Instant.fromEpochMilliseconds(0).toString({ timeZone: "Asia/Tokyo" } as any), Instant.from("2025-01-01T00:00Z").epochNanoseconds);
console.log(Duration.from({ hours: 50, minutes: 90 }).round({ largestUnit: "day" }).toString(), Duration.compare({ hours: 24 }, { minutes: 1440 }));
console.log(PlainYearMonth.from("2024-02").daysInMonth, PlainDate.from("2025-06-01").withCalendar("islamic-civil").toString(), typeof Now.instant().epochMilliseconds);
console.log(PlainDate.from("2025-06-01").toLocaleString("de-DE", { dateStyle: "long" } as any));
try {
  PlainDate.from("2025-02-30");
} catch (error) {
  console.log((error as Error).name);
}
