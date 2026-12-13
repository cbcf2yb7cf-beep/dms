import { describe, expect, it } from "vitest";
import { headingNumbers, minutesIn, speakingMinutes, toRoman, totalMinutes } from "./konzept";

describe("konzept", () => {
  it("römische Ziffern", () => {
    expect([1, 2, 3, 4, 9, 14].map(toRoman)).toEqual(["I", "II", "III", "IV", "IX", "XIV"]);
  });

  it("nummeriert Hauptpunkte, aber nicht Einleitung/Schluss/Unterpunkte", () => {
    const items = [
      { level: 2, text: "Einleitung" },
      { level: 2, text: "Wir wissen es" },
      { level: 3, text: "Joseph" },
      { level: 2, text: "Alle Dinge" },
      { level: 2, text: "" },
      { level: 2, text: "Schluss und Gebet" },
    ];
    expect(headingNumbers(items)).toEqual([null, "I", null, "II", null, null]);
  });

  it("erkennt Minutenangaben am Zeilenende", () => {
    expect(minutesIn("Wir wissen es (6 Min.)")).toEqual({ minutes: 6, index: 13 });
    expect(minutesIn("Alle Dinge – 7 Min")?.minutes).toBe(7);
    expect(minutesIn("Schluss 3′")?.minutes).toBe(3);
    expect(minutesIn("Schluss ca. 4 Minuten")?.minutes).toBe(4);
    expect(minutesIn("Psalm 23")).toBeNull();
    expect(minutesIn("5 Min")).toBeNull(); // nur Angabe, kein Punkt
  });

  it("summiert nur die oberste Ebene", () => {
    const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
    const doc = {
      type: "doc",
      content: [
        p("Einleitung 3 Min."),
        {
          type: "orderedList",
          content: [
            { type: "listItem", content: [p("Erster Punkt (6 Min.)"), { type: "bulletList", content: [{ type: "listItem", content: [p("Unterpunkt 2 Min")] }] }] },
            { type: "listItem", content: [p("Zweiter Punkt (7 Min.)")] },
          ],
        },
      ],
    };
    expect(totalMinutes(doc)).toBe(16);
    expect(totalMinutes(null)).toBe(0);
  });

  it("Sprechzeit", () => {
    expect(speakingMinutes(0)).toBe(0);
    expect(speakingMinutes(50)).toBe(1);
    expect(speakingMinutes(1840)).toBe(14);
  });
});
