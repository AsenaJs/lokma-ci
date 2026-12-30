const day = new Date(Date.UTC(2026, 11, 30, 15, 4, 5));
const languages = ["sv", "tr", "ja", "zh", "de", "he"];
for (const language of languages) {
  const list = new Intl.ListFormat(language, { type: "conjunction" }).format(["A", "B", "C"]);
  const region = new Intl.DisplayNames(language, { type: "region" }).of("TR");
  const tongue = new Intl.DisplayNames(language, { type: "language" }).of("pt-BR");
  const money = new Intl.DisplayNames(language, { type: "currency" }).of("SEK");
  console.log(language, list, region, tongue, money, day.toLocaleDateString(language, { dateStyle: "full", timeZone: "UTC" }), (9876.5).toLocaleString(language));
  console.log(["ö", "z", "ä", "ı", "i", "日", "本", "א"].sort(new Intl.Collator(language).compare).join(""));
}
console.log(Intl.DateTimeFormat.supportedLocalesOf([...languages, "xx"]).join(), Intl.getCanonicalLocales("SV-se").join(), new Intl.Locale("ja-JP-u-ca-japanese").calendar);
console.log(day.toLocaleDateString("ja-JP-u-ca-japanese", { dateStyle: "long", timeZone: "UTC" }), "istanbul".localeCompare("ıstanbul", "tr"));
