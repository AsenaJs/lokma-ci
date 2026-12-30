const counts = [0, 1, 2, 3, 5, 6, 11, 12, 22, 25, 100, 1.5];
for (const [language, rules] of [["pl", new Intl.PluralRules("pl")], ["ar", new Intl.PluralRules("ar")], ["cy", new Intl.PluralRules("cy")], ["cy ordinal", new Intl.PluralRules("cy", { type: "ordinal" })]] as const)
  console.log(language, counts.map(count => rules.select(count)).join(" "), rules.resolvedOptions().pluralCategories.join(","));
const words = { one: "plik", few: "pliki", many: "plików", other: "pliku" } as Record<string, string>;
console.log(counts.map(count => `${count} ${words[new Intl.PluralRules("pl").select(count)]}`).join(", "));
console.log(new Intl.PluralRules("ar").selectRange(1, 3));
