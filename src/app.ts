import examples from "./culture.json";
import { punct } from "./core";
import { align, automatic, han, type Cell } from "./core";
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const all = (s: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(s));
const btn = (id: string, fn: () => void) => ($(id).onclick = fn);
const pin = $("pin"),
  say = $("say"),
  h = $("han"),
  reading = $("reading") as unknown as HTMLSelectElement;
const outputs = all(".out");
const sample = "你好！我喜欢学习中文。\n每天一点点！";
let rows: Cell[][] = [],
  font = 1,
  timeout = 0;
function notify(text: string) {
  $("notice").textContent = text;
  clearTimeout(timeout);
  timeout = window.setTimeout(() => ($("notice").textContent = ""), 3200);
}
function message(text: string, error = false) {
  $("msg").textContent = text;
  $("msg").classList.toggle("bad", error);
}
function invalidate() {
  rows = [];
  outputs.forEach((o) => o.replaceChildren());
  all(".actions button,#anki,#save").forEach((b) =>
    b.setAttribute("disabled", ""),
  );
  message("Click Generate to update the colors.");
}
for (const a of [h, pin, say, reading, $("neutral")]) a.oninput = invalidate;
function setFields(text: string, p: string, s = "") {
  invalidate();
  h.value = text;
  pin.value = p;
  say.value = s;
  $("mode").hidden = !s.trim();
  reading.selectedIndex = 0;
}
btn("clear", () => {
  setFields("", "");
  h.focus();
});
let exampleIndex = Math.floor(Math.random() * examples.length);
let used = false;
function previewExample() {
  const text = examples[exampleIndex];
  h.placeholder = "Example\n" + text;
  pin.placeholder = "Pinyin";
  say.placeholder = "Spoken Pinyin";
  automatic(text).then(([p,s]) => {
    if (examples[exampleIndex] !== text) return;
    pin.placeholder = "Example\n" + p;
    say.placeholder = s;
  }).catch(() => {});
}
previewExample();
btn("example", async () => {
  if (used) {
    exampleIndex = (exampleIndex + 1 + Math.floor(Math.random() * (examples.length - 1))) % examples.length;
    previewExample();
  }
  used = true;
  $("example").textContent = "Another example";
  const text = examples[exampleIndex];
  setFields(text, "");
  try {
    const [p,s] = await automatic(text);
    if (h.value !== text || pin.value || say.value) return;
    setFields(text,p,s);
    generate();
  } catch {
    if (h.value === text) message("Could not generate Pinyin. Try another example.");
  }
});
btn("auto", async () => {
  const input = h.value;
  try {
    const [p, s] = await automatic(input);
    if (input !== h.value) return;
    if (
      (pin.value || say.value) &&
      !confirm("Replace the current Pinyin with both suggested readings?")
    )
      return;
    setFields(input, p, s);
    generate();
    pin.focus();
  } catch (e) {
    message((e as Error).message, true);
  }
});
function generate() {
  invalidate();
  try {
    const both = !!say.value.trim();
    const docs = [pin, ...(both ? [say] : [])].map((a, i) => {
      try {
        return align(h.value, a.value, $("neutral").checked);
      } catch (e) {
        throw Error((i ? "Spoken · " : "Pinyin · ") + (e as Error).message);
      }
    });
    rows = docs[reading.selectedIndex];
    render();
    message(
      rows.flat().filter((c) => c.p).length +
        " syllables · " +
        (reading.selectedIndex ? "Spoken tones" : "Lexical tones"),
    );
  } catch (e) {
    message((e as Error).message, true);
  }
}
btn("generate", generate);
reading.onchange = generate;
say.oninput = () => {
  invalidate();
  $("mode").hidden = !say.value.trim();
  if ($("mode").hidden) reading.selectedIndex = 0;
};
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter" && !dialog.open) generate();
});
function span(s: string, t: number | null, paint = true) {
  const el = document.createElement("span");
  el.textContent = s;
  if (paint) el.className = "t" + (t ?? 0);
  if (t) el.title = "Tone " + t;
  return el;
}
function render() {
  if (!rows.length) return;
  outputs.forEach((out, i) => {
    out.replaceChildren();
    const active = i === 0 || !!h.value.trim();
    out
      .parentElement!.querySelectorAll("button:not([data-font])")
      .forEach((b) => b.toggleAttribute("disabled", !active));
    if (!active) return;
    for (const row of rows) {
      const line = document.createElement("div");
      let pair: HTMLSpanElement | undefined;
      for (const c of row) {
        if (!c.p) {
          pair = undefined;
          line.append(document.createTextNode(i === 0 ? punct(c.h) : c.h));
          continue;
        }
        const number = $("numbers").checked ? String(c.t ?? "?") : "";
        if (i === 0) line.append(span((c.gap || "") + c.p + number, c.t));
        else if (i === 1) line.append(span(c.h + number, c.t));
        else {
          if (!pair || c.gap === " ") {
            pair = document.createElement("span");
            pair.className = "pair";
            pair.append(
              document.createElement("span"),
              document.createElement("span"),
            );
            line.append(pair);
          }
          pair.children[0].append(
            span(
              (c.gap === "'" ? "'" : "") + c.p + number,
              c.t,
              $("cp").checked,
            ),
          );
          pair.children[1].append(span(c.h, c.t, $("ch").checked));
        }
      }
      out.append(line);
    }
  });
  $("anki").disabled = !h.value.trim();
  $("save").disabled = false;
}
for (const id of ["cp", "ch", "numbers"]) $(id).onchange = render;
const defaults = ["#ef4945", "#ef9015", "#2ab873", "#238acb", "#777777"];
function prefs() {
  const colors = defaults.map((_, i) => $("color" + (i + 1)).value);
  const size = $("size").value;
  const style = document.documentElement.style;
  colors.forEach((c, i) => style.setProperty("--c" + (i + 1), c));
  style.setProperty("--size", size + "px");
  style.setProperty(
    "--font",
    ['"Microsoft YaHei",sans-serif', "SimSun,serif", 'KaiTi,"STKaiti",cursive'][
      font - 1
    ],
  );
  all("[data-font]").forEach((b, i) =>
    b.setAttribute("aria-pressed", String(font === i + 1)),
  );
  try {
    localStorage.setItem("c2h:v1", JSON.stringify({ colors, size, font }));
  } catch {}
}
function restore(saved: any = {}) {
  defaults.forEach(
    (d, i) =>
      ($("color" + (i + 1)).value = /^#[0-9a-f]{6}$/i.test(saved?.colors?.[i])
        ? saved.colors[i]
        : d),
  );
  $("size").value = saved?.size || 32;
  font = [1, 2, 3].includes(saved?.font) ? saved.font : 1;
  prefs();
}
try {
  restore(JSON.parse(localStorage.getItem("c2h:v1") || "{}"));
} catch {
  restore();
}
all("[data-font]").forEach(
  (b, i) =>
    (b.onclick = () => {
      font = i + 1;
      prefs();
    }),
);
all("input[type=color],#size").forEach((a) => (a.oninput = prefs));
btn("prefs", () => ($("settings").hidden = !$("settings").hidden));
btn("reset", () => restore());
function download(data: string, name: string) {
  const a = document.createElement("a");
  a.href = data;
  a.download = name;
  a.click();
}
function save(data: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function rich(o: HTMLElement) {
  const clone = o.cloneNode(true) as HTMLElement;
  const nodes = [o, ...o.querySelectorAll("*")];
  [clone, ...clone.querySelectorAll<HTMLElement>("*")].forEach((n, i) => {
    const css = getComputedStyle(nodes[i]);
    for (const prop of [
      "color",
      "font-size",
      "font-family",
      "display",
      "flex-direction",
      "text-align",
      "white-space",
      "padding",
    ])
      n.style.setProperty(prop, css.getPropertyValue(prop));
  });
  return clone.outerHTML;
}
all(".actions").forEach((group, i) => {
  const [copy, png, print] = group.querySelectorAll("button"),
    o = outputs[i];
  copy.onclick = async () => {
    try {
      const text = o.innerText;
      if (navigator.clipboard?.write && window.ClipboardItem)
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([rich(o)], { type: "text/html" }),
            "text/plain": new Blob([text], { type: "text/plain" }),
          }),
        ]);
      else await navigator.clipboard.writeText(text);
      notify("Copied.");
    } catch {
      notify("Allow clipboard access in your browser or select the text to copy it.");
    }
  };
  png.onclick = async () => {
    try {
      const { toPng } = await import("html-to-image");
      if (o.offsetHeight > 8000) throw Error();
      download(
        await toPng(o, {
          backgroundColor: "white",
          pixelRatio: 2,
          skipFonts: true,
        }),
        "Color2Hanzi.png",
      );
    } catch {
      notify(
        "Could not create the image. Try a shorter passage or print to PDF.",
      );
    }
  };
  print.onclick = () => {
    o.parentElement!.classList.add("print");
    window.print();
    o.parentElement!.classList.remove("print");
  };
});
btn("anki", () => {
  const data = rows
    .map((row) =>
      row
        .filter((c) => c.p)
        .map((c) => {
          const front = span(c.h, null);
          const back = span((c.gap || "") + c.p, null);
          back.style.color = getComputedStyle(document.documentElement)
            .getPropertyValue("--c" + c.t)
            .trim();
          return [front.outerHTML, back.outerHTML];
        }),
    )
    .filter((r) => r.length)
    .map((r) =>
      [r.map((x) => x[0]).join(""), r.map((x) => x[1]).join("")]
        .map((x) => '"' + x.replaceAll('"', '""') + '"')
        .join("\t"),
    );
  save("#separator:tab\n#html:true\n" + data.join("\n"), "Color2Hanzi.txt");
});
btn("save", () =>
  save(
    JSON.stringify({
      v: 1,
      h: h.value,
      p: pin.value,
      s: say.value,
      mode: reading.selectedIndex,
      neutral: $("neutral").checked,
    }),
    "Color2Hanzi.json",
  ),
);
btn("load", () => $("file").click());
$("file").onchange = async () => {
  try {
    const f = $("file").files![0];
    if (!f || f.size > 200000) throw Error();
    const d = JSON.parse(await f.text());
    if (
      d.v !== 1 ||
      [d.h, d.p, d.s].some(
        (x, i) => typeof x !== "string" || x.length > (i ? 16000 : 2000),
      )
    )
      throw Error();
    setFields(d.h, d.p, d.s);
    reading.selectedIndex = d.mode === 1 && d.s ? 1 : 0;
    $("neutral").checked = d.neutral !== false;
    generate();
  } catch {
    notify("Invalid project file.");
  } finally {
    $("file").value = "";
  }
};
const dialog = document.querySelector("dialog")!,
  quiz = $("quiz");
let items: Cell[] = [],
  answers: number[] = [],
  active = 0,
  done = false;
function setup() {
  bankMode = false;
  $("report").hidden = true;
  options();

  $("setup").hidden = false;
  $("round").hidden = true;
  $("warning").textContent = "";
  if ($("custom").checked) quiz.focus();
}
btn("practice", () => {
  quiz.value = h.value;
  $(h.value.trim() ? "custom" : "random").checked = true;
  dialog.showModal();
  setup();
  loadExercises().catch(e=>{if($("random").checked) $("warning").textContent=e.message});
});

btn("sample", () => (quiz.value = sample));
btn("new", setup);
btn("start", async () => {
  try {
    const text = quiz.value;
    const mode = Number($("spokenQuiz").checked);
    if ($("random").checked) {
      await begin();
      return;
    }
    bankMode = false;
    if (!han(text)) throw Error("Enter the Hanzi you want to practice.");
    const manual = text === h.value && (mode ? say : pin).value.trim();
    const p = manual || (await automatic(text))[mode];
    const lines = align(text, p, manual ? $("neutral").checked : true);
    $("reference").textContent = mode ? "Spoken Pinyin" : "Lexical Pinyin";
    solution = lines;
    const cells = lines.flat().filter((c) => c.p);
    if (cells.some((c) => !c.t))
      throw Error("Fill in all the tones in the generator before practicing.");
    items = cells;
    restart();
  } catch (e) {
    $("warning").textContent = (e as Error).message;
  }
});
let solution: Cell[][] = [];
function restart() {
  $("session").hidden = !bankMode;
  $("again").hidden = $("new").hidden = bankMode;
  $("next").hidden = true;
  $("finish").hidden = !bankMode || !results.length;
  answers = Array(items.length).fill(0);
  active = 0;
  done = false;
  $("setup").hidden = true;
  $("round").hidden = false;
  $("score").replaceChildren();
  draw();
}
btn("again", restart);
function draw() {
  $("cards").replaceChildren();
  $("keys").hidden = done;
  $("solution").replaceChildren();
  if (done && bankMode) showReading();
  if (done && !bankMode)
    for (const line of solution) {
      const div = document.createElement("div");
      for (const c of line)
        div.append(
          c.p
            ? span((c.gap || "") + c.p, c.t)
            : document.createTextNode(punct(c.h)),
        );
      $("solution").append(div);
    }
  const n = answers.filter(Boolean).length;
  $("progress").textContent = done
    ? "Review · Your answer / Expected tone"
    : n +
      " of " +
      items.length +
      " · Press 1 to 5 or tap a tone. Press Backspace to go back.";
  let correct = 0;
  const mistakes = new Map<string, number>();
  items.forEach((c, i) => {
    const b = document.createElement("button");
    b.append(span(c.h, c.t, done));
    const info = document.createElement("small");
    if (done) {
      const ok = answers[i] === c.t;
      if (ok) correct++;
      else {
        const key = "Tone " + c.t + " mistaken for tone " + answers[i];
        mistakes.set(key, (mistakes.get(key) || 0) + 1);
      }
      b.className = ok ? "right" : "wrong";
      b.disabled = true;
      info.textContent = answers[i] + " / " + c.t;
    } else {
      b.classList.toggle("active", active === i);
      info.textContent = String(answers[i] || "·");
      b.onclick = () => {
        active = i;
        draw();
      };
    }
    b.append(info);
    $("cards").append(b);
  });
  if (done) {
    $("score").textContent =
      correct +
      " of " +
      items.length +
      " correct · " +
      Math.round((correct / items.length) * 100) +
      "%\n" +
      [...mistakes].map(([k, v]) => k + " (" + v + ")").join("\n");
  } else $("cards").children[active]?.scrollIntoView({ block: "nearest" });
}
function answer(t: number) {
  if (done) return;
  answers[active] = t;
  active = answers.indexOf(0, active + 1);
  if (active < 0) active = answers.indexOf(0);
  done = active < 0;
  if (done && bankMode) record();

  draw();
}
all("#keys button").forEach((b, i) => (b.onclick = () => answer(i + 1)));
document.onkeydown = (e) => {
  if (!dialog.open) return;
  if (
    bankMode &&
    done &&
    !$("round").hidden &&
    e.key === "Enter" &&
    !e.repeat &&
    e.target !== $("finish") &&
    e.target !== $("close")
  ) {
    e.preventDefault();
    advance();
    return;
  }
  if (done || $("round").hidden || e.ctrlKey || e.altKey || e.repeat) return;
  if (/^[1-5]$/.test(e.key)) {
    e.preventDefault();
    answer(+e.key);
  }
  if (e.key === "Backspace") {
    e.preventDefault();
    active = Math.max(0, active - 1);
    answers[active] = 0;
    draw();
  }
};

type Mode = "lexical" | "spoken";
type Exercise = {
  id: number;
  hsk: number;
  hanzi: string;
  translation: string;
  units: string[];
  tones: Record<Mode, number[]>;
  pinyin: Record<Mode, string>;
  spokenAccepted: { tones: number[]; pinyin: string }[];
};
type Result = { id: number; hsk: number; key: number[]; given: number[] };

let bank: Exercise[] | undefined,
  bankMode = false,
  mode: Mode = "lexical",
  deck: Exercise[] = [],
  index = 0,
  results: Result[] = [];
const levels = all(".level") as HTMLInputElement[];
const selected = () => levels.filter((x) => x.checked).map((x) => +x.value);
const current = () => deck[index];
const label = () => (mode === "spoken" ? "Spoken" : "Lexical");
const historyKey = "c2h:results:1";
function options() {
  const random = $("random").checked;
  $("options").hidden = !random;
  $("personal").hidden = $("sample").hidden = random;
  const ids = selected(),
    total = bank
      ? bank.filter((x) => ids.includes(x.hsk)).length
      : ids.length * 10;
  $("every").checked = ids.length === 5;
  $("every").indeterminate = !!ids.length && ids.length < 5;
  $("count").max = String(total);
  if (+$("count").value > total && total) $("count").value = String(total);
  $("max").textContent = "All (" + total + ")";
  $("available").textContent = total
    ? total +
      " sentences available. No repeats. Only completed sentences count toward your score."
    : "Select at least one level.";
  $("start").disabled = random && !total;
  $("warning").textContent = "";
}
for (const el of [...levels, $("random"), $("custom")]) el.onchange = options;
$("every").onchange = () => {
  levels.forEach((x) => (x.checked = $("every").checked));
  options();
};
btn("max", () => ($("count").value = $("count").max));

let pending;
async function loadExercises(){
 if(bank) return;
 try {
   pending ??= fetch("./exercises-en.json",{cache:"no-store"}).then(r=>{if(!r.ok) throw Error();return r.json()});
   const data=await pending;
   if(!Array.isArray(data.exercises)||!data.exercises.length) throw Error();
   bank=data.exercises;
   options();
 }catch{
   pending=null;
   throw Error("Could not load exercises-en.json. Check the file and reload the page.");
 }
}
async function begin() {
  $("start").disabled = true;
  try {
    await loadExercises();
    const ids = selected();
    const pool = bank.filter((q) => ids.includes(q.hsk));
    const count = +$("count").value;
    if (!Number.isInteger(count) || count < 1 || count > pool.length)
      throw Error("Choose between 1 and " + pool.length + " sentences.");
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    deck = pool.slice(0, count);
    mode = $("spokenQuiz").checked ? "spoken" : "lexical";
    results = [];
    index = 0;
    bankMode = true;
    loadQuestion();
  } finally {
    $("start").disabled = false;
  }
}
function loadQuestion() {
  const q = current();
  $("reference").textContent = label() + " Pinyin";
  $("counter").textContent =
    "Sentence " + (index + 1) + " of " + deck.length + " · HSK " + q.hsk;
  $("sentence").textContent = q.hanzi;
  $("translation").textContent =
    $("tr").value === "before" ? q.translation : "";
  items = q.units.map((h, i) => ({ h, p: "", t: q.tones[mode][i] }));
  restart();
  updateProgress();
  dialog.scrollTop = 0;
  $("keys").querySelector("button")?.focus({ preventScroll: true });
}
function summary() {
  const all = results.flatMap((r) =>
    r.key.map((t, i) => ({ t, g: r.given[i], level: r.hsk })),
  );
  const hits = all.filter((x) => x.t === x.g).length;
  const perfect = results.filter((r) =>
    r.key.every((t, i) => t === r.given[i]),
  ).length;
  return {
    all,
    hits,
    perfect,
    score: all.length
      ? ((10 * hits) / all.length).toFixed(2)
      : "",
  };
}
function updateProgress() {
  const b = $("bar") as unknown as HTMLProgressElement;
  b.max = deck.length;
  b.value = results.length;
  const { hits, all } = summary();
  $("running").textContent = all.length
    ? hits + " of " + all.length + " tones correct"
    : "";
}
function record() {
  const q = current();
  let key = q.tones[mode];
  if (mode === "spoken") {
    const errors = (a: number[]) => a.filter((t, i) => answers[i] !== t).length;
    for (const alt of q.spokenAccepted || [])
      if (errors(alt.tones) < errors(key)) key = alt.tones;
  }
  items.forEach((c, i) => (c.t = key[i]));
  results.push({ id: q.id, hsk: q.hsk, key, given: answers.slice() });
  updateProgress();
  $("translation").textContent = $("tr").value === "off" ? "" : q.translation;
  $("finish").hidden = index === deck.length - 1;
  $("next").hidden = false;
  $("next").textContent =
    index === deck.length - 1 ? "View final score" : "Next sentence";
}
function showReading() {
  const q = current();
  const variant =
    mode === "spoken"
      ? q.spokenAccepted?.find((a) => a.tones === results[index].key)
      : undefined;
  $("solution").textContent = variant?.pinyin ?? q.pinyin[mode];
}
function advance() {
  if (!done || !bankMode) return;
  if (index + 1 === deck.length) finish();
  else {
    index++;
    loadQuestion();
  }
}
btn("next", advance);
btn("finish", finish);
btn("another", setup);
function historyList() {
  try {
    const a = JSON.parse(localStorage.getItem(historyKey) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
function report(title: string, history = false) {
  $("round").hidden = $("setup").hidden = true;
  $("report").hidden = false;
  $("wipe").hidden = !history;
  $("grade").textContent = title;
  $("details").replaceChildren();
  dialog.scrollTop = 0;
}
function table(headers: string[], data: (string | number)[][]) {
  const t = document.createElement("table");
  [headers, ...data].forEach((row, i) => {
    const tr = t.insertRow();
    row.forEach((v) => {
      const td = document.createElement(i ? "td" : "th");
      td.textContent = String(v);
      tr.append(td);
    });
  });
  $("details").append(t);
}
function finish() {
  if (!bankMode || !results.length) return;
  bankMode = false;
  const { all, hits, perfect, score } = summary();
  report("Score " + score + " / 10");
  $("details").textContent =
    label() +
    " · " +
    results.length +
    " of " +
    deck.length +
    " sentences completed · " +
    perfect +
    " without mistakes\n" +
    hits +
    " of " +
    all.length +
    " tones correct (" +
    ((100 * hits) / all.length).toFixed(1) +
    "%)";
  for (const field of ["t", "level"] as const) {
    const data = [1, 2, 3, 4, 5].flatMap((n) => {
      const group = all.filter((x) => x[field] === n);
      const right = group.filter((x) => x.g === x.t).length;
      return group.length
        ? [
            [
              field === "level" ? "HSK " + n : n === 5 ? "5 · Neutral" : n,
              right,
              group.length - right,
              Math.round((right * 100) / group.length) + "%",
            ],
          ]
        : [];
    });
    table([field === "t" ? "Tone" : "Level", "Correct", "Incorrect", "Accuracy"], data);
  }
  const missed = new Map<string, number>();
  for (const x of all)
    if (x.g !== x.t) {
      const k = "Tone " + x.t + " mistaken for tone " + x.g;
      missed.set(k, (missed.get(k) || 0) + 1);
    }
  if (missed.size)
    table(
      ["Tone mix-ups", "Count"],
      [...missed].sort((a, b) => b[1] - a[1]),
    );
  const entry = {
    date: new Date().toLocaleDateString("en-US"),
    mode: label(),
    score,
    count: results.length,
    hits,
    total: all.length,
    results,
  };
  try {
    localStorage.setItem(
      historyKey,
      JSON.stringify([entry, ...historyList()].slice(0, 100)),
    );
  } catch {
    $("details").append("History is unavailable in this browser.");
  }
}
function historyView() {
  const list = historyList();
  report("Practice history", true);
  if (!list.length) {
    $("details").textContent = "No sessions completed in this browser yet.";
    $("wipe").hidden = true;
    return;
  }
  table(
    ["Date", "Reading", "Sentences", "Score"],
    list.map((r) => [r.date, r.mode === "Falado" ? "Spoken" : r.mode,  r.count, r.score]),
  );
}
btn("history", historyView);
btn("wipe", () => {
  if (confirm("Clear all practice history in this browser?")) {
    try {
      localStorage.removeItem(historyKey);
      historyView();
    } catch {
      $("details").textContent = "Browser storage is unavailable.";
    }
  }
});
function closeSession() {
  if (bankMode && results.length) {
    finish();
    return;
  }
  dialog.close();
}
btn("close", closeSession);
dialog.oncancel = (e) => {
  e.preventDefault();
  closeSession();
};

btn("copyLink", async () => {
  const link = document.querySelector<HTMLAnchorElement>(".share a")!;
  const status = $("shareStatus");
  try {
    await navigator.clipboard.writeText(link.href);
    status.textContent = "Link copied!";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(link);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    status.textContent = "Copy the selected address or use your browser’s Copy link option.";
  }
});
