const names = ["Zoë", "Ängström", "Åberg", "Östen", "Andersson", "ärlig", "zebra", "Ola", "öl", "Ål", "Ulrika", "Émile", "Erik"];
console.log([...names].sort(new Intl.Collator("sv").compare).join(" "));
console.log([...names].sort((a, b) => a.localeCompare(b, "sv", { sensitivity: "base" })).join(" "));
console.log(["file10", "file2", "File1"].sort(new Intl.Collator("sv", { numeric: true, caseFirst: "upper" }).compare).join(" "));
console.log(new Intl.Collator("sv", { usage: "search", sensitivity: "base" }).compare("ä", "a"), "å".localeCompare("z", "sv"), "a".localeCompare("Á", "sv", { sensitivity: "base" }));
console.log(JSON.stringify(new Intl.Collator("sv").resolvedOptions()));
