// Authored, step-by-step lessons for the Learn tab. Each lesson = code lines +
// a recorded sequence of frames (active line + visual state + explanation), so
// the animation is always correct and smooth. A topic can have several examples.

export interface Frame {
  line: number;                 // 0-based active code line
  note: string;                 // plain-English explanation
  vars?: [string, string | number][];
  arr?: (number | string)[];    // values shown as bars/cells ("·" = empty slot)
  cmp?: number[];               // indices highlighted (orange)
  done?: number[];              // indices finalised (green)
  best?: number;                // single spotlighted index (green ring)
  ptr?: [string, number][];     // pointer labels above indices, e.g. [["i",2],["mid",4]]
  out?: string[];               // accumulated console output lines
  cols?: number;                // for kind "grid": how many columns to lay arr out in
  strike?: number[];            // indices permanently crossed out (greyed + line-through)
  src?: number[];               // cells the current cell is computed FROM (DP dependencies, shown blue)
  tree?: TreeNode[];            // for kind "tree": the recursion tree at this step
  gnodes?: GraphNode[];         // for kind "graph": vertices
  gedges?: GraphEdge[];         // for kind "graph": edges (a,b index into gnodes)
}
export interface TreeNode {
  label: string; depth: number; x: number; parent: number; // x in 0..1, parent = index or -1
  state: "idle" | "active" | "done";
  val?: number | string;
}
export interface GraphNode { label: string; x: number; y: number; state: "idle" | "active" | "done"; sub?: string | number; }
export interface GraphEdge { a: number; b: number; w?: number; state: "idle" | "active" | "done"; directed?: boolean; }
// Some lessons let the student feed their own numbers and watch it run.
export interface InputSpec {
  label: string;                // prompt for the field
  def?: number[];               // default array (numbers mode)
  max?: number;                 // soft cap on how many numbers (layout)
  target?: number;              // if set, a second "target" field appears (search lessons)
  targetLabel?: string;
  text?: string;                // if set => TEXT input mode; this is the default string
  maxLen?: number;              // char cap for text mode
}
export interface Lesson {
  title: string; lang: string;
  kind: "bars" | "cells" | "grid" | "tree" | "graph" | "stack";
  code: string[];
  use?: string;                               // "Used for:" — where this shows up in real problems
  input?: InputSpec;                          // present => player shows an input box
  build: (a?: number[], t?: number, s?: string) => Frame[];
}

// Topics per level — a student only ever sees their own level's list.
export const LEVEL_TOPICS: Record<string, string[]> = {
  "Level 0": ["IO / Data Types", "Conditions & Operators", "Loops", "Arrays", "Functions", "STL pt 1", "STL pt 2", "Complexities"],
  "Level 1": ["Recursion", "Complete Search", "Sorting & Searching", "Prefix / Freq Arrays", "Greedy", "Amortized Analysis", "Bit Operations", "Number Theory"],
  "Level 2": ["Dynamic Programming", "Number Theory", "Graph Algorithms", "Data Structures"],
};

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);

/* ─────────────────────────── IO / Data Types ─────────────────────────── */
function ioSum(a: number[] = [7, 5]): Frame[] {
  const x = a[0] ?? 7, y = a[1] ?? x;
  return [
    { line: 0, note: "Declare two integer variables to hold the input.", vars: [["a", "?"], ["b", "?"]], out: [] },
    { line: 1, note: `Read two numbers from input: a = ${x}, b = ${y}.`, vars: [["a", x], ["b", y]], out: [] },
    { line: 2, note: "Compute and print their sum. cout sends it to output.", vars: [["a", x], ["b", y]], out: [String(x + y)] },
  ];
}
function ioTypes(): Frame[] {
  return [
    { line: 0, note: "An int holds whole numbers (±2.1 billion).", vars: [["age", 19]], out: [] },
    { line: 1, note: "A long long holds MUCH bigger whole numbers (±9 quintillion).", vars: [["age", 19], ["big", 5000000000]], out: [] },
    { line: 2, note: "A double holds decimals.", vars: [["gpa", 3.7]], out: [] },
    { line: 3, note: "A char holds one character; a bool holds true/false.", vars: [["grade", "'A'"], ["passed", "true"]], out: [] },
    { line: 4, note: "Print them all — each type prints in its own way.", vars: [["age", 19], ["gpa", 3.7], ["grade", "'A'"]], out: ["19 3.7 A"] },
  ];
}
// variable declaration, assignment and reassignment
function variablesAssign(): Frame[] {
  return [
    { line: 0, note: "Declare a and give it 5. A variable is a labelled box in memory.", vars: [["a", 5], ["b", "?"]], out: [] },
    { line: 1, note: "Declare b and give it 10.", vars: [["a", 5], ["b", 10]], out: [] },
    { line: 2, note: "Reassign: a = b copies b's value into a. Now a is 10 too.", vars: [["a", 10], ["b", 10]], out: [] },
    { line: 3, note: "Print a — it changed from 5 to 10.", vars: [["a", 10], ["b", 10]], out: ["10"] },
  ];
}

/* ─────────────────────────── Loops ─────────────────────────── */
function arraySum(a: number[] = [4, 2, 7, 1, 5]): Frame[] {
  const n = a.length, f: Frame[] = []; let sum = 0;
  f.push({ arr: a, done: [], line: 0, note: "Start with a running total of 0.", vars: [["sum", 0]] });
  for (let i = 0; i < n; i++) {
    f.push({ arr: a, cmp: [i], done: range(0, i), ptr: [["i", i]], line: 1, note: `Loop reaches index ${i} → look at a[${i}] = ${a[i]}.`, vars: [["i", i], ["sum", sum]] });
    sum += a[i];
    f.push({ arr: a, cmp: [i], done: range(0, i + 1), ptr: [["i", i]], line: 2, note: `Add it in: sum = ${sum}.`, vars: [["i", i], ["sum", sum]] });
  }
  f.push({ arr: a, done: range(0, n), line: 3, note: `Loop ends — total of every element is ${sum}.`, vars: [["sum", sum]] });
  return f;
}
function countdown(a: number[] = [5]): Frame[] {
  const start = Math.max(1, Math.min(12, a[0] ?? 5));
  const f: Frame[] = []; const out: string[] = [];
  f.push({ line: 0, note: `Start i at ${start} and loop while i >= 1, decreasing each time.`, vars: [["i", start]], out: [] });
  for (let i = start; i >= 1; i--) { out.push(String(i)); f.push({ line: 1, note: `Print i = ${i}, then i-- makes it ${i - 1}.`, vars: [["i", i]], out: [...out] }); }
  f.push({ line: 2, note: "i hit 0, the condition fails, the loop stops.", vars: [["i", 0]], out: [...out, "Go!"] });
  return f;
}
// do-while: the body always runs at least once
function doWhile(a: number[] = [5]): Frame[] {
  const start = a[0] ?? 5;
  const f: Frame[] = []; const out: string[] = []; let i = start;
  f.push({ line: 0, note: `i starts at ${i}. A do-while runs the body FIRST, then checks.`, vars: [["i", i]], out: [] });
  out.push(String(i));
  f.push({ line: 1, note: `Do the body once no matter what → print ${i}.`, vars: [["i", i]], out: [...out] });
  i++;
  f.push({ line: 3, note: `Now check: i < 3?  ${i} < 3 is ${i < 3 ? "true" : "false"}.`, vars: [["i", i]], out: [...out] });
  while (i < 3) { out.push(String(i)); f.push({ line: 1, note: `Condition held → print ${i}.`, vars: [["i", i]], out: [...out] }); i++; f.push({ line: 3, note: `Check again: i < 3?  ${i < 3 ? "true" : "false"}.`, vars: [["i", i]], out: [...out] }); }
  f.push({ line: 4, note: `Loop ends. Note it printed even though ${start} < 3 was false — that's the do-while difference.`, vars: [["i", i]], out: [...out] });
  return f;
}

/* ─────────────────────────── Arrays ─────────────────────────── */
function arrayInput(a: number[] = [4, 7, 2, 9]): Frame[] {
  const input = a, n = input.length, f: Frame[] = [];
  const cells: (number | string)[] = Array(n).fill("·");
  f.push({ arr: [...cells], line: 0, note: "Declare an array of n empty slots.", vars: [["n", n]] });
  for (let i = 0; i < n; i++) {
    f.push({ arr: [...cells], cmp: [i], ptr: [["i", i]], line: 2, note: `Read ${input[i]} from input into slot i = ${i}.`, vars: [["i", i]] });
    cells[i] = input[i];
    f.push({ arr: [...cells], done: range(0, i + 1), ptr: [["i", i]], line: 1, note: `a[${i}] now holds ${input[i]}.`, vars: [["i", i]] });
  }
  f.push({ arr: [...cells], done: range(0, n), line: 3, note: "Every slot is filled from the input.", vars: [["n", n]] });
  return f;
}
function arrayOutput(a: number[] = [4, 7, 2, 9]): Frame[] {
  const n = a.length, f: Frame[] = []; const out: string[] = [];
  f.push({ arr: a, line: 0, note: "We have a filled array — let's print every element.", vars: [["n", n]], out: [] });
  for (let i = 0; i < n; i++) { out.push(String(a[i])); f.push({ arr: a, cmp: [i], ptr: [["i", i]], line: 1, note: `Print a[${i}] = ${a[i]} to output.`, vars: [["i", i]], out: [out.join(" ")] }); }
  f.push({ arr: a, done: range(0, n), line: 2, note: "Loop done — the whole array is printed.", out: [a.join(" ")] });
  return f;
}
function findMax(a: number[] = [3, 8, 2, 9, 5]): Frame[] {
  const n = a.length, f: Frame[] = []; let best = a[0], bi = 0;
  f.push({ arr: a, best: 0, line: 0, note: `Assume the first is biggest: best = ${a[0]}.`, vars: [["best", best]] });
  for (let i = 1; i < n; i++) {
    f.push({ arr: a, cmp: [i], best: bi, ptr: [["i", i]], line: 2, note: `Is a[${i}] = ${a[i]} > best = ${best}?`, vars: [["i", i], ["best", best]] });
    if (a[i] > best) { best = a[i]; bi = i; f.push({ arr: a, cmp: [i], best: bi, ptr: [["i", i]], line: 3, note: `Yes → best = ${best}.`, vars: [["i", i], ["best", best]] }); }
    else f.push({ arr: a, cmp: [i], best: bi, ptr: [["i", i]], line: 2, note: `No → keep best = ${best}.`, vars: [["i", i], ["best", best]] });
  }
  f.push({ arr: a, best: bi, line: 4, note: `The maximum is ${best}.`, vars: [["best", best]] });
  return f;
}

/* ─────────────────────────── Functions ─────────────────────────── */
function functionReturn(a: number[] = [5]): Frame[] {
  const n = a[0] ?? 5, sq = n * n;
  return [
    { line: 3, note: `main() calls square(${n}) — jump into the function.`, vars: [["x", n]], out: [] },
    { line: 0, note: `Inside square: parameter n = ${n}.`, vars: [["n", n]], out: [] },
    { line: 1, note: `Compute n*n = ${sq} and return it back to the caller.`, vars: [["n", n]], out: [] },
    { line: 3, note: `Back in main: the returned ${sq} lands in the result.`, vars: [["x", n], ["result", sq]], out: [] },
    { line: 4, note: "Print the result.", vars: [["result", sq]], out: [String(sq)] },
  ];
}

/* ─────────────────────────── STL ─────────────────────────── */
function vectorPush(a: number[] = [5, 8, 3]): Frame[] {
  const f: Frame[] = []; const v: number[] = [];
  f.push({ arr: [], line: 0, note: "A vector starts empty and grows on demand.", vars: [["size", 0]] });
  for (const x of a) { v.push(x); f.push({ arr: [...v], done: range(0, v.length), best: v.length - 1, line: 1, note: `push_back(${x}) → appended at the end.`, vars: [["size", v.length]] }); }
  const last = v.pop()!;
  f.push({ arr: [...v], done: range(0, v.length), line: 2, note: `pop_back() removes the last element (${last}).`, vars: [["size", v.length]] });
  f.push({ arr: [...v], best: v.length - 1, line: 3, note: `back() = ${v[v.length - 1]}, the last element (front() would give ${v[0]}).`, vars: [["size", v.length]] });
  f.push({ arr: [...v], done: range(0, v.length), line: 4, note: `size() = ${v.length}. empty() would be false. No fixed capacity — it resizes itself.`, vars: [["size", v.length]] });
  return f;
}
function stlSort(): Frame[] {
  const a = [5, 2, 8, 1], f: Frame[] = [];
  f.push({ arr: [...a], line: 0, note: "sort() orders a range for you — no hand-written loop.", });
  const s = [...a].sort((x, y) => x - y);
  f.push({ arr: [...a], cmp: range(0, a.length), line: 1, note: "It reorders every element ascending in O(n log n)…" });
  f.push({ arr: s, done: range(0, s.length), line: 1, note: "…done. That's the power of the STL." });
  return f;
}
function stlSet(a: number[] = [4, 2, 4, 7]): Frame[] {
  const f: Frame[] = []; let seen: number[] = [];
  f.push({ arr: [], line: 0, note: "A set stores unique values, always sorted.", vars: [["size", 0]] });
  for (const x of a) {
    const dup = seen.includes(x);
    if (!dup) seen.push(x); seen.sort((p, q) => p - q);
    f.push({ arr: [...seen], done: range(0, seen.length), best: dup ? -1 : seen.indexOf(x), line: 1, note: dup ? `insert(${x}) — already in the set, ignored (no duplicates).` : `insert(${x}) — added and kept sorted.`, vars: [["size", seen.length]] });
  }
  const target = seen[0] ?? 0;
  f.push({ arr: [...seen], cmp: [seen.indexOf(target)], line: 3, note: `count(${target}) = 1 → it's in the set. (find() returns an iterator to it.)`, vars: [["size", seen.length]] });
  seen = seen.filter((v) => v !== target);
  f.push({ arr: [...seen], done: range(0, seen.length), line: 2, note: `erase(${target}) removes it. All set operations are O(log n).`, vars: [["size", seen.length]] });
  f.push({ arr: [...seen], done: range(0, seen.length), line: 4, note: `size() = ${seen.length}. Great for de-duping and fast membership tests.`, vars: [["size", seen.length]] });
  return f;
}

/* ─────────────────────────── Complexities ─────────────────────────── */
function bubbleSort(input: number[] = [5, 2, 8, 1, 9, 3, 7]): Frame[] {
  const a = [...input], n = a.length, f: Frame[] = [];
  const sortedFrom = (d: number) => range(0, d).map((k) => n - 1 - k);
  f.push({ arr: [...a], done: [], line: 0, note: "Unsorted array. Compare neighbours and push the bigger one right." });
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1 - i; j++) {
      f.push({ arr: [...a], cmp: [j, j + 1], done: sortedFrom(i), line: 3, note: `Compare a[${j}] = ${a[j]} and a[${j + 1}] = ${a[j + 1]}.`, vars: [["i", i], ["j", j]] });
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; f.push({ arr: [...a], cmp: [j, j + 1], done: sortedFrom(i), line: 4, note: `Out of order → swap.`, vars: [["i", i], ["j", j]] }); }
      else f.push({ arr: [...a], cmp: [j, j + 1], done: sortedFrom(i), line: 3, note: `In order — no swap.`, vars: [["i", i], ["j", j]] });
    }
    f.push({ arr: [...a], done: sortedFrom(i + 1), line: 1, note: `Pass ${i + 1} done — the largest bubbled to its place.`, vars: [["i", i]] });
  }
  f.push({ arr: [...a], done: range(0, n), line: 0, note: "Sorted! n passes × ~n comparisons ⇒ O(n²)." });
  return f;
}

/* ─────────────────────────── Operators (extra) ─────────────────────────── */
function arithmeticOps(inp: number[] = [7, 3]): Frame[] {
  const a = inp[0] ?? 7, b = (inp[1] ?? 3) || 1;
  return [
    { line: 0, note: "Two integers to play with.", vars: [["a", a], ["b", b]], out: [] },
    { line: 1, note: `a + b = ${a + b} — plain addition.`, vars: [["a", a], ["b", b]], out: [String(a + b)] },
    { line: 2, note: `a / b = ${Math.trunc(a / b)} — integer division throws away the fraction.`, vars: [["a", a], ["b", b]], out: [String(a + b), String(Math.trunc(a / b))] },
    { line: 3, note: `a % b = ${a % b} — the remainder of ${a} ÷ ${b}. Great for even/odd & wrap-around.`, vars: [["a", a], ["b", b]], out: [String(a + b), String(Math.trunc(a / b)), String(a % b)] },
  ];
}
function signOfNumber(inp: number[] = [-4]): Frame[] {
  const n = inp[0] ?? -4;
  if (n > 0) return [
    { line: 0, note: `Check: is n > 0?  ${n} > 0 is true.`, vars: [["n", n]], out: [] },
    { line: 1, note: "First branch runs — the rest of the chain is skipped.", vars: [["n", n]], out: ["Positive"] },
  ];
  if (n < 0) return [
    { line: 0, note: `Check: is n > 0?  ${n} > 0 is false.`, vars: [["n", n]], out: [] },
    { line: 2, note: `else-if: is n < 0?  ${n} < 0 is true.`, vars: [["n", n]], out: [] },
    { line: 3, note: "This branch runs — the rest is skipped.", vars: [["n", n]], out: ["Negative"] },
  ];
  return [
    { line: 0, note: "Check: is n > 0?  0 > 0 is false.", vars: [["n", n]], out: [] },
    { line: 2, note: "else-if: is n < 0?  0 < 0 is false.", vars: [["n", n]], out: [] },
    { line: 5, note: "Both failed → the else runs.", vars: [["n", n]], out: ["Zero"] },
  ];
}
function logicalAnd(inp: number[] = [150]): Frame[] {
  const n = inp[0] ?? 150; const inRange = n >= 1 && n <= 100;
  return [
    { line: 1, note: `Left side: n >= 1 → ${n} >= 1 is ${n >= 1}.`, vars: [["n", n]], out: [] },
    { line: 1, note: `Right side: n <= 100 → ${n} <= 100 is ${n <= 100}. ${n >= 1} && ${n <= 100} = ${inRange}.`, vars: [["n", n]], out: [] },
    { line: inRange ? 2 : 3, note: inRange ? "Both true → the if body runs." : "The && failed, so we fall to else.", vars: [["n", n]], out: [inRange ? "In range" : "Outside"] },
  ];
}

/* ─────────────────────────── void function ─────────────────────────── */
function voidGreet(_a?: number[], _t?: number, s?: string): Frame[] {
  const n1 = (s || "Sara").trim() || "Sara", n2 = "Omar";
  return [
    { line: 3, note: `main calls greet("${n1}") → jump into the function.`, vars: [["name", "—"]], out: [] },
    { line: 0, note: `Inside greet: the parameter name = "${n1}".`, vars: [["name", `"${n1}"`]], out: [] },
    { line: 1, note: "Print the greeting. A void function returns nothing — it just does work.", vars: [["name", `"${n1}"`]], out: [`Hi ${n1}`] },
    { line: 3, note: "Back in main — call the same function again with a new value.", vars: [["name", `"${n2}"`]], out: [`Hi ${n1}`] },
    { line: 1, note: `name = "${n2}" this time → write it once, reuse it forever.`, vars: [["name", `"${n2}"`]], out: [`Hi ${n1}`, `Hi ${n2}`] },
  ];
}

/* ─────────────────────────── Complexity: linear search ─────────────────────────── */
function linearSearch(a: number[] = [8, 3, 5, 9, 2], x = 9): Frame[] {
  const f: Frame[] = []; let found = false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === x) { f.push({ arr: a, best: i, done: range(0, i), line: 2, note: `Match at index ${i} after ${i + 1} checks. Each element = one step ⇒ O(n).`, vars: [["i", i], ["steps", i + 1]] }); found = true; break; }
    f.push({ arr: a, cmp: [i], done: range(0, i), ptr: [["i", i]], line: 1, note: `Step ${i + 1}: is a[${i}] = ${a[i]} == ${x}?  No → keep scanning.`, vars: [["i", i], ["steps", i + 1]] });
  }
  if (!found) f.push({ arr: a, done: range(0, a.length), line: 3, note: `${x} isn't here — worst case, we checked all ${a.length}. Still O(n).`, vars: [["steps", a.length]] });
  return f;
}

/* ─────────────────────────── STL: stack & queue ─────────────────────────── */
function stackLIFO(a: number[] = [5, 8, 3]): Frame[] {
  const f: Frame[] = []; const s: number[] = [];
  f.push({ arr: [], line: 0, note: "An empty stack. Rule: Last In, First Out.", vars: [["size", 0]] });
  for (const x of a) { s.push(x); f.push({ arr: [...s], best: s.length - 1, ptr: [["top", s.length - 1]], line: 1, note: `push(${x}) → it lands on top.`, vars: [["size", s.length]] }); }
  f.push({ arr: [...s], best: s.length - 1, ptr: [["top", s.length - 1]], line: 3, note: `top() peeks the top = ${s[s.length - 1]} without removing it.`, vars: [["size", s.length]] });
  const popped = s.pop()!;
  f.push({ arr: [...s], best: s.length - 1, ptr: [["top", s.length - 1]], line: 2, note: `pop() removes the top (${popped}) — the most recent one leaves first.`, vars: [["size", s.length]] });
  f.push({ arr: [...s], best: s.length - 1, ptr: [["top", s.length - 1]], line: 4, note: `size() = ${s.length}. empty() → false. You can only ever touch the top.`, vars: [["size", s.length]] });
  return f;
}
function queueFIFO(a: number[] = [5, 8, 3]): Frame[] {
  const f: Frame[] = []; let q: number[] = [];
  f.push({ arr: [], line: 0, note: "An empty queue. Rule: First In, First Out — like a real line.", vars: [["size", 0]] });
  for (const x of a) { q.push(x); f.push({ arr: [...q], best: q.length - 1, ptr: [["front", 0], ["back", q.length - 1]], line: 1, note: `push(${x}) joins the back.`, vars: [["size", q.length]] }); }
  f.push({ arr: [...q], best: 0, ptr: [["front", 0]], line: 3, note: `front() = ${q[0]}, the one waiting longest. back() = ${q[q.length - 1]}.`, vars: [["size", q.length]] });
  const left = q[0]; q = q.slice(1);
  f.push({ arr: [...q], ptr: [["front", 0], ["back", q.length - 1]], line: 2, note: `pop() removes the front (${left}) — the oldest leaves first (opposite of a stack).`, vars: [["size", q.length]] });
  f.push({ arr: [...q], done: range(0, q.length), line: 4, note: `size() = ${q.length}. You only ever touch the two ends.`, vars: [["size", q.length]] });
  return f;
}

/* ─────────────────────────── STL: map (frequency) ─────────────────────────── */
function mapFreq(_a?: number[], _t?: number, s?: string): Frame[] {
  const votes = ((s || "ABAAB").trim() || "ABAAB").slice(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, "").split("");
  const f: Frame[] = []; const cnt: Record<string, number> = {};
  const chips = (): [string, number][] => Object.keys(cnt).sort().map((k) => [k, cnt[k]]);
  f.push({ arr: [...votes], line: 0, note: "Count how many times each item appears — a map does this in O(n)." });
  for (let i = 0; i < votes.length; i++) {
    cnt[votes[i]] = (cnt[votes[i]] || 0) + 1;
    f.push({ arr: [...votes], cmp: [i], done: range(0, i), ptr: [["w", i]], line: 2, note: `See "${votes[i]}" → cnt["${votes[i]}"]++.`, vars: chips() });
  }
  const winner = chips().sort((a, b) => b[1] - a[1])[0];
  f.push({ arr: [...votes], done: range(0, votes.length), line: 3, note: winner ? `"${winner[0]}" appears ${winner[1]}× — the most. A map keys anything → count.` : "Done.", vars: chips() });
  return f;
}

/* ─────────────────────────── more operators ─────────────────────────── */
function incDec(inp: number[] = [5]): Frame[] {
  const s0 = inp[0] ?? 5;
  return [
    { line: 0, note: `Start with a score of ${s0}.`, vars: [["score", s0]], out: [] },
    { line: 1, note: `score++ adds 1 → ${s0 + 1}. (score-- would subtract 1.)`, vars: [["score", s0 + 1]], out: [] },
    { line: 2, note: `score += 3 is shorthand for score = score + 3 → ${s0 + 4}.`, vars: [["score", s0 + 4]], out: [] },
    { line: 3, note: "Print the final score.", vars: [["score", s0 + 4]], out: [String(s0 + 4)] },
  ];
}
function logicalOr(inp: number[] = [7]): Frame[] {
  const day = inp[0] ?? 7; const weekend = day === 6 || day === 7;
  return [
    { line: 1, note: `Left side: day == 6? (${day} == 6 is ${day === 6}).`, vars: [["day", day]], out: [] },
    { line: 1, note: `OR only needs ONE true. Right: day == 7? (${day} == 7 is ${day === 7}) → whole thing is ${weekend}.`, vars: [["day", day]], out: [] },
    { line: 2, note: weekend ? "Condition passed → it's the weekend." : "Neither matched → not the weekend (nothing prints).", vars: [["day", day]], out: weekend ? ["Weekend"] : [] },
  ];
}

/* ─────────────────────────── nested loops & 2D ─────────────────────────── */
function nestedLoops(): Frame[] {
  const R = 3, C = 4, f: Frame[] = [];
  const g: (number | string)[] = Array(R * C).fill("·");
  f.push({ arr: [...g], cols: C, line: 0, note: "Outer loop picks a row, inner loop walks its columns.", vars: [["rows", R], ["cols", C]] });
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const idx = i * C + j; g[idx] = (i + 1) * (j + 1);
    f.push({ arr: [...g], cols: C, cmp: [idx], done: range(0, idx), line: 2, note: `row ${i}, col ${j} → fill (${i + 1})×(${j + 1}) = ${g[idx]}.`, vars: [["i", i], ["j", j]] });
  }
  f.push({ arr: [...g], cols: C, done: range(0, R * C), line: 3, note: `Inner runs C times for every one of R rows ⇒ R×C = ${R * C} steps.`, vars: [["rows", R], ["cols", C]] });
  return f;
}
function grid2D(): Frame[] {
  const R = 3, C = 3, f: Frame[] = [];
  const vals = ["X", "O", "X", "O", "X", " ", " ", "O", "X"];
  const g: (number | string)[] = Array(R * C).fill("·");
  f.push({ arr: [...g], cols: C, line: 0, note: "A 3×3 grid — a[row][col]. We fill it cell by cell.", });
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const idx = i * C + j; g[idx] = vals[idx];
    f.push({ arr: [...g], cols: C, cmp: [idx], done: range(0, idx), line: 2, note: `a[${i}][${j}] = "${vals[idx] === " " ? "·" : vals[idx]}".`, vars: [["row", i], ["col", j]] });
  }
  f.push({ arr: [...g], cols: C, done: range(0, R * C), line: 3, note: "Grid stored — perfect for boards, maps and tables.", });
  return f;
}
function stringReverse(_a?: number[], _t?: number, str?: string): Frame[] {
  const src = ((str || "CODE").trim() || "CODE").slice(0, 10).toUpperCase().split("");
  const n = src.length, f: Frame[] = [];
  const out = [...src];
  f.push({ arr: [...out], line: 0, note: `A string is just an array of characters: "${src.join("")}".` });
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    f.push({ arr: [...out], cmp: [lo, hi], ptr: [["lo", lo], ["hi", hi]], line: 2, note: `Swap the ends: '${out[lo]}' ↔ '${out[hi]}'.` });
    [out[lo], out[hi]] = [out[hi], out[lo]];
    f.push({ arr: [...out], done: [lo, hi], ptr: [["lo", lo], ["hi", hi]], line: 3, note: `Swapped. Move both pointers inward.` });
    lo++; hi--;
  }
  f.push({ arr: [...out], done: range(0, n), line: 4, note: `Pointers met — the string is reversed to "${out.join("")}".` });
  return f;
}

/* ─────────────────────────── complexity: O(log n) ─────────────────────────── */
function oLogN(a: number[] = [16]): Frame[] {
  const f: Frame[] = []; let n = Math.max(2, Math.min(64, a[0] ?? 16)); const n0 = n; let steps = 0;
  const pile = (m: number): number[] => Array.from({ length: m }, (_, i) => i + 1);
  f.push({ arr: pile(n), line: 0, note: `Start with n = ${n} items to search through.`, vars: [["n", n], ["steps", 0]] });
  while (n > 1) {
    f.push({ arr: pile(n), line: 1, note: `Check the loop: n > 1?  ${n} > 1 is true → run the body.`, vars: [["n", n], ["steps", steps]] });
    const prev = n; n = Math.floor(n / 2); steps++;
    f.push({ arr: pile(n), cmp: range(0, n), line: 2, note: `n /= 2 → ${prev} becomes ${n}. Half the items are gone (step ${steps}).`, vars: [["n", n], ["steps", steps]] });
  }
  f.push({ arr: pile(n), line: 1, note: `Check the loop: n > 1?  ${n} > 1 is false → stop.`, vars: [["n", n], ["steps", steps]] });
  f.push({ arr: pile(n), done: [0], line: 3, note: `Just ${steps} steps to shrink ${n0} → 1. Halving each time ⇒ O(log n) — blazing fast.`, vars: [["steps", steps]] });
  return f;
}

/* ─────────────────────────── STL: pair & priority_queue ─────────────────────────── */
function pairEx(): Frame[] {
  return [
    { line: 0, note: "A pair bundles two values (even of different types) into one.", vars: [["first", "\"Sara\""], ["second", 90]], out: [] },
    { line: 1, note: "Access them with .first and .second.", vars: [["p.first", "\"Sara\""], ["p.second", 90]], out: ["Sara"] },
    { line: 2, note: "Great for returning two things at once, or storing name+grade together.", vars: [["p.first", "\"Sara\""], ["p.second", 90]], out: ["Sara", "90"] },
  ];
}
function priorityQueue(a: number[] = [4, 9, 2]): Frame[] {
  const f: Frame[] = []; const pq: number[] = [];
  const sort = () => pq.sort((p, q) => q - p); // biggest at front (top)
  f.push({ arr: [], line: 0, note: "A priority_queue keeps the biggest element on top, always.", vars: [["size", 0]] });
  for (const x of a) { pq.push(x); sort(); f.push({ arr: [...pq], best: 0, ptr: [["top", 0]], line: 1, note: `push(${x}) → it slots in so the max stays on top.`, vars: [["top", pq[0]]] }); }
  const top = pq.shift()!;
  f.push({ arr: [...pq], best: 0, ptr: [["top", 0]], line: 2, note: `pop() always removes the largest (${top}). Now ${pq[0] ?? "—"} is on top.`, vars: [["top", pq[0] ?? "—"]] });
  return f;
}
// deque — add/remove at both ends
function dequeEx(a: number[] = [5, 8, 3]): Frame[] {
  const f: Frame[] = []; let dq: number[] = a.slice(0, 4);
  f.push({ arr: [...dq], ptr: [["front", 0], ["back", dq.length - 1]], done: range(0, dq.length), line: 0, note: "A deque lets you add or remove from BOTH ends." });
  dq = [99, ...dq];
  f.push({ arr: [...dq], best: 0, ptr: [["front", 0], ["back", dq.length - 1]], line: 1, note: "push_front(99) → goes on the front." });
  dq = [...dq, 7];
  f.push({ arr: [...dq], best: dq.length - 1, ptr: [["front", 0], ["back", dq.length - 1]], line: 2, note: "push_back(7) → goes on the back." });
  const fr = dq[0]; dq = dq.slice(1);
  f.push({ arr: [...dq], ptr: [["front", 0], ["back", dq.length - 1]], line: 3, note: `pop_front() removes the front (${fr}).` });
  const bk = dq[dq.length - 1]; dq = dq.slice(0, -1);
  f.push({ arr: [...dq], done: range(0, dq.length), ptr: [["front", 0], ["back", dq.length - 1]], line: 4, note: `pop_back() removes the back (${bk}). Best of a stack AND a queue.` });
  return f;
}
// multiset — sorted, KEEPS duplicates
function multisetEx(a: number[] = [4, 2, 4, 7, 2]): Frame[] {
  const f: Frame[] = []; const ms: number[] = [];
  f.push({ arr: [], line: 0, note: "A multiset is like a set but it KEEPS duplicates, always sorted." });
  for (const x of a) { ms.push(x); ms.sort((p, q) => p - q); f.push({ arr: [...ms], done: range(0, ms.length), best: ms.indexOf(x), line: 1, note: `insert(${x}) — added in sorted order (duplicates allowed).`, vars: [["size", ms.length]] }); }
  const target = a[0] ?? 0; const c = ms.filter((v) => v === target).length;
  f.push({ arr: [...ms], cmp: ms.map((v, i) => (v === target ? i : -1)).filter((i) => i >= 0), line: 2, note: `count(${target}) = ${c} — unlike a set, it can be more than 1.`, vars: [["count", c]] });
  return f;
}
// string operations
function stringOps(_a?: number[], _t?: number, s?: string): Frame[] {
  const chars = ((s || "cpc").trim() || "cpc").slice(0, 10).split(""); const f: Frame[] = [];
  f.push({ arr: [...chars], line: 0, note: `A C++ string: "${chars.join("")}". It behaves like a growable array of chars.` });
  f.push({ arr: [...chars], done: range(0, chars.length), line: 1, note: `s.size() = ${chars.length} — how many characters.`, vars: [["size", chars.length]] });
  f.push({ arr: [...chars], best: 0, ptr: [["0", 0]], line: 2, note: `Access by index: s[0] = '${chars[0]}' (just like an array).` });
  const app = [...chars, "!"];
  f.push({ arr: app, best: app.length - 1, line: 3, note: "s.push_back('!') appends a character at the end." });
  return f;
}
// O(1) — constant time
function oConstant(a: number[] = [8, 3, 5, 9, 2]): Frame[] {
  const f: Frame[] = [];
  f.push({ arr: a, line: 0, note: `An array of ${a.length} elements. It could be a million — doesn't matter.` });
  f.push({ arr: a, best: 0, ptr: [["0", 0]], line: 1, note: `Read a[0] = ${a[0]} directly. One step — no loop.` });
  f.push({ arr: a, done: range(0, a.length), line: 2, note: `size() is stored, so it's instant too. This is O(1): the work never grows with n.`, vars: [["n", a.length]] });
  return f;
}

/* ─────────────────────────── Level 1 ─────────────────────────── */
function recursionFactorial(): Frame[] {
  const f: Frame[] = [];
  const calls = [4, 3, 2, 1];
  calls.forEach((n, i) => f.push({ line: 2, note: `factorial(${n}) called → it needs factorial(${n - 1}) first. Stack depth ${i + 1}.`, vars: calls.slice(0, i + 1).map((c, k) => [`f(${c})`, "…"]) }));
  f.push({ line: 1, note: "factorial(1) hits the base case → returns 1. Now we unwind.", vars: [["f(1)", 1]] });
  let acc = 1;
  for (let n = 2; n <= 4; n++) { acc *= n; f.push({ line: 2, note: `factorial(${n}) = ${n} × factorial(${n - 1}) = ${acc}.`, vars: [[`f(${n})`, acc]] }); }
  f.push({ line: 3, note: "Final answer bubbles back up: 4! = 24.", vars: [["result", 24]], out: ["24"] });
  return f;
}
function binarySearch(input: number[] = [1, 3, 4, 7, 9, 11, 15], target = 9): Frame[] {
  const a = [...input].sort((x, y) => x - y), f: Frame[] = [];   // binary search needs a sorted array
  let lo = 0, hi = a.length - 1;
  f.push({ arr: a, ptr: [["lo", lo], ["hi", hi]], line: 0, note: `Search for ${target} in a sorted array. Look at the whole range.`, vars: [["target", target]] });
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    f.push({ arr: a, cmp: [mid], ptr: [["lo", lo], ["mid", mid], ["hi", hi]], line: 2, note: `mid = ${mid}, a[mid] = ${a[mid]}. Compare with ${target}.`, vars: [["lo", lo], ["hi", hi], ["mid", mid]] });
    if (a[mid] === target) { f.push({ arr: a, best: mid, ptr: [["mid", mid]], line: 3, note: `Found ${target} at index ${mid}! 🎯`, vars: [["mid", mid]] }); break; }
    if (a[mid] < target) { lo = mid + 1; f.push({ arr: a, done: range(0, mid + 1), ptr: [["lo", lo], ["hi", hi]], line: 4, note: `a[mid] < ${target} → answer is to the right, move lo up.`, vars: [["lo", lo], ["hi", hi]] }); }
    else { hi = mid - 1; f.push({ arr: a, done: range(mid, a.length), ptr: [["lo", lo], ["hi", hi]], line: 5, note: `a[mid] > ${target} → answer is to the left, move hi down.`, vars: [["lo", lo], ["hi", hi]] }); }
  }
  return f;
}
function prefixSums(a: number[] = [3, 1, 4, 1, 5]): Frame[] {
  const n = a.length, f: Frame[] = [];
  const p: (number | string)[] = Array(n).fill("·"); let run = 0;
  f.push({ arr: a, line: 0, note: "Original array. We build a prefix-sum array where p[i] = a[0]+…+a[i]." });
  for (let i = 0; i < n; i++) {
    run += a[i]; p[i] = run;
    f.push({ arr: [...p], cmp: [i], src: i > 0 ? [i - 1] : [], done: range(0, i), ptr: [["i", i]], line: 2, note: `p[${i}] = p[${i - 1}] + a[${i}] = ${run}.`, vars: [["i", i], ["running", run]] });
  }
  f.push({ arr: [...p], done: range(0, n), line: 3, note: "Now any range sum is p[r] − p[l−1] in O(1)!" });
  return f;
}
function bitOps(): Frame[] {
  const bin = (x: number) => x.toString(2).padStart(6, "0");
  return [
    { line: 0, note: "n = 22. In binary that's 010110.", vars: [["n", 22], ["binary", bin(22)]], out: [] },
    { line: 1, note: "Check bit 3: (n >> 3) & 1. Bit 3 is 0 → not set.", vars: [["n", 22], ["binary", bin(22)]], out: ["bit 3 = 0"] },
    { line: 2, note: "Set bit 0: n |= (1 << 0). 010110 → 010111 = 23.", vars: [["n", 23], ["binary", bin(23)]], out: ["bit 3 = 0"] },
    { line: 3, note: "Count set bits of 23 (010111) → 4 ones.", vars: [["n", 23], ["popcount", 4]], out: ["bit 3 = 0", "popcount = 4"] },
  ];
}

function recursionFib(): Frame[] {
  const n = 6, f: Frame[] = [];
  const fib: (number | string)[] = Array(n + 1).fill("·");
  fib[0] = 0; fib[1] = 1;
  f.push({ arr: [...fib], done: [0, 1], line: 1, note: "Base cases the recursion returns directly: fib(0)=0, fib(1)=1." });
  for (let i = 2; i <= n; i++) {
    fib[i] = (fib[i - 1] as number) + (fib[i - 2] as number);
    f.push({ arr: [...fib], cmp: [i], src: [i - 1, i - 2], done: range(0, i), line: 2, note: `fib(${i}) = fib(${i - 1}) + fib(${i - 2}) = ${fib[i]} (adds the two blue cells).`, vars: [["n", i]] });
  }
  f.push({ arr: [...fib], done: range(0, n + 1), line: 3, note: `fib(${n}) = ${fib[n]}. Every call returns the sum of the two smaller sub-calls.` });
  return f;
}
function fibTree(): Frame[] {
  // static layout of the fib(4) call tree (9 nodes)
  const L = ["fib(4)", "fib(3)", "fib(2)", "fib(2)", "fib(1)", "fib(1)", "fib(0)", "fib(1)", "fib(0)"];
  const D = [0, 1, 1, 2, 2, 2, 2, 3, 3];
  const X = [0.50, 0.30, 0.80, 0.17, 0.44, 0.66, 0.93, 0.09, 0.27];
  const P = [-1, 0, 0, 1, 1, 2, 2, 3, 3];
  const V = [3, 2, 1, 1, 1, 1, 0, 1, 0];
  const NOTE = [
    "fib(4) = fib(3) + fib(2) = 2 + 1 = 3. The whole tree resolves to 3.",
    "fib(3) = fib(2) + fib(1) = 1 + 1 = 2.",
    "fib(2) = fib(1) + fib(0) = 1 + 0 = 1.",
    "fib(2) = fib(1) + fib(0) = 1 + 0 = 1.",
    "fib(1) → base case, returns 1.",
    "fib(1) → base case, returns 1.",
    "fib(0) → base case, returns 0.",
    "fib(1) → base case, returns 1.",
    "fib(0) → base case, returns 0.",
  ];
  const state = L.map(() => "idle" as TreeNode["state"]);
  const val: (number | undefined)[] = L.map(() => undefined);
  const isLeaf = (i: number) => L[i] === "fib(1)" || L[i] === "fib(0)";
  const snap = (line: number, note: string): Frame => ({ line, note, tree: L.map((_, i) => ({ label: L[i], depth: D[i], x: X[i], parent: P[i], state: state[i], val: val[i] })) });
  const f: Frame[] = [];
  state[0] = "active";
  f.push(snap(2, "Call fib(4). Each call branches into fib(n-1) + fib(n-2) until it reaches a base case (n < 2)."));
  const post = [7, 8, 3, 4, 1, 5, 6, 2, 0];   // evaluate children before parents
  for (const k of post) {
    state[k] = "done"; val[k] = V[k];
    f.push(snap(isLeaf(k) ? 1 : 2, NOTE[k]));
  }
  return f;
}
function subarrays(): Frame[] {
  const a = [3, 1, 2], n = a.length, f: Frame[] = []; let cnt = 0;
  f.push({ arr: a, line: 0, note: "Enumerate every contiguous subarray with two nested loops (l, r).", vars: [["count", 0]] });
  for (let l = 0; l < n; l++) for (let r = l; r < n; r++) {
    cnt++;
    f.push({ arr: a, cmp: range(l, r + 1), ptr: [["l", l], ["r", r]], line: 2, note: `Subarray a[${l}..${r}] = [${a.slice(l, r + 1).join(", ")}].`, vars: [["l", l], ["r", r], ["count", cnt]] });
  }
  f.push({ arr: a, done: range(0, n), line: 3, note: `${cnt} subarrays in total = n·(n+1)/2. That's O(n²) of them.`, vars: [["count", cnt]] });
  return f;
}
function freqArray(input: number[] = [2, 0, 3, 2, 0, 2]): Frame[] {
  const a = input.map((v) => Math.max(0, Math.min(9, Math.round(v))));   // clamp to 0..9 buckets
  const M = Math.max(1, ...a) + 1, f: Frame[] = [];
  const freq: (number | string)[] = Array(M).fill(0);
  f.push({ arr: [...freq], cols: M, line: 0, note: "freq[k] will hold how many times value k appears. Start all zero." });
  for (let i = 0; i < a.length; i++) {
    freq[a[i]] = (freq[a[i]] as number) + 1;
    f.push({ arr: [...freq], cols: M, cmp: [a[i]], line: 2, note: `See a[${i}] = ${a[i]} → freq[${a[i]}]++ (now ${freq[a[i]]}).`, vars: [["i", i], ["value", a[i]]] });
  }
  f.push({ arr: [...freq], cols: M, done: range(0, M), line: 3, note: "Built in O(n). Now any \"how many k?\" query is instant — freq[k]." });
  return f;
}
function coinChange(): Frame[] {
  const coins = [25, 10, 5, 1], f: Frame[] = []; let x = 36, cnt = 0; const out: string[] = [];
  f.push({ line: 0, note: "Make 36 cents with the fewest coins {25,10,5,1} — greedily take the biggest that fits.", vars: [["remaining", x], ["coins", 0]], out: [] });
  for (const c of coins) {
    while (x >= c) { x -= c; cnt++; out.push(`take ${c}`); f.push({ line: 2, note: `Take a ${c}. remaining = ${x}, coins = ${cnt}.`, vars: [["remaining", x], ["coins", cnt]], out: [...out] }); }
  }
  f.push({ line: 3, note: `Done with ${cnt} coins (25+10+1). Greedy is optimal for this canonical coin set.`, vars: [["remaining", 0], ["coins", cnt]], out: [...out] });
  return f;
}
function twoPointers(): Frame[] {
  const a = [1, 3, 2, 5, 1, 1], x = 8, f: Frame[] = []; let l = 0, sum = 0;
  f.push({ arr: a, ptr: [["l", 0], ["r", 0]], line: 0, note: `Find a subarray that sums to ${x} using a sliding window.`, vars: [["sum", 0], ["x", x]] });
  for (let r = 0; r < a.length; r++) {
    sum += a[r];
    f.push({ arr: a, cmp: range(l, r + 1), ptr: [["l", l], ["r", r]], line: 2, note: `Grow right: add a[${r}] = ${a[r]} → sum = ${sum}.`, vars: [["l", l], ["r", r], ["sum", sum]] });
    while (sum > x && l <= r) { sum -= a[l]; l++; f.push({ arr: a, cmp: range(l, r + 1), ptr: [["l", l], ["r", r]], line: 3, note: `sum > ${x} → shrink: drop a[${l - 1}]. sum = ${sum}.`, vars: [["l", l], ["r", r], ["sum", sum]] }); }
    if (sum === x) { f.push({ arr: a, done: range(l, r + 1), ptr: [["l", l], ["r", r]], line: 4, note: `sum == ${x}! Window a[${l}..${r}] works. Each pointer only moves right ⇒ O(n).`, vars: [["l", l], ["r", r], ["sum", sum]] }); break; }
  }
  return f;
}
function gcdEuclid(): Frame[] {
  const f: Frame[] = []; let a = 48, b = 36;
  f.push({ line: 0, note: `gcd of ${a} and ${b}. Keep replacing the pair with (b, a % b).`, vars: [["a", a], ["b", b]], out: [] });
  while (b !== 0) {
    const t = a % b;
    f.push({ line: 2, note: `a % b = ${a} % ${b} = ${t}.`, vars: [["a", a], ["b", b], ["a%b", t]], out: [] });
    a = b; b = t;
    f.push({ line: 3, note: `Shift down: a = ${a}, b = ${b}.`, vars: [["a", a], ["b", b]], out: [] });
  }
  f.push({ line: 5, note: `b is 0 → the answer is a = ${a}. gcd(48, 36) = ${a}.`, vars: [["gcd", a]], out: [`${a}`] });
  return f;
}
function sieve(): Frame[] {
  const N = 20, f: Frame[] = [];
  const vals = range(2, N + 1);
  const idx = (v: number) => v - 2;
  const comp = new Array(N + 1).fill(false);
  const primes: number[] = [], struck: number[] = [];
  f.push({ arr: vals, cols: 10, line: 0, note: "List 2…20. Take the next number that isn't crossed out (a prime) and cross out all its multiples." });
  for (let i = 2; i <= N; i++) {
    if (comp[i]) continue;
    primes.push(idx(i));
    f.push({ arr: vals, cols: 10, done: [...primes], strike: [...struck], best: idx(i), line: 1, note: `${i} isn't crossed → it's prime. Now cross out its multiples.` });
    if (i * i <= N) for (let j = i * i; j <= N; j += i) {
      if (!comp[j]) {
        comp[j] = true;
        f.push({ arr: vals, cols: 10, done: [...primes], strike: [...struck], cmp: [idx(j)], line: 3, note: `Cross out ${j} — it's ${i} × ${j / i}, so it can't be prime.` });
        struck.push(idx(j));
      }
    }
  }
  f.push({ arr: vals, cols: 10, done: [...primes], strike: [...struck], line: 3, note: `Everything crossed is composite; the green survivors are the primes ≤ 20: ${primes.map((p) => p + 2).join(", ")}.` });
  return f;
}
function bitLogic(): Frame[] {
  const bin = (x: number) => x.toString(2).padStart(4, "0");
  const A = 12, B = 10;
  return [
    { line: 0, note: `A = 12 = ${bin(A)},  B = 10 = ${bin(B)}. Compare them bit by bit.`, vars: [["A", bin(A)], ["B", bin(B)]], out: [] },
    { line: 1, note: `A & B → 1 only where BOTH bits are 1 = ${bin(A & B)} = ${A & B}.`, vars: [["A&B", bin(A & B)]], out: [`${A & B}`] },
    { line: 2, note: `A | B → 1 where EITHER is 1 = ${bin(A | B)} = ${A | B}.`, vars: [["A|B", bin(A | B)]], out: [`${A & B}`, `${A | B}`] },
    { line: 3, note: `A ^ B → 1 only where they DIFFER = ${bin(A ^ B)} = ${A ^ B}.`, vars: [["A^B", bin(A ^ B)]], out: [`${A & B}`, `${A | B}`, `${A ^ B}`] },
  ];
}

/* ─────────────────────────── Level 2 ─────────────────────────── */
function gridPaths(): Frame[] {
  const R = 3, C = 3, f: Frame[] = [];
  const dp: (number | string)[] = Array(R * C).fill("·"); const filled: number[] = [];
  dp[0] = 1; filled.push(0);
  f.push({ arr: [...dp], cols: C, best: 0, line: 0, note: "Count paths from top-left to bottom-right, moving only right or down. Start = 1 way." });
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    if (i === 0 && j === 0) continue;
    const up = i > 0 ? (dp[(i - 1) * C + j] as number) : 0;
    const left = j > 0 ? (dp[i * C + (j - 1)] as number) : 0;
    const idx = i * C + j; dp[idx] = up + left; filled.push(idx);
    const dep: number[] = []; if (i > 0) dep.push((i - 1) * C + j); if (j > 0) dep.push(i * C + (j - 1));
    f.push({ arr: [...dp], cols: C, cmp: [idx], src: dep, done: filled.slice(0, -1), line: 3, note: `paths(${i},${j}) = fromUp ${up} + fromLeft ${left} = ${up + left} (the two blue cells).`, vars: [["i", i], ["j", j]] });
  }
  f.push({ arr: [...dp], cols: C, best: R * C - 1, line: 4, note: `${dp[R * C - 1]} distinct paths — each cell reused, so it's O(R·C), not exponential.` });
  return f;
}
function bfsGrid(): Frame[] {
  const R = 3, C = 4, f: Frame[] = [];
  const dist: (number | string)[] = Array(R * C).fill("·");
  const q: [number, number][] = [[0, 0]]; dist[0] = 0; const seen: number[] = [0];
  f.push({ arr: [...dist], cols: C, best: 0, line: 0, note: "BFS from the top-left cell. Its distance is 0; push it to the queue." });
  while (q.length) {
    const [r, c] = q.shift()!; const idx = r * C + c;
    f.push({ arr: [...dist], cols: C, cmp: [idx], done: seen.filter((s) => s !== idx), line: 2, note: `Pop (${r},${c}), distance ${dist[idx]}. Look at its neighbours.`, vars: [["dist", dist[idx]]] });
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nr = r + dr, nc = c + dc; if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;
      const ni = nr * C + nc;
      if (dist[ni] === "·") { dist[ni] = (dist[idx] as number) + 1; q.push([nr, nc]); seen.push(ni); f.push({ arr: [...dist], cols: C, cmp: [ni], done: seen.filter((s) => s !== ni), line: 4, note: `(${nr},${nc}) is unvisited → distance ${dist[ni]}, enqueue it.` }); }
    }
  }
  f.push({ arr: [...dist], cols: C, done: range(0, R * C), line: 5, note: "Every cell holds its shortest distance from the start — that's what BFS gives you." });
  return f;
}
function dsu(): Frame[] {
  const pos: [number, number][] = [[0.10, 0.85], [0.22, 0.50], [0.50, 0.50], [0.36, 0.14], [0.82, 0.70], [0.82, 0.28]];
  const par = range(0, 6); const find = (x: number): number => (par[x] === x ? x : (par[x] = find(par[x])));
  const edges: { a: number; b: number }[] = [];
  const inSet = (i: number) => par[i] !== i || edges.some((e) => e.b === i);
  const snap = (line: number, note: string, act: number[] = []): Frame => ({
    line, note,
    gnodes: pos.map((p, i) => ({ label: `${i}`, x: p[0], y: p[1], state: (act.includes(i) ? "active" : inSet(i) ? "done" : "idle") as "idle" | "active" | "done" })),
    gedges: edges.map((e) => ({ a: e.a, b: e.b, state: "done" as "done", directed: true })),
  });
  const f: Frame[] = [];
  f.push(snap(0, "Union-Find stores disjoint sets as trees. Every node starts alone — its own parent."));
  const U: [number, number][] = [[0, 1], [2, 3], [1, 3], [4, 5]];
  for (const [a, b] of U) {
    const ra = find(a), rb = find(b);
    f.push(snap(2, `unite(${a}, ${b}) → find their roots: ${ra} and ${rb}.`, [a, b]));
    if (ra !== rb) { par[ra] = rb; edges.push({ a: ra, b: rb }); f.push(snap(2, `Point root ${ra} at ${rb} — the two trees become one set.`, [ra, rb])); }
  }
  f.push(snap(1, "find(x) walks up to the root. {0,1,2,3} share root 3; {4,5} share root 5 — near-O(1) with path compression."));
  return f;
}

/* ─────────────────────────── Level 2 (existing) ─────────────────────────── */
function dpFib(): Frame[] {
  const n = 7, f: Frame[] = [];
  const dp: (number | string)[] = Array(n + 1).fill("·");
  dp[0] = 0; dp[1] = 1;
  f.push({ arr: [...dp], done: [0, 1], line: 1, note: "Base cases: dp[0] = 0, dp[1] = 1. Store them so we never recompute.", });
  for (let i = 2; i <= n; i++) {
    dp[i] = (dp[i - 1] as number) + (dp[i - 2] as number);
    f.push({ arr: [...dp], cmp: [i], src: [i - 1, i - 2], done: range(0, i), ptr: [["i", i]], line: 3, note: `dp[${i}] = dp[${i - 1}] + dp[${i - 2}] = ${dp[i]}. It reuses the two blue states.`, vars: [["i", i]] });
  }
  f.push({ arr: [...dp], done: range(0, n + 1), line: 4, note: `fib(${n}) = ${dp[n]}. O(n) instead of exponential — that's DP.` });
  return f;
}
function frog1(): Frame[] {
  const h = [10, 30, 40, 20], n = h.length, f: Frame[] = [];
  const dp: number[] = []; dp[0] = 0;
  const cell = (): (number | string)[] => Array.from({ length: n }, (_, i) => (dp[i] !== undefined ? dp[i] : "·"));
  f.push({ arr: cell(), done: [0], line: 0, note: `Frog starts on stone 0 (heights ${h.join(", ")}). dp[i] = cheapest cost to reach stone i; a jump costs |height difference|.` });
  for (let i = 1; i < n; i++) {
    const one = dp[i - 1] + Math.abs(h[i] - h[i - 1]);
    const two = i >= 2 ? dp[i - 2] + Math.abs(h[i] - h[i - 2]) : Infinity;
    dp[i] = Math.min(one, two);
    f.push({ arr: cell(), cmp: [i], src: i >= 2 ? [i - 1, i - 2] : [i - 1], done: range(0, i), line: 2, note: i >= 2 ? `dp[${i}] = min(dp[${i - 1}]+${Math.abs(h[i] - h[i - 1])}, dp[${i - 2}]+${Math.abs(h[i] - h[i - 2])}) = ${dp[i]}. It jumps from one of the blue stones.` : `dp[${i}] = dp[0] + ${Math.abs(h[i] - h[i - 1])} = ${dp[i]}.`, vars: [["i", i]] });
  }
  f.push({ arr: cell(), best: n - 1, line: 3, note: `Cheapest way to reach the last stone = ${dp[n - 1]}. Build small states, reuse them.` });
  return f;
}
function rangeDP(): Frame[] {
  const s = ["a", "b", "c", "a"], n = s.length, f: Frame[] = [];
  const dp: number[][] = Array.from({ length: n }, () => Array(n).fill(-1));
  const cell = (): (number | string)[] => { const g: (number | string)[] = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g[i * n + j] = (i <= j && dp[i][j] >= 0) ? dp[i][j] : "·"; return g; };
  f.push({ arr: cell(), cols: n, line: 0, note: `Min insertions to make "${s.join("")}" a palindrome. Solve short intervals first, then longer ones.` });
  for (let i = 0; i < n; i++) { dp[i][i] = 0; f.push({ arr: cell(), cols: n, cmp: [i * n + i], line: 1, note: `Length 1: dp[${i}][${i}] = 0 (already a palindrome).` }); }
  for (let len = 2; len <= n; len++) for (let i = 0; i + len - 1 < n; i++) {
    const j = i + len - 1;
    dp[i][j] = s[i] === s[j] ? (len === 2 ? 0 : dp[i + 1][j - 1]) : 1 + Math.min(dp[i + 1][j], dp[i][j - 1]);
    const dep = s[i] === s[j] ? (len === 2 ? [] : [(i + 1) * n + (j - 1)]) : [(i + 1) * n + j, i * n + (j - 1)];
    f.push({ arr: cell(), cols: n, cmp: [i * n + j], src: dep, line: 3, note: s[i] === s[j] ? `s[${i}]==s[${j}] ('${s[i]}') → dp[${i}][${j}] = the inner range = ${dp[i][j]}.` : `s[${i}]≠s[${j}] → dp[${i}][${j}] = 1 + min of the two blue cells = ${dp[i][j]}.` });
  }
  f.push({ arr: cell(), cols: n, best: 0 * n + (n - 1), line: 4, note: `Answer = dp[0][${n - 1}] = ${dp[0][n - 1]} insertion(s). Interval DP fills by length.` });
  return f;
}

function bitmaskSubsets(): Frame[] {
  const items = ["a", "b", "c"], n = items.length, f: Frame[] = [];
  f.push({ arr: items, line: 0, note: "Represent a subset as an integer: bit i = 1 means item i is included. n items ⇒ 2ⁿ subsets." });
  for (let mask = 0; mask < (1 << n); mask++) {
    const sel = range(0, n).filter((i) => mask & (1 << i));
    f.push({ arr: items, done: sel, line: 2, note: `mask = ${mask} (${mask.toString(2).padStart(n, "0")}) → subset { ${sel.map((i) => items[i]).join(", ") || "∅"} }.`, vars: [["mask", mask], ["bits", mask.toString(2).padStart(n, "0")]] });
  }
  f.push({ arr: items, done: range(0, n), line: 3, note: "One loop over all 2ⁿ masks visits every subset — the backbone of bitmask DP (TSP, assignment)." });
  return f;
}

/* ─────────────────────────── Level 2: Number Theory ─────────────────────────── */
function primeFactorization(): Frame[] {
  let n = 126; const f: Frame[] = []; const out: string[] = [];
  f.push({ line: 0, note: "Factor 126 by repeatedly dividing out the smallest prime that fits.", vars: [["n", n]], out: [] });
  for (let d = 2; d * d <= n; d++) while (n % d === 0) { out.push(`${d}`); n = n / d; f.push({ line: 2, note: `${d} divides it → record ${d}. n is now ${n}.`, vars: [["d", d], ["n", n]], out: [out.join(" × ")] }); }
  if (n > 1) { out.push(`${n}`); f.push({ line: 4, note: `What's left (${n}) is prime → include it.`, vars: [["n", n]], out: [out.join(" × ")] }); }
  f.push({ line: 5, note: `126 = ${out.join(" × ")}. Trying divisors up to √n makes this O(√n).`, out: [`126 = ${out.join(" × ")}`] });
  return f;
}
function fastPower(): Frame[] {
  let base = 3, e = 13, result = 1; const f: Frame[] = [];
  f.push({ line: 0, note: "Compute 3^13 by squaring — not 13 multiplications, only ~log₂(13).", vars: [["base", 3], ["exp", 13], ["result", 1]], out: [] });
  while (e > 0) {
    if (e & 1) { result *= base; f.push({ line: 2, note: `exp is odd → fold base into the answer. result = ${result}.`, vars: [["exp", e], ["base", base], ["result", result]], out: [] }); }
    e = Math.floor(e / 2); base *= base;
    if (e > 0) f.push({ line: 3, note: `Square the base, halve the exponent → base = ${base}, exp = ${e}.`, vars: [["exp", e], ["base", base], ["result", result]], out: [] });
  }
  f.push({ line: 5, note: `3^13 = ${result}, in ~4 steps instead of 13.`, out: [`${result}`] });
  return f;
}
function pascal(): Frame[] {
  const R = 5, f: Frame[] = [];
  const g: (number | string)[] = Array(R * R).fill("·");
  f.push({ arr: [...g], cols: R, line: 0, note: "Pascal's triangle: every entry is the sum of the two above it. Row n = the binomial coefficients nC0…nCn." });
  for (let r = 0; r < R; r++) for (let c = 0; c <= r; c++) {
    const idx = r * R + c;
    const val = (c === 0 || c === r) ? 1 : (g[(r - 1) * R + c] as number) + (g[(r - 1) * R + c - 1] as number);
    g[idx] = val;
    const dep = (c === 0 || c === r) ? [] : [(r - 1) * R + c - 1, (r - 1) * R + c];
    f.push({ arr: [...g], cols: R, cmp: [idx], src: dep, line: 2, note: (c === 0 || c === r) ? `Edge of the row → C(${r},${c}) = 1.` : `C(${r},${c}) = the two blue cells above = ${val}.` });
  }
  f.push({ arr: [...g], cols: R, line: 3, note: "Read any row for nCr — e.g. row 4 is 1 4 6 4 1." });
  return f;
}

/* ─────────────────────────── Level 2: Graphs ─────────────────────────── */
const G_NODES = [
  { label: "0", x: 0.12, y: 0.32 }, { label: "1", x: 0.42, y: 0.10 }, { label: "2", x: 0.42, y: 0.64 },
  { label: "3", x: 0.76, y: 0.26 }, { label: "4", x: 0.30, y: 0.92 }, { label: "5", x: 0.82, y: 0.82 },
];
const G_EDGES = [
  { a: 0, b: 1, w: 4 }, { a: 0, b: 2, w: 1 }, { a: 1, b: 2, w: 2 }, { a: 1, b: 3, w: 5 },
  { a: 2, b: 3, w: 8 }, { a: 2, b: 4, w: 3 }, { a: 3, b: 5, w: 6 }, { a: 4, b: 5, w: 7 },
];
type St = "idle" | "active" | "done";
const gAdj = (): [number, number, number][][] => {
  const adj: [number, number, number][][] = G_NODES.map(() => []);
  G_EDGES.forEach((e, i) => { adj[e.a].push([e.b, i, e.w]); adj[e.b].push([e.a, i, e.w]); });
  adj.forEach((l) => l.sort((p, q) => p[0] - q[0]));
  return adj;
};
const gSnap = (ns: St[], es: St[], subs: (string | number | undefined)[], line: number, note: string, showW = true): Frame => ({
  line, note,
  gnodes: G_NODES.map((n, i) => ({ label: n.label, x: n.x, y: n.y, state: ns[i], sub: subs[i] })),
  gedges: G_EDGES.map((e, i) => ({ a: e.a, b: e.b, w: showW ? e.w : undefined, state: es[i] })),
});
function dfsGraph(): Frame[] {
  const ns: St[] = Array(6).fill("idle"), es: St[] = Array(8).fill("idle"), f: Frame[] = [];
  const adj = gAdj(); const order: number[] = [];
  f.push(gSnap([...ns], [...es], [], 0, "DFS from node 0 — go as deep as possible along a branch, then backtrack.", false));
  const dfs = (u: number, pe: number) => {
    ns[u] = "active"; if (pe >= 0) es[pe] = "done";
    f.push(gSnap([...ns], [...es], [], 2, `Visit ${u}, mark it, then dive into an unvisited neighbour.`, false));
    for (const [v, ei] of adj[u]) if (ns[v] === "idle") { dfs(v, ei); f.push(gSnap([...ns], [...es], [], 3, `Back at ${u} — any more unvisited neighbours?`, false)); }
    ns[u] = "done"; order.push(u);
    f.push(gSnap([...ns], [...es], [], 4, `${u} has none left → finish it and backtrack.`, false));
  };
  dfs(0, -1);
  f.push(gSnap([...ns], [...es], [], 5, `Every node reached. DFS finish order: ${order.join(", ")}.`, false));
  return f;
}
function dijkstra(): Frame[] {
  const INF = 999, dist = Array(6).fill(INF); dist[0] = 0;
  const ns: St[] = Array(6).fill("idle"), es: St[] = Array(8).fill("idle"), settled = Array(6).fill(false), f: Frame[] = [];
  const adj = gAdj(); const subs = () => dist.map((d) => (d >= INF ? "∞" : d));
  f.push(gSnap([...ns], [...es], subs(), 0, "Dijkstra from 0. dist[0] = 0, all others ∞. Weights are non-negative."));
  for (let it = 0; it < 6; it++) {
    let u = -1, best = INF; for (let i = 0; i < 6; i++) if (!settled[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0) break;
    settled[u] = true; ns[u] = "active";
    f.push(gSnap([...ns], [...es], subs(), 3, `Pick the closest un-settled node: ${u} (dist ${dist[u]}).`));
    for (const [v, ei, w] of adj[u]) if (!settled[v] && dist[u] + w < dist[v]) { dist[v] = dist[u] + w; es[ei] = "active"; f.push(gSnap([...ns], [...es], subs(), 5, `Relax ${u}→${v}: dist[${v}] drops to ${dist[v]}.`)); es[ei] = "idle"; }
    ns[u] = "done";
    f.push(gSnap([...ns], [...es], subs(), 3, `${u} is finalized — its shortest distance is ${dist[u]}.`));
  }
  f.push(gSnap([...ns], [...es], subs(), 6, "Done — every node shows its shortest distance from 0."));
  return f;
}
function kruskal(): Frame[] {
  const par = range(0, 6); const find = (x: number): number => (par[x] === x ? x : (par[x] = find(par[x])));
  const ns: St[] = Array(6).fill("idle"), es: St[] = Array(8).fill("idle"), f: Frame[] = []; let cost = 0;
  const sorted = G_EDGES.map((e, i) => ({ ...e, i })).sort((p, q) => p.w - q.w);
  f.push(gSnap([...ns], [...es], [], 0, "Kruskal: sort every edge by weight, then add it only if it joins two separate components."));
  for (const e of sorted) {
    es[e.i] = "active";
    f.push(gSnap([...ns], [...es], [], 1, `Consider the lightest remaining edge ${e.a}-${e.b} (w = ${e.w}).`));
    if (find(e.a) !== find(e.b)) { par[find(e.a)] = find(e.b); cost += e.w; es[e.i] = "done"; ns[e.a] = "done"; ns[e.b] = "done"; f.push(gSnap([...ns], [...es], [], 2, `Different components → add it. MST weight so far = ${cost}.`)); }
    else { es[e.i] = "idle"; f.push(gSnap([...ns], [...es], [], 4, `Same component already → it would make a cycle. Skip.`)); }
  }
  f.push(gSnap([...ns], [...es], [], 2, `Minimum spanning tree done. Total weight = ${cost}.`));
  return f;
}

function bellmanFord(): Frame[] {
  const INF = 999, dist = Array(6).fill(INF); dist[0] = 0;
  const ns: St[] = Array(6).fill("idle"), es: St[] = Array(8).fill("idle"), f: Frame[] = [];
  const subs = () => dist.map((d) => (d >= INF ? "∞" : d));
  f.push(gSnap([...ns], [...es], subs(), 0, "Bellman-Ford: relax EVERY edge, and repeat V−1 times. Handles negative weights too."));
  for (let round = 1; round <= 3; round++) {
    let changed = false;
    G_EDGES.forEach((e, i) => {
      for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) {
        if (dist[a] + e.w < dist[b]) { dist[b] = dist[a] + e.w; changed = true; es[i] = "active"; f.push(gSnap([...ns], [...es], subs(), 3, `Round ${round}: relax ${a}→${b} (w ${e.w}) → dist[${b}] = ${dist[b]}.`)); es[i] = "idle"; }
      }
    });
    if (!changed) { f.push(gSnap([...ns], [...es], subs(), 4, `Round ${round}: nothing improved → the distances are final.`)); break; }
  }
  ns.fill("done");
  f.push(gSnap([...ns], [...es], subs(), 5, "Shortest distances from 0. If a relax still worked on round V, that signals a negative cycle."));
  return f;
}
function prim(): Frame[] {
  const ns: St[] = Array(6).fill("idle"), es: St[] = Array(8).fill("idle"), f: Frame[] = [];
  const adj = gAdj(); const inMST = Array(6).fill(false); inMST[0] = true; ns[0] = "done"; let cost = 0;
  f.push(gSnap([...ns], [...es], [], 0, "Prim's: grow ONE tree from node 0, always adding the cheapest edge that reaches a new node."));
  for (let cnt = 1; cnt < 6; cnt++) {
    let best = Infinity, bi = -1, bv = -1;
    for (let u = 0; u < 6; u++) if (inMST[u]) for (const [v, ei, w] of adj[u]) if (!inMST[v] && w < best) { best = w; bi = ei; bv = v; }
    if (bi < 0) break;
    es[bi] = "done"; inMST[bv] = true; ns[bv] = "done"; cost += best;
    f.push(gSnap([...ns], [...es], [], 2, `Cheapest edge leaving the tree pulls in node ${bv} (w ${best}). MST weight = ${cost}.`));
  }
  f.push(gSnap([...ns], [...es], [], 3, `MST complete, total weight = ${cost} — the same tree Kruskal finds, grown a different way.`));
  return f;
}
function floydWarshall(): Frame[] {
  const n = 4, INF = 99;
  const d = Array.from({ length: n }, () => Array(n).fill(INF));
  for (let i = 0; i < n; i++) d[i][i] = 0;
  const E: [number, number, number][] = [[0, 1, 3], [1, 2, 1], [0, 2, 7], [2, 3, 2], [1, 3, 5]];
  E.forEach(([a, b, w]) => { d[a][b] = w; });
  const cell = (): (number | string)[] => { const g: (number | string)[] = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g[i * n + j] = d[i][j] >= INF ? "∞" : d[i][j]; return g; };
  const f: Frame[] = [];
  f.push({ arr: cell(), cols: n, line: 0, note: "dist[i][j] starts as the direct edge (∞ if none). Rows = from, columns = to." });
  for (let k = 0; k < n; k++) {
    f.push({ arr: cell(), cols: n, line: 1, note: `Allow node ${k} as an intermediate stop — can any route get shorter by going through ${k}?` });
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (d[i][k] + d[k][j] < d[i][j]) { d[i][j] = d[i][k] + d[k][j]; f.push({ arr: cell(), cols: n, cmp: [i * n + j], src: [i * n + k, k * n + j], line: 3, note: `${i}→${j} through ${k}: ${d[i][k]}+${d[k][j]} = ${d[i][j]} (shorter — the two blue cells).` }); }
    }
  }
  f.push({ arr: cell(), cols: n, line: 4, note: "Now every cell holds the shortest path between that pair. O(V³), dead simple to code." });
  return f;
}

/* directed graph for topological sort */
const D_NODES = [
  { label: "0", x: 0.12, y: 0.22 }, { label: "1", x: 0.45, y: 0.10 }, { label: "2", x: 0.45, y: 0.55 },
  { label: "3", x: 0.82, y: 0.30 }, { label: "4", x: 0.20, y: 0.85 }, { label: "5", x: 0.62, y: 0.88 },
];
const D_EDGES = [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 1, b: 3 }, { a: 2, b: 3 }, { a: 4, b: 5 }];
function topoSort(): Frame[] {
  const n = 6, indeg = Array(n).fill(0); D_EDGES.forEach((e) => indeg[e.b]++);
  const ns: St[] = Array(n).fill("idle"), es: St[] = Array(D_EDGES.length).fill("idle"), f: Frame[] = [];
  const snap = (line: number, note: string): Frame => ({
    line, note,
    gnodes: D_NODES.map((nd, i) => ({ label: nd.label, x: nd.x, y: nd.y, state: ns[i], sub: `in ${indeg[i]}` })),
    gedges: D_EDGES.map((e, i) => ({ a: e.a, b: e.b, state: es[i], directed: true })),
  });
  f.push(snap(0, "Kahn's algorithm: count each node's in-degree (incoming edges)."));
  const q: number[] = []; for (let i = 0; i < n; i++) if (indeg[i] === 0) { q.push(i); ns[i] = "active"; }
  f.push(snap(3, `Start the queue with every in-degree-0 node: [${q.join(", ")}].`));
  const order: number[] = [];
  while (q.length) {
    const u = q.shift()!; order.push(u); ns[u] = "done";
    f.push(snap(5, `Take ${u} from the queue → output it. Order so far: ${order.join(", ")}.`));
    D_EDGES.forEach((e, i) => { if (e.a === u) { indeg[e.b]--; es[i] = "done"; if (indeg[e.b] === 0) { q.push(e.b); ns[e.b] = "active"; } } });
    f.push(snap(6, `Remove ${u}'s edges; any neighbour that hits in-degree 0 joins the queue.`));
  }
  f.push(snap(8, `A valid topological order: ${order.join(", ")} (dependencies always come first).`));
  return f;
}

/* ─────────────────────────── Level 2: Segment Tree ─────────────────────────── */
// shared layout for the 7-node segment tree over [5, 8, 6, 3]
const SEG_META = [
  { label: "0..3", depth: 0, x: 0.50, parent: -1 }, { label: "0..1", depth: 1, x: 0.26, parent: 0 }, { label: "2..3", depth: 1, x: 0.74, parent: 0 },
  { label: "a[0]", depth: 2, x: 0.13, parent: 1 }, { label: "a[1]", depth: 2, x: 0.39, parent: 1 }, { label: "a[2]", depth: 2, x: 0.61, parent: 2 }, { label: "a[3]", depth: 2, x: 0.87, parent: 2 },
];
const SEG_VALS = [22, 13, 9, 5, 8, 6, 3];
const segSnap = (state: St[], vals: (number | undefined)[], line: number, note: string): Frame =>
  ({ line, note, tree: SEG_META.map((m, i) => ({ label: m.label, depth: m.depth, x: m.x, parent: m.parent, state: state[i], val: vals[i] })) });
function segTree(): Frame[] {
  const state = SEG_META.map(() => "idle" as St);
  const val: (number | undefined)[] = SEG_META.map(() => undefined);
  const f: Frame[] = [];
  const NOTE = ["root = 13 + 9 = 22. The whole array's sum, ready for O(log n) queries.", "internal = a[0]+a[1] = 5 + 8 = 13.", "internal = a[2]+a[3] = 6 + 3 = 9.", "leaf = a[0] = 5.", "leaf = a[1] = 8.", "leaf = a[2] = 6.", "leaf = a[3] = 3."];
  f.push(segSnap(state, val, 1, "Build a segment tree over [5, 8, 6, 3]. Leaves are the elements; each parent stores the sum of its two children."));
  for (const k of [3, 4, 1, 5, 6, 2, 0]) { state[k] = "done"; val[k] = SEG_VALS[k]; f.push(segSnap(state, val, k >= 3 ? 2 : 7, NOTE[k])); }
  return f;
}
function segQuery(): Frame[] {
  const V = [...SEG_VALS], state = SEG_META.map(() => "idle" as St), f: Frame[] = [];
  f.push(segSnap(state, V, 0, "Range-sum query for indices [0, 1]. Start at the root and split by overlap."));
  state[0] = "active"; f.push(segSnap(state, V, 4, "Root covers 0..3 — it PARTLY overlaps [0,1], so recurse into both children."));
  state[1] = "done"; f.push(segSnap(state, V, 2, "Left child covers 0..1 — FULLY inside [0,1] → take its value 13 and stop."));
  f.push(segSnap(state, V, 1, "Right child covers 2..3 — NO overlap with [0,1] → contributes 0, skip it."));
  state[0] = "done"; f.push(segSnap(state, V, 6, "Answer = 13 + 0 = 13. Only O(log n) nodes are ever touched."));
  return f;
}
function segUpdate(): Frame[] {
  const V: (number | undefined)[] = [...SEG_VALS], state = SEG_META.map(() => "idle" as St), f: Frame[] = [];
  f.push(segSnap(state, V, 0, "Point update: set a[2] = 10. Walk down to that leaf, then re-merge on the way back up."));
  state[0] = "active"; f.push(segSnap(state, V, 3, "Root 0..3 → index 2 is in the right half, go right."));
  state[2] = "active"; f.push(segSnap(state, V, 4, "Node 2..3 → index 2 is its left leaf."));
  state[5] = "active"; V[5] = 10; f.push(segSnap(state, V, 1, "Set leaf a[2] = 10."));
  state[5] = "done"; V[2] = 10 + 3; state[2] = "done"; f.push(segSnap(state, V, 6, "Re-merge its parent: 10 + 3 = 13."));
  V[0] = 13 + 13; state[0] = "done"; f.push(segSnap(state, V, 6, "Re-merge the root: 13 + 13 = 26. Only the path to the root changed — O(log n)."));
  return f;
}

// ── Registry: topic → one or more example lessons ──
export const LESSONS: Record<string, Lesson[]> = {
  "IO / Data Types": [
    { title: "Read input, print output", lang: "C++", kind: "cells", input: { label: "Two numbers (a b)", def: [7, 5], max: 2 }, code: ["int a, b;", "cin >> a >> b;", "cout << a + b;"], build: ioSum },
    { title: "Variables & assignment", lang: "C++", kind: "cells", code: ["int a = 5;", "int b = 10;", "a = b;      // reassign a", "cout << a;"], build: variablesAssign },
    { title: "Data types", lang: "C++", kind: "cells", code: ["int age = 19;", "long long big = 5000000000;", "double gpa = 3.7;", "char grade = 'A';  bool passed = true;", "cout << age << gpa << grade;"], build: ioTypes },
  ],
  "Conditions & Operators": [
    { title: "Arithmetic operators", lang: "C++", kind: "cells", input: { label: "a and b", def: [7, 3], max: 2 }, code: ["int a = 7, b = 3;", "cout << a + b;   // sum", "cout << a / b;   // integer divide", "cout << a % b;   // remainder"], build: arithmeticOps },
    { title: "if / else-if / else", lang: "C++", kind: "cells", input: { label: "A number (n)", def: [-4], max: 1 }, code: ["if (n > 0)", "    cout << \"Positive\";", "else if (n < 0)", "    cout << \"Negative\";", "else", "    cout << \"Zero\";"], build: signOfNumber },
    { title: "Logical AND (&&)", lang: "C++", kind: "cells", input: { label: "A number (n)", def: [150], max: 1 }, code: ["// is n in [1, 100]?", "if (n >= 1 && n <= 100)", "    cout << \"In range\";", "else", "    cout << \"Outside\";"], build: logicalAnd },
    { title: "Logical OR (||)", lang: "C++", kind: "cells", input: { label: "Day (1–7)", def: [7], max: 1 }, code: ["// day 6 or 7 = weekend", "if (day == 6 || day == 7)", "    cout << \"Weekend\";"], build: logicalOr },
    { title: "++ , -- and +=", lang: "C++", kind: "cells", input: { label: "Start score", def: [5], max: 1 }, code: ["int score = 5;", "score++;      // +1", "score += 3;   // +3", "cout << score;"], build: incDec },
  ],
  "Loops": [
    { title: "Sum an array", lang: "C++", kind: "bars", input: { label: "Numbers to add", def: [4, 2, 7, 1, 5], max: 9 }, code: ["int sum = 0;", "for (int i = 0; i < n; i++)", "    sum += a[i];", "// sum holds the total"], build: arraySum },
    { title: "Countdown (while)", lang: "C++", kind: "cells", input: { label: "Count down from", def: [5], max: 1 }, code: ["for (int i = 5; i >= 1; i--)", "    cout << i << ' ';", "cout << \"Go!\";"], build: countdown },
    { title: "do-while (runs once)", lang: "C++", kind: "cells", input: { label: "Start i at", def: [5], max: 1 }, code: ["int i = 5;", "  cout << i << ' ';   // body first", "  i++;", "} while (i < 3);", "// ran once even though 5 < 3 is false"], build: doWhile },
    { title: "Nested loops (grid)", lang: "C++", kind: "grid", code: ["for (int i = 0; i < R; i++)", "  for (int j = 0; j < C; j++)", "    a[i][j] = (i+1)*(j+1);", "// R*C total steps"], build: nestedLoops },
  ],
  "Arrays": [
    { title: "Read into an array", lang: "C++", kind: "cells", input: { label: "Values to read", def: [4, 7, 2, 9], max: 9 }, code: ["int a[n];", "for (int i = 0; i < n; i++)", "    cin >> a[i];", "// array is filled"], build: arrayInput },
    { title: "Print an array", lang: "C++", kind: "cells", input: { label: "Array to print", def: [4, 7, 2, 9], max: 9 }, code: ["for (int i = 0; i < n; i++)", "    cout << a[i] << ' ';", "// whole array printed"], build: arrayOutput },
    { title: "Find the maximum", lang: "C++", kind: "bars", input: { label: "Your array", def: [3, 8, 2, 9, 5], max: 9 }, code: ["int best = a[0];", "for (int i = 1; i < n; i++)", "    if (a[i] > best)", "        best = a[i];", "// best is the maximum"], build: findMax },
    { title: "2D array (grid)", lang: "C++", kind: "grid", code: ["char b[3][3];", "for (int i = 0; i < 3; i++)", "  for (int j = 0; j < 3; j++)", "    cin >> b[i][j];"], build: grid2D },
    { title: "Reverse a string", lang: "C++", kind: "cells", input: { label: "A word", text: "CODE", maxLen: 10 }, code: ["int lo = 0, hi = s.size()-1;", "while (lo < hi) {", "  swap(s[lo], s[hi]);", "  lo++; hi--;", "}"], build: stringReverse },
  ],
  "Functions": [
    { title: "void function (reuse)", lang: "C++", kind: "cells", input: { label: "A name", text: "Sara", maxLen: 12 }, code: ["void greet(string name) {", "    cout << \"Hi \" << name;", "}", "greet(\"Sara\");", "greet(\"Omar\");"], build: voidGreet },
    { title: "return a value", lang: "C++", kind: "cells", input: { label: "A number (n)", def: [5], max: 1 }, code: ["int square(int n) {", "    return n * n;", "}", "int result = square(5);", "cout << result;"], build: functionReturn },
  ],
  "STL pt 1": [
    { title: "vector — grows itself", lang: "C++", kind: "cells", use: "Dynamic arrays when you don't know the size up front — the default container in competitive programming.", input: { label: "Values to push", def: [5, 8, 3], max: 7 }, code: ["vector<int> v;", "v.push_back(x);   // add at end", "v.pop_back();     // remove last", "v.back();         // last element", "v.size();         // how many"], build: vectorPush },
    { title: "string — chars you can grow", lang: "C++", kind: "cells", use: "Text handling — reading words, checking characters, building output.", input: { label: "A word", text: "cpc", maxLen: 10 }, code: ["string s = \"cpc\";", "s.size();          // length", "s[0];              // a char", "s.push_back('!');  // append"], build: stringOps },
    { title: "stack — LIFO", lang: "C++", kind: "stack", use: "Matching brackets, undo history, DFS, and \"nearest smaller element\" problems.", input: { label: "Values to push", def: [5, 8, 3], max: 7 }, code: ["stack<int> s;", "s.push(x);   // onto the top", "s.pop();     // remove top", "s.top();     // peek top", "s.size();    // how many"], build: stackLIFO },
    { title: "queue — FIFO", lang: "C++", kind: "cells", use: "BFS traversal and any first-come-first-served simulation.", input: { label: "Values to push", def: [5, 8, 3], max: 7 }, code: ["queue<int> q;", "q.push(x);    // at the back", "q.pop();      // from the front", "q.front();    // peek front", "q.size();     // how many"], build: queueFIFO },
    { title: "pair — bundle two values", lang: "C++", kind: "cells", use: "Returning two values at once, or storing coordinates / (weight, node) for graphs.", code: ["pair<string,int> p = {\"Sara\", 90};", "cout << p.first;", "cout << p.second;"], build: pairEx },
  ],
  "STL pt 2": [
    { title: "set — unique & sorted", lang: "C++", kind: "cells", use: "A sorted, duplicate-free collection with fast \"have I seen this?\" checks.", input: { label: "Values to insert", def: [4, 2, 4, 7], max: 8 }, code: ["set<int> s;", "s.insert(x);   // unique, sorted", "s.erase(x);    // remove x", "s.count(x);    // 1 if present", "s.size();      // how many"], build: stlSet },
    { title: "multiset — sorted, keeps dups", lang: "C++", kind: "cells", use: "Like a set but counts repeats — running medians, frequency with order.", input: { label: "Values (dups ok)", def: [4, 2, 4, 7, 2], max: 8 }, code: ["multiset<int> ms;", "ms.insert(x);   // keeps duplicates", "ms.count(x);    // how many x's"], build: multisetEx },
    { title: "map — count things", lang: "C++", kind: "cells", use: "Counting occurrences and looking values up by a key (name → score).", input: { label: "Items (e.g. ABAAB)", text: "ABAAB", maxLen: 10 }, code: ["map<char,int> cnt;", "for (char c : items)", "    cnt[c]++;", "// most frequent wins"], build: mapFreq },
    { title: "deque — both ends", lang: "C++", kind: "cells", use: "Sliding-window maximum, and anything needing fast front AND back edits.", input: { label: "Values", def: [5, 8, 3], max: 4 }, code: ["deque<int> dq;", "dq.push_front(x);", "dq.push_back(x);", "dq.pop_front();", "dq.pop_back();"], build: dequeEx },
    { title: "priority_queue — max on top", lang: "C++", kind: "cells", use: "Always grabbing the current best/worst — Dijkstra, greedy scheduling, top-K.", input: { label: "Values to push", def: [4, 9, 2], max: 7 }, code: ["priority_queue<int> pq;", "pq.push(x);   // keeps max on top", "pq.pop();     // removes the max"], build: priorityQueue },
  ],
  "Complexities": [
    { title: "O(1) — constant", lang: "C++", kind: "bars", use: "Direct array access and size — the work never grows with n.", input: { label: "Any array", def: [8, 3, 5, 9, 2], max: 9 }, code: ["// array of any size n", "int x = a[0];       // direct access", "int n = a.size();   // instant"], build: oConstant },
    { title: "O(n) — linear search", lang: "C++", kind: "cells", use: "Finding an element in an unsorted list — the baseline scan.", input: { label: "Array", def: [8, 3, 5, 9, 2], max: 9, target: 9, targetLabel: "Search for" }, code: ["for (int i = 0; i < n; i++)", "    if (a[i] == x)", "        return i;   // found", "// worst case: scan all n"], build: linearSearch },
    { title: "O(log n) — halving", lang: "C++", kind: "grid", use: "Why binary search and balanced trees are fast — each step halves the work.", input: { label: "n (2–64)", def: [16], max: 1 }, code: ["int n = 16;", "while (n > 1)", "    n /= 2;   // throw away half", "// only ~log2(n) steps"], build: oLogN },
    { title: "O(n²) — bubble sort", lang: "C++", kind: "bars", use: "Seeing why quadratic sorts are too slow for large n (use built-in sort in practice).", input: { label: "Array to sort", def: [5, 2, 8, 1, 9, 3], max: 8 }, code: ["// sort a[] ascending", "for (int i = 0; i < n-1; i++)", "  for (int j = 0; j < n-1-i; j++)", "    if (a[j] > a[j+1])", "      swap(a[j], a[j+1]);"], build: bubbleSort },
  ],
  "Recursion": [
    { title: "Fibonacci (call tree)", lang: "C++", kind: "tree", use: "Seeing how recursive calls branch — and why naive recursion repeats work (this motivates DP).", code: ["int fib(int n) {", "    if (n < 2) return n;      // base", "    return fib(n-1) + fib(n-2);", "}"], build: fibTree },
    { title: "Fibonacci (sequence)", lang: "C++", kind: "cells", use: "Divide-and-conquer thinking: base cases plus combining smaller answers.", code: ["int fib(int n) {", "    if (n < 2) return n;", "    return fib(n-1) + fib(n-2);", "}"], build: recursionFib },
    { title: "Factorial & the call stack", lang: "C++", kind: "cells", use: "Understanding the call stack — how each call waits for the next and unwinds.", code: ["int factorial(int n) {", "    if (n <= 1) return 1;", "    return n * factorial(n - 1);", "}"], build: recursionFactorial },
  ],
  "Complete Search": [
    { title: "All subarrays", lang: "C++", kind: "cells", use: "Brute-forcing every contiguous range when n is small enough (≈ ≤ 5000).", code: ["for (int l = 0; l < n; l++)", "  for (int r = l; r < n; r++)", "    // use a[l..r]", "// n*(n+1)/2 subarrays"], build: subarrays },
  ],
  "Sorting & Searching": [
    { title: "Binary Search", lang: "C++", kind: "cells", use: "Fast lookup in sorted data — also \"binary search on the answer\" optimization problems.", input: { label: "Array (auto-sorted)", def: [1, 3, 4, 7, 9, 11, 15], max: 9, target: 9, targetLabel: "Search for" }, code: ["int lo = 0, hi = n - 1;", "while (lo <= hi) {", "  int mid = (lo + hi) / 2;", "  if (a[mid] == x) return mid;", "  else if (a[mid] < x) lo = mid + 1;", "  else hi = mid - 1;", "}"], build: binarySearch },
    { title: "Bubble Sort", lang: "C++", kind: "bars", use: "Learning how sorting works step by step (in contests, call std::sort).", input: { label: "Array to sort", def: [5, 2, 8, 1, 9, 3], max: 8 }, code: ["for (int i = 0; i < n-1; i++)", "  for (int j = 0; j < n-1-i; j++)", "    if (a[j] > a[j+1])", "      swap(a[j], a[j+1]);"], build: bubbleSort },
  ],
  "Prefix / Freq Arrays": [
    { title: "Prefix sums", lang: "C++", kind: "cells", use: "Answering many range-sum queries in O(1) each after O(n) preprocessing.", input: { label: "Your array", def: [3, 1, 4, 1, 5], max: 8 }, code: ["p[0] = a[0];", "for (int i = 1; i < n; i++)", "    p[i] = p[i-1] + a[i];", "// range sum = p[r] - p[l-1]"], build: prefixSums },
    { title: "Frequency array", lang: "C++", kind: "grid", use: "Counting how often each value appears — O(1) per \"how many k?\" query.", input: { label: "Values (0–9)", def: [2, 0, 3, 2, 0, 2], max: 8 }, code: ["int freq[M] = {0};", "for (int i = 0; i < n; i++)", "    freq[a[i]]++;", "// freq[k] = count of k"], build: freqArray },
  ],
  "Greedy": [
    { title: "Fewest coins", lang: "C++", kind: "cells", use: "Making change, interval scheduling, and problems where the locally-best choice is globally optimal.", code: ["sort(coins, greatest first);", "for (int c : coins)", "    while (x >= c) { x -= c; cnt++; }", "// canonical coins → optimal"], build: coinChange },
  ],
  "Amortized Analysis": [
    { title: "Two pointers / sliding window", lang: "C++", kind: "cells", use: "Subarray sums, sliding-window min/max, and pair-finding in sorted arrays — all in O(n).", code: ["int l = 0, sum = 0;", "for (int r = 0; r < n; r++) {", "  sum += a[r];", "  while (sum > x) sum -= a[l++];", "  if (sum == x) // found!", "}"], build: twoPointers },
  ],
  "Bit Operations": [
    { title: "Check / set / count bits", lang: "C++", kind: "cells", use: "Compact flags and subsets, toggling single bits, counting set bits (popcount).", code: ["int n = 22;", "bool b = (n >> 3) & 1;", "n |= (1 << 0);", "int cnt = __builtin_popcount(n);"], build: bitOps },
    { title: "AND / OR / XOR", lang: "C++", kind: "cells", use: "Bitmasks, parity/XOR tricks, and set operations on small subsets (bitmask DP).", code: ["int A = 12, B = 10;", "cout << (A & B);   // AND", "cout << (A | B);   // OR", "cout << (A ^ B);   // XOR"], build: bitLogic },
  ],
  "Number Theory": [
    { title: "GCD (Euclid)", lang: "C++", kind: "cells", use: "Simplifying fractions, computing LCM (a*b/gcd), and divisibility problems.", code: ["int gcd(int a, int b) {", "  while (b != 0) {", "    int t = a % b;", "    a = b; b = t;", "  }", "  return a;", "}"], build: gcdEuclid },
    { title: "Prime factorization", lang: "C++", kind: "cells", use: "Counting divisors and any problem built on a number's prime structure.", code: ["for (int d = 2; d*d <= n; d++)", "  while (n % d == 0) {", "    factors.push_back(d);", "    n /= d;", "  }", "if (n > 1) factors.push_back(n);"], build: primeFactorization },
    { title: "Sieve of Eratosthenes", lang: "C++", kind: "grid", use: "Pre-computing every prime up to N for fast repeated primality/factor queries.", code: ["for (int i = 2; i <= n; i++)", "  if (!comp[i])              // prime", "    for (int j = i*i; j <= n; j += i)", "      comp[j] = true;        // cross out"], build: sieve },
    { title: "Fast power (a^b)", lang: "C++", kind: "cells", use: "Modular exponentiation (a^b mod p) in combinatorics and cryptography.", code: ["long long result = 1;", "while (e > 0) {", "  if (e & 1) result *= base;", "  base *= base;", "  e >>= 1;", "}"], build: fastPower },
    { title: "nCr — Pascal's triangle", lang: "C++", kind: "grid", use: "Counting combinations (nCr) — lattice paths, subsets, probability.", code: ["C[i][0] = 1;", "for (int i = 1; i < n; i++)", "  for (int j = 1; j <= i; j++)", "    C[i][j] = C[i-1][j-1] + C[i-1][j];"], build: pascal },
  ],
  "Dynamic Programming": [
    { title: "Fibonacci (tabulation)", lang: "C++", kind: "cells", use: "The gateway DP — store overlapping subproblems instead of recomputing them.", code: ["dp[0] = 0;", "dp[1] = 1;", "for (int i = 2; i <= n; i++)", "    dp[i] = dp[i-1] + dp[i-2];", "// dp[n] is the answer"], build: dpFib },
    { title: "Frog 1 (min cost)", lang: "C++", kind: "cells", use: "Min-cost path problems where each state depends on a few previous ones.", code: ["dp[0] = 0;", "for (int i = 1; i < n; i++)", "    dp[i] = min(dp[i-1]+|h[i]-h[i-1]|,", "               dp[i-2]+|h[i]-h[i-2]|);"], build: frog1 },
    { title: "Grid paths (2D DP)", lang: "C++", kind: "grid", use: "Counting or best-value paths in a grid (robot moves, lattice paths).", code: ["dp[0][0] = 1;", "for (int i = 0; i < R; i++)", "  for (int j = 0; j < C; j++)", "    if (i||j) dp[i][j] = up + left;", "// dp[R-1][C-1] = # paths"], build: gridPaths },
    { title: "Range DP (palindrome)", lang: "C++", kind: "grid", use: "Interval problems — palindromes, matrix-chain multiplication, merging stones.", code: ["for (int i=0;i<n;i++) dp[i][i]=0;", "for (int len=2; len<=n; len++)", "  for (int i=0; i+len-1<n; i++)", "    dp[i][j] = s[i]==s[j] ? inside", "             : 1 + min(dp[i+1][j], dp[i][j-1]);"], build: rangeDP },
    { title: "Bitmask subsets", lang: "C++", kind: "cells", use: "Encoding a set of ≤ ~20 items as an int — the state for bitmask DP (TSP, assignment).", code: ["// bit i = is item i in the set?", "for (int mask = 0; mask < (1<<n); mask++)", "  for (int i = 0; i < n; i++)", "    if (mask & (1<<i)) use(item[i]);"], build: bitmaskSubsets },
  ],
  "Graph Algorithms": [
    { title: "DFS traversal", lang: "C++", kind: "graph", use: "Connected components, cycle detection, flood fill, maze exploration.", code: ["void dfs(int u) {", "  visited[u] = true;", "  // process u", "  for (int v : adj[u])", "    if (!visited[v]) dfs(v);", "}"], build: dfsGraph },
    { title: "BFS on a grid", lang: "C++", kind: "grid", use: "Fewest-moves / shortest path in unweighted graphs and grid mazes.", code: ["q.push(src); dist[src] = 0;", "while (!q.empty()) {", "  cell = q.front(); q.pop();", "  for (nb : neighbours(cell))", "    if (!visited) { dist = d+1; q.push(nb); }", "}"], build: bfsGrid },
    { title: "Dijkstra (shortest path)", lang: "C++", kind: "graph", use: "Shortest path with non-negative weights — maps, networks, routing.", code: ["dist[src] = 0;", "priority_queue<...> pq;", "while (!pq.empty()) {", "  u = closest unsettled node;", "  for (auto [v, w] : adj[u])", "    if (dist[u]+w < dist[v])", "      dist[v] = dist[u] + w;", "}"], build: dijkstra },
    { title: "Bellman-Ford", lang: "C++", kind: "graph", use: "Shortest paths WITH negative edges, and detecting negative cycles.", code: ["dist[src] = 0;", "for (int i = 0; i < V-1; i++)", "  for (auto [u,v,w] : edges)", "    if (dist[u]+w < dist[v])", "      dist[v] = dist[u] + w;", "// a V-th pass that relaxes => neg cycle"], build: bellmanFord },
    { title: "Floyd-Warshall", lang: "C++", kind: "grid", use: "Shortest path between ALL pairs of nodes at once — great for small graphs.", code: ["for (int k = 0; k < n; k++)", "  for (int i = 0; i < n; i++)", "    for (int j = 0; j < n; j++)", "      d[i][j] = min(d[i][j],", "                    d[i][k] + d[k][j]);"], build: floydWarshall },
    { title: "Topological sort (Kahn)", lang: "C++", kind: "graph", use: "Ordering tasks with dependencies — build systems, course prerequisites; also detects cycles.", code: ["for edges: indeg[v]++;", "for (i) if (indeg[i]==0) q.push(i);", "while (!q.empty()) {", "  u = q.front(); q.pop();", "  order.push_back(u);", "  for (v : adj[u])", "    if (--indeg[v]==0) q.push(v);", "}", "// order.size()<n => cycle"], build: topoSort },
    { title: "Kruskal MST", lang: "C++", kind: "graph", use: "Cheapest way to connect everything — network design, clustering.", code: ["sort(edges by weight);", "for (auto [w,u,v] : edges)", "  if (find(u) != find(v)) {", "    unite(u, v);  cost += w;", "  }", "// skips edges that form cycles"], build: kruskal },
    { title: "Prim MST", lang: "C++", kind: "graph", use: "Same minimum spanning tree as Kruskal, grown from one node — better on dense graphs.", code: ["add node 0 to the tree;", "while (tree has < n nodes) {", "  pick cheapest edge to a new node;", "  add that node & edge;", "}"], build: prim },
    { title: "Union-Find (DSU)", lang: "C++", kind: "graph", use: "\"Are u and v connected?\" queries, Kruskal's MST, grouping items dynamically.", code: ["iota(par, par+n, 0);", "int find(x){ return par[x]==x ? x : par[x]=find(par[x]); }", "void unite(a,b){ par[find(a)] = find(b); }"], build: dsu },
  ],
  "Data Structures": [
    { title: "Segment tree — build", lang: "C++", kind: "tree", use: "Range queries — sum, min, max, gcd, xor — with updates between queries. Swap the merge (+ → min/max) to change the query.", code: ["void build(x, lx, rx) {", "  if (rx-lx==1) { seg[x]=a[lx]; return; }", "  build(2x+1, lx, m);", "  build(2x+2, m, rx);", "  seg[x] = seg[2x+1] + seg[2x+2];", "}"], build: segTree },
    { title: "Segment tree — range query", lang: "C++", kind: "tree", use: "Summing any range in O(log n) by combining a few covering nodes.", code: ["int query(l, r, x, lx, rx) {", "  if (no overlap) return 0;", "  if (fully inside) return seg[x];", "  return query(left) + query(right);", "}"], build: segQuery },
    { title: "Segment tree — point update", lang: "C++", kind: "tree", use: "Changing one element and fixing every affected node in O(log n).", code: ["void set(i, v, x, lx, rx) {", "  if (rx-lx==1) { seg[x]=v; return; }", "  if (i < m) set(i,v,left);", "  else       set(i,v,right);", "  seg[x] = seg[left] + seg[right];", "}"], build: segUpdate },
  ],
};
