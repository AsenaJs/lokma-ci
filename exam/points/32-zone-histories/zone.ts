const zone = process.argv[2];
const answer = (what: string, f: () => unknown) => {
  try {
    console.log(what, f());
  } catch (error) {
    console.log(what, "throws", (error as Error).name);
  }
};
console.log(`TZ=${process.env.TZ}`);
answer("  own zone:", () => new Intl.DateTimeFormat().resolvedOptions().timeZone);
for (const at of [-1619143385444, -946771200000]) {
  console.log(`  at ${new Date(at).toISOString()}`);
  answer("    Temporal:", () => Temporal.Instant.fromEpochMilliseconds(at).toZonedDateTimeISO(zone).toString());
  answer("    Date, minutes behind UTC:", () => new Date(at).getTimezoneOffset());
  answer("    Date, hours:", () => `${new Date(at).getHours()}:${new Date(at).getMinutes()}`);
  for (const language of ["en-US", "de-DE"]) {
    answer(`    Intl, ${language}:`, () =>
      new Intl.DateTimeFormat(language, { timeZone: zone, hour: "2-digit", minute: "2-digit", timeZoneName: "longOffset" }).format(at),
    );
  }
}
answer("  changes before 1960:", () => {
  let time = Temporal.Instant.from("1960-01-01T00:00Z").toZonedDateTimeISO(zone);
  const all: string[] = [];
  for (let before = time.getTimeZoneTransition("previous"); before; before = time.getTimeZoneTransition("previous")) {
    time = before;
    all.push(time.toString({ timeZoneName: "never" }));
  }
  return `${all.length} ${all.slice(-3).join(" ")}`;
});
