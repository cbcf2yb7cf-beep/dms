// Konzept einer Predigt: Nummerierung der Hauptpunkte, Minuten je Punkt, Sprechzeit.
// Ohne Editor nutzbar (Server, Druck, Tests).

import type { JSONNode } from "./content";

/** Überschriften, die den Rahmen bilden und keine Ziffer bekommen. */
const FRAME = /^\s*(einleitung|einstieg|eingang|hinführung|vorwort|schluss|abschluss|zusammenfassung|anwendung|ausblick|gebet|lied|segen|amen)\b/i;

export const isFrameHeading = (text: string) => FRAME.test(text);

export function toRoman(n: number): string {
  const map: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

/**
 * Ziffern für Überschriften (gleiche Reihenfolge wie die Eingabe): Hauptüberschriften (Ebene 2)
 * bekommen I, II, III … – außer Rahmen-Überschriften wie „Einleitung“ oder „Schluss“.
 */
export function headingNumbers(items: { level: number; text: string }[]): (string | null)[] {
  let n = 0;
  return items.map((h) => (h.level === 2 && h.text.trim() && !isFrameHeading(h.text) ? toRoman(++n) : null));
}

/** „… (6 Min.)“, „… – 6 Min“, „… 6′“ am Zeilenende. */
const MINUTES = /[\s(\[–—-]*(?:ca\.?\s*)?(\d{1,3})\s*(?:min(?:uten|\.)?|′|')[)\]]?\s*$/i;

/** Minutenangabe am Ende eines Gliederungspunkts. index = Beginn der Angabe im Text. */
export function minutesIn(text: string): { minutes: number; index: number } | null {
  const m = MINUTES.exec(text);
  if (!m || m.index === 0) return null;
  const minutes = Number(m[1]);
  return minutes > 0 ? { minutes, index: m.index } : null;
}

const textOf = (node: JSONNode | undefined): string => (node?.content ?? []).map((c) => c.text ?? "").join("");

/** Oberste Ebene der Gliederung: Absätze, Überschriften und Punkte der obersten Liste(n). */
function topLines(doc: JSONNode): string[] {
  const out: string[] = [];
  for (const block of doc.content ?? []) {
    if (block.type === "orderedList" || block.type === "bulletList") {
      for (const item of block.content ?? []) out.push(textOf(item.content?.[0]));
    } else if (block.type === "paragraph" || block.type === "heading") out.push(textOf(block));
  }
  return out;
}

/** Summe der Minuten auf der obersten Ebene der Gliederung (Unterpunkte zählen nicht doppelt). */
export function totalMinutes(doc: JSONNode | null | undefined): number {
  if (!doc) return 0;
  return topLines(doc).reduce((sum, line) => sum + (minutesIn(line)?.minutes ?? 0), 0);
}

/** Geschätzte Sprechzeit für frei gehaltene Predigten (~130 Wörter pro Minute). */
export const speakingMinutes = (words: number) => (words > 0 ? Math.max(1, Math.round(words / 130)) : 0);
