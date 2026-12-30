const day = new Date(Date.UTC(2026, 11, 30, 15, 4, 5));
console.log(day.toLocaleDateString("de", { dateStyle: "full", timeZone: "UTC" }));
for (const language of JSON.parse(process.env.LANGUAGES_OF_THE_USER ?? '["\\u0066r","\\u006bo","n\\u006c-BE"]') as string[]) {
  console.log(language, day.toLocaleDateString(language, { dateStyle: "full", timeZone: "UTC" }), (1234.5).toLocaleString(language, { style: "currency", currency: "EUR" }));
  console.log(["ñ", "n", "o", "é", "가"].sort(new Intl.Collator(language).compare).join(""), new Intl.PluralRules(language).select(1), new Intl.RelativeTimeFormat(language).format(-2, "week"));
}
