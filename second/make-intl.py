import json, random, sys
seed, count, target = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
c = random.Random(seed)
langs = ["en", "en-US", "en-GB", "de", "tr", "ja", "ar-EG", "zh-Hant-TW", "sr-Latn", "nb", "pt-PT", "hi", "th", "he", "fa", "ko", "en-u-nu-arab", "en-u-ca-buddhist", "de-u-co-phonebk", "es-MX", "uk", "bn", "xx", "en-IN"]
dates = [{"dateStyle": "full"}, {"timeStyle": "full"}, {"month": "long", "weekday": "short"}, {"timeZoneName": "long"}, {"timeZoneName": "shortGeneric"}, {"timeZoneName": "longGeneric"}, {"calendar": "hebrew", "dateStyle": "long"}, {"numberingSystem": "thai"}, {"era": "short", "year": "numeric"}, {"dayPeriod": "short", "hour": "numeric"}, {"hourCycle": "h11", "timeStyle": "short"}, {}]
numbers = [{"style": "currency", "currency": "EUR"}, {"style": "currency", "currency": "TRY", "currencyDisplay": "name"}, {"style": "unit", "unit": "liter", "unitDisplay": "long"}, {"notation": "compact"}, {"notation": "compact", "compactDisplay": "long"}, {"roundingIncrement": 25, "maximumFractionDigits": 2, "minimumFractionDigits": 2}, {"numberingSystem": "deva"}, {"style": "percent", "signDisplay": "always"}, {"currencyDisplay": "narrowSymbol", "style": "currency", "currency": "CAD"}, {}]


def text(value, how, env, files):
    if how == "literal":
        return json.dumps(value)
    if how == "joined":
        at = max(1, len(value) // 2)
        return f"[{json.dumps(value[:at])}, {json.dumps(value[at:])}].join('')"
    if how == "turned":
        return f"{json.dumps(value[::-1])}.split('').reverse().join('')"
    name = f"V{len(env)}"
    env[name] = value
    return f"(process.env.{name} as string)"


def options(o, how, env, files):
    if how == "file":
        files["o.json"] = json.dumps(o)
        return "JSON.parse(require('fs').readFileSync('o.json', 'utf8'))"
    parts = []
    for k, v in o.items():
        key = json.dumps(k) if how in ("literal", "values") else f"[{text(k, how, env, files)}]"
        val = str(v) if not isinstance(v, str) else text(v, "joined" if how == "values" else how, env, files)
        parts.append(f"{key}: {val}")
    return "{ " + ", ".join(parts) + " }"


out = []
ways = ["literal", "literal", "joined", "turned", "env"]
for i in range(count):
    env, files, lines = {}, {}, []
    for j in range(c.choice([1, 1, 2, 3])):
        l = text(c.choice(langs), c.choice(ways), env, files)
        kind = c.choice(["dl", "dt", "nl", "nf", "sort", "coll", "rtf", "list", "plural", "names", "locale", "seg", "date-default", "temporal", "case", "dur"])
        how = c.choice(["literal", "values", "joined", "turned", "file"])
        d = {**c.choice(dates)}
        zone = c.choice(["UTC", "Europe/Paris", "America/New_York"])
        n = c.choice(numbers)
        call = c.choice(["literal", "joined"])
        f = lambda name: f".{name}" if call == "literal" else f"[{text(name, 'joined', env, files)} as never]"
        line = {
            "dl": lambda: f"new Date(1e12){f('toLocaleString')}({l}, {{ ...{options(d, how, env, files)}, timeZone: {json.dumps(zone)} }})",
            "dt": lambda: f"new Intl{f('DateTimeFormat')}({l}, {{ ...{options(d, how, env, files)}, timeZone: {json.dumps(zone)} }}).format(1e12)",
            "nl": lambda: f"(-1234567.891){f('toLocaleString')}({l}, {options(n, how, env, files)})",
            "nf": lambda: f"new Intl{f('NumberFormat')}({l}, {options(n, how, env, files)}).format(98765.4321)",
            "sort": lambda: f"['z', 'ä', 'a', 'Z', 'ı', 'i', 'ch', 'c', '10', '2'].sort((a, b) => a{f('localeCompare')}(b, {l}, {options(c.choice([{}, {'numeric': True}, {'sensitivity': 'base'}]) if how != 'file' else {}, 'literal', env, files).replace('True', 'true')})).join()",
            "coll": lambda: f"['ö', 'o', 'p', 'å', 'z', 'ñ', 'n'].sort(new Intl{f('Collator')}({l}).compare).join()",
            "rtf": lambda: f"new Intl{f('RelativeTimeFormat')}({l}, {options(c.choice([{}, {'numeric': 'auto'}, {'style': 'short'}]), how, env, files)}).format(-1, 'day')",
            "list": lambda: f"new Intl{f('ListFormat')}({l}, {options({'type': c.choice(['conjunction', 'disjunction', 'unit'])}, how, env, files)}).format(['x', 'y', 'z'])",
            "plural": lambda: f"[0, 1, 2, 3, 5, 11, 21].map(x => new Intl{f('PluralRules')}({l}, {options({'type': c.choice(['ordinal', 'cardinal'])}, 'literal', env, files)}).select(x)).join()",
            "names": lambda: f"new Intl{f('DisplayNames')}({l}, {options({'type': 'region'}, how, env, files)}).of('FR')",
            "locale": lambda: f"JSON.stringify([new Intl{f('Locale')}({l}).maximize().toString(), (new Intl.Locale({l}) as any).getWeekInfo?.(), (new Intl.Locale({l}) as any).getCalendars?.(), (new Intl.Locale({l}) as any).getHourCycles?.(), (new Intl.Locale({l}) as any).getTextInfo?.()])",
            "seg": lambda: f"[...new Intl{f('Segmenter')}({l}, {options({'granularity': 'word'}, how, env, files)}).segment('ab ตัวอย่าง 日本語です.')].map(x => x.segment).join('|')",
            "date-default": lambda: "[new Date(0).toLocaleString(), (1234.5).toLocaleString(), new Date(0).toLocaleDateString(undefined, { month: 'long' }), Intl.DateTimeFormat().resolvedOptions().locale].join()",
            "temporal": lambda: f"typeof Temporal === 'undefined' ? 'none' : Temporal.PlainDate.from({text('2020-01-01[u-ca=' + c.choice(['hebrew', 'japanese', 'iso8601', 'gregory']) + ']', c.choice(ways), env, files)}){f('toString')}()",
            "case": lambda: f"'iIıİßÌ'{f('toLocaleUpperCase')}({l}) + 'IİÌΑΣ'.toLocaleLowerCase({l})",
            "dur": lambda: f"new (Intl as any){f('DurationFormat')}({l}, {options({'style': c.choice(['long', 'narrow', 'digital'])}, how, env, files)}).format({{ hours: 3, minutes: 5 }})",
        }[kind]()
        lines.append(f"try {{ console.log({json.dumps(kind)}, {line}); }} catch (e) {{ console.log((e as Error).name, (e as Error).message); }}")
    if c.random() < 0.3:
        env["LANG"] = env["LC_ALL"] = c.choice(["de_DE.UTF-8", "tr_TR.UTF-8", "ja_JP.UTF-8", "en_GB.UTF-8", "C", "ar_EG.UTF-8"])
    head = f"#### intl-{seed}-{i}" + "".join(f" ; env={k}={v}" for k, v in env.items()) + "".join(f" ; file={k}={v}" for k, v in files.items())
    out.append(head + "\n" + "\n".join(lines) + "\n")
open(target, "w").write("".join(out))
