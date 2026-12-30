const split = (language: string, granularity: "word" | "sentence" | "grapheme", text: string) =>
  console.log(language, granularity, JSON.stringify([...new Intl.Segmenter(language, { granularity }).segment(text)].map(part => part.segment)));
split("th", "word", "สวัสดีชาวโลกวันนี้อากาศดี");
split("ja", "word", "吾輩は猫である。名前はまだ無い。");
split("zh", "word", "我们今天去北京看长城");
split("km", "word", "សួស្តីពិភពលោក");
split("ja", "sentence", "吾輩は猫である。名前はまだ無い。どこで生れたか");
split("de", "sentence", "Er kam um 3.15 Uhr. Dann ging er. Wirklich?");
split("en", "grapheme", "👨‍👩‍👧é🇹🇷ก็x");
console.log([...new Intl.Segmenter("ja", { granularity: "word" }).segment("東京タワー!")].map(part => part.isWordLike).join(" "));
