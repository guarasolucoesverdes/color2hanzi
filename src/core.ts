import list from "./syllables.json";
export type Cell = { gap?: string; h: string; p: string; t: number | null };
export const han = (s: string) => /\p{Script=Han}/u.test(s);
const valid = new Set([
  ...list,
  "lü",
  "lüe",
  "nü",
  "nüe",
  "m",
  "n",
  "ng",
  "hm",
  "hng",
  "yo",
  "dei",
  "shei",
  "zhei",
  "nei",
  "dia",
  "ei",
  "ê",
]);
const marks = ["", "\u0304", "\u0301", "\u030c", "\u0300"];
function decode(raw: string) {
  let t: number | null = null;
  const base = raw
    .normalize("NFD")
    .replace(/[\u0304\u0301\u030c\u0300\d]/g, (c) => {
      if (t !== null) throw Error("Check the tone marks in " + raw);
      t = marks.indexOf(c) > 0 ? marks.indexOf(c) : Number(c) || 5;
      return "";
    })
    .normalize("NFC");
  return { base, t };
}
function accent(base: string, t: number | null) {
  if (!t || t === 5) return base;
  const s = base.toLowerCase();
  let i = s.search(/[aeê]/);
  if (i < 0) i = s.indexOf("ou");
  if (i < 0) i = Math.max(...[..."iouü"].map((c) => s.lastIndexOf(c)));
  if (i < 0) i = Math.max(0, s.search(/[mn]/));
  return (base.slice(0, i + 1) + marks[t] + base.slice(i + 1)).normalize("NFC");
}
function split(word: string, neutral: boolean) {
  const parts = new Map<number, Cell>();
  const ends = new Map<number, number>();
  for (let i = word.length - 1; i >= 0; i--) {
    for (let j = Math.min(word.length, i + 8); j > i; j--) {
      if (j !== word.length && !parts.has(j)) continue;
      const raw = word.slice(i, j);
      if (/\d./.test(raw) || /^\d/.test(raw)) continue;
      let value;
      try {
        value = decode(raw);
      } catch {
        continue;
      }
      const { base, t } = value;
      if (!valid.has(base.toLowerCase())) continue;
      parts.set(i, { h: "", p: accent(base, t), t: t ?? (neutral ? 5 : null) });
      ends.set(i, j);
      break;
    }
  }
  const out: Cell[] = [];
  for (let i = 0; i < word.length; i = ends.get(i)!) {
    if (!parts.has(i))
      throw Error(
        "Check “" +
          word.slice(0, 30) +
          "”. Separate syllables with spaces and use only one tone per syllable.",
      );
    out.push(parts.get(i)!);
  }
  return out;
}
export function align(h: string, p: string, neutral = true) {
  const hs = h.split("\n"),
    ps = p
      .normalize("NFC")
      .replace(/u:|v/gi, (c) => (c[0] === c[0].toUpperCase() ? "Ü" : "ü"))
      .split("\n");
  const errors: string[] = [];
  const rows: Cell[][] = [];
  for (let i = 0; i < Math.max(hs.length, ps.length); i++) {
    const chars = (hs[i] || "").match(/……|./gu) || [];
    let syll: Cell[];
    try {
      syll = (
        ps[i]?.match(/[a-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿ0-9]+/giu) || []
      ).flatMap((w, index) =>
        split(w, neutral).map((c, j) => ({
          ...c,
          gap: j
            ? /^[aoeāáǎàōóǒòēéěè]/i.test(c.p)
              ? "'"
              : ""
            : index
              ? " "
              : "",
        })),
      );
    } catch (e) {
      errors.push("Line " + (i + 1) + ". " + (e as Error).message);
      continue;
    }
    const n = chars.filter(han).length;
    if (h.trim() && n !== syll.length) {
      errors.push(
        "Line " +
          (i + 1) +
          " · " +
          n +
          " Hanzi and " +
          syll.length +
          " syllables. " +
          (n > syll.length ? "Add " : "Remove ") +
          Math.abs(n - syll.length) +
          " syllable(s).",
      );
      continue;
    }
    let k = 0;
    rows.push(
      h.trim()
        ? chars.map((h) =>
            han(h) ? { ...syll[k++], h } : { h, p: "", t: null },
          )
        : syll,
    );
  }
  if (errors.length) throw Error(errors.join("\n"));
  if (!rows.flat().some((c) => c.p))
    throw Error("Enter Pinyin or click Auto-generate Pinyin.");
  return rows;
}
const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
const separate = /^([你我他她它您谁]|我们|他们|你们)(是|叫|有|在)$/;
const proper = new Set(
  "巴西 中国 美国 日本 英国 法国 德国 西班牙 葡萄牙 意大利 北京 上海 成都 加拿大 澳大利亚 印度 韩国 俄罗斯".split(
    " ",
  ),
);
function words(run: string) {
  return Array.from(segmenter.segment(run), (x) => x.segment).flatMap((w) => {
    if(w==="你好"||w==="您好")return [...w];
    const m = w.match(separate);
    if (m) return m.slice(1);
    if (w === "国人" && run.includes("哪国人")) return ["国", "人"];
    if (w === "哪国" || w === "哪国人") return [...w];
    if (w.endsWith("人") && proper.has(w.slice(0, -1)))
      return [w.slice(0, -1), "人"];
    return [w];
  });
}
export function punct(s: string) {
  if(s==="……")return "...";
  return (
    (
      {
        "。": ".",
        "？": "?",
        "！": "!",
        "，": ",",
        "：": ":",
        "；": ";",
      } as Record<string, string>
    )[s] ?? s
  );
}
export async function automatic(h: string) {
  if (!han(h)) throw Error("Enter Chinese characters first.");
  const { pinyin } = await import("pinyin-pro");
  function read(spoken: boolean) {
    return h
      .split("\n")
      .map((line) =>
        line.replace(/\p{Script=Han}+/gu, (run) => {
          const nums = pinyin(run, {
            toneType: "num",
            toneSandhi: spoken,
            type: "array",
          });
          const syllables = nums.map((v, i) => {
            if (!/[0-5]$/.test(v))
              throw Error("No reading found for " + v + ". Enter the Pinyin manually.");
            const { base, t } = decode(v);
            return accent(
              base,
              spoken && t === 3 && nums[i + 1]?.endsWith("3") ? 2 : t,
            );
          });
          let offset = 0;
          return words(run)
            .map((word) => {
              const start = offset;
              offset += [...word].length;
              const parts = syllables.slice(start, offset);
              if (word === "名字") parts[1] = "zi";
              let result = parts
                .map((v, i) =>
                  i && /^[aoeāáǎàōóǒòēéěè]/.test(v) ? "'" + v : v,
                )
                .join("");
              if (proper.has(word))
                result = result[0].toUpperCase() + result.slice(1);
              return result;
            })
            .join(" ");
        }),
      )
      .join("\n");
  }
  // Keep only Han runs and punctuation before conversion.
  h = h.replace(/[^\p{Script=Han}\p{P}\s]/gu, " ");
  return [read(false), read(true)].map((text) =>
    text
      .replace(/[。？！%，：；]/gu, punct)
      .replaceAll("……", "...")
      .replace(/([.!?,;:])(?=\p{L})/gu, "$1 ")
      .replace(/(^|[.!?]\s+)(\p{L})/gmu, (_, a, b) => a + b.toUpperCase()),
  );
}
