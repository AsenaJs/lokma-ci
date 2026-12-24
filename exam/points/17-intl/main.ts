const date = new Date(Date.UTC(2025, 2, 9, 15, 4, 5));
for (const locale of ["en-US", "de-DE", "tr-TR", "ja-JP", "ar-EG", "hi-IN"]) {
  console.log(locale);
  console.log(" ", new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(-1234567.891));
  console.log(" ", new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(1_234_567));
  console.log(" ", new Intl.NumberFormat(locale, { style: "unit", unit: "kilometer-per-hour" }).format(88.5));
  console.log(" ", new Intl.NumberFormat(locale, { style: "percent" }).format(0.256));
  console.log(" ", new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Berlin" }).format(date));
  console.log(" ", new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" }).format(date));
  console.log(" ", new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-1, "day"), "/", new Intl.RelativeTimeFormat(locale).format(3, "month"));
  console.log(" ", new Intl.ListFormat(locale).format(["A", "B", "C"]), "/", new Intl.PluralRules(locale).select(1), new Intl.PluralRules(locale).select(5));
  console.log(" ", new Intl.DisplayNames(locale, { type: "region" }).of("TR"), "/", new Intl.DisplayNames(locale, { type: "language" }).of("fr"));
}
console.log(["z", "ä", "a", "Z", "ö", "o"].sort(new Intl.Collator("de").compare).join(""), ["z", "ä", "a", "ö", "o"].sort(new Intl.Collator("sv").compare).join(""));
console.log(["i", "ı", "ş", "s", "ç", "c", "z"].sort(new Intl.Collator("tr").compare).join(""), ["a10", "a2"].sort(new Intl.Collator("en", { numeric: true }).compare).join());
console.log("ISPARTA İzmir".toLocaleLowerCase("tr"), "istanbul".toLocaleUpperCase("tr"), "straße".toUpperCase());
console.log([...new Intl.Segmenter("en", { granularity: "grapheme" }).segment("👩‍👩‍👧é🇹🇷")].length, [...new Intl.Segmenter("en", { granularity: "word" }).segment("Hello, big world")].filter((s) => s.isWordLike).length);
console.log("e\u0301".normalize("NFC").length, "ﬁ".normalize("NFKD"), /^\p{Script=Greek}+$/u.test("αβγ"), /[\p{L}--[a-z]]/v.test("a"));
console.log(Intl.getCanonicalLocales("EN-us"), new Intl.Locale("tr-Latn-TR").language, Intl.supportedValuesOf("timeZone").length > 300);
console.log(new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", timeZoneName: "long" }).formatToParts(date).map((part) => part.type).join());
