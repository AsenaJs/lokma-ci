const amount = 1234567.891;
for (const [currency, sign] of [["TRY", "always"], ["EUR", "auto"], ["JPY", "exceptZero"]] as const)
  console.log(new Intl.NumberFormat("tr", { style: "currency", currency, signDisplay: sign }).format(amount));
console.log(new Intl.NumberFormat("hi").format(amount), new Intl.NumberFormat("hi", { notation: "compact", compactDisplay: "long" }).format(amount));
console.log(new Intl.NumberFormat("ar", { numberingSystem: "arab" }).format(-amount), new Intl.NumberFormat("ar", { style: "percent", minimumFractionDigits: 1 }).format(0.256));
console.log(new Intl.NumberFormat("tr", { style: "unit", unit: "kilometer-per-hour", unitDisplay: "long" }).format(88), amount.toLocaleString("tr", { maximumFractionDigits: 0 }));
console.log(12345678901234567890n.toLocaleString("hi"), new Intl.NumberFormat("tr", { currency: "USD", style: "currency", currencyDisplay: "name" }).format(2));
console.log(new Intl.NumberFormat("ar", { style: "currency", currency: "EGP" }).formatRange(3, 5));
