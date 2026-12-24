const answer = (what: string, f: () => unknown) => {
  try {
    console.log(what, f());
  } catch (error) {
    console.log(what, "throws", (error as Error).name, (error as Error).message);
  }
};
console.log(`TZ=${process.env.TZ}`);
answer("  own zone:", () => new Intl.DateTimeFormat().resolvedOptions().timeZone);
for (const day of ["2010-01-15", "2010-07-15", "2025-01-15", "2025-07-15"]) {
  const noon = new Date(`${day}T12:00:00Z`);
  answer(`  ${day}, 12:00 UTC, Date:`, () => noon.toString());
  answer("    from local time:", () => new Date(`${day}T12:00:00`).toISOString());
  answer("    Intl, Asia/Tokyo:", () => noon.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
  answer("    Temporal, Europe/Istanbul:", () => Temporal.Instant.from(`${day}T12:00Z`).toZonedDateTimeISO("Europe/Istanbul").toString());
}
