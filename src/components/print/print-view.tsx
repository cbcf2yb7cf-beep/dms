"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import type { JSONNode } from "@/lib/content";
import { totalMinutes } from "@/lib/konzept";
import { RenderDoc } from "./render-doc";

export type PrintDoc = {
  id: string;
  title: string;
  typeLabel: string;
  date: string;
  place: string;
  occasion: string;
  series: string;
  mainRef: string;
  coreMessage: string;
  goal: string;
  content: JSONNode;
  outline: JSONNode;
  hasManuscript: boolean;
  hasOutline: boolean;
  mainText: { ref: string; text: string; translation: string } | null;
};

type Options = {
  inhalt: "manuskript" | "gliederung" | "beides";
  papier: "a4" | "a5";
  schrift: "normal" | "kanzel";
  notizen: boolean;
  rand: boolean;
  haupttext: boolean;
};

const DEFAULTS: Options = { inhalt: "manuskript", papier: "a4", schrift: "normal", notizen: false, rand: false, haupttext: true };
const STORAGE = "dms-druck";

/** Seitenränder in mm: oben, rechts, unten, links. */
const MARGINS = { a4: [20, 22, 20, 22], a5: [13, 14, 14, 14] } as const;
const SIZES = { a4: { normal: "12pt", kanzel: "15pt" }, a5: { normal: "10.5pt", kanzel: "13pt" } } as const;
const PAPER_MM = { a4: 210, a5: 148 } as const;

/** Text sicher als CSS-Zeichenkette (für die Kopfzeile in @page). */
const cssString = (s: string) => `"${s.replace(/[\\"]/g, "\\$&").replace(/[\n\r]+/g, " ")}"`;

export function PrintView({ doc }: { doc: PrintDoc }) {
  const [o, setO] = useState<Options>(() => ({ ...DEFAULTS, inhalt: doc.hasManuscript ? "manuskript" : "gliederung" }));
  const [loaded, setLoaded] = useState(false);

  // Letzte Einstellungen merken (erst nach dem Laden lesen – sonst weicht das Server-HTML ab).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null") as Partial<Options> | null;
      if (saved) setO((cur) => ({ ...cur, ...saved }));
    } catch {
      /* egal */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(o));
  }, [o, loaded]);

  const set = <K extends keyof Options>(key: K, value: Options[K]) => setO((cur) => ({ ...cur, [key]: value }));

  const showOutline = o.inhalt !== "manuskript";
  const showManuscript = o.inhalt !== "gliederung";
  const [mt, mr, mb, ml] = MARGINS[o.papier];
  const right = mr + (o.rand ? 35 : 0);
  const size = SIZES[o.papier][o.schrift];
  const leading = o.schrift === "kanzel" ? "1.75" : "1.6";
  const minutes = totalMinutes(doc.outline);
  const metaLine = [doc.mainRef, doc.series && `Reihe ${doc.series}`, doc.occasion].filter(Boolean).join(" · ");
  const eyebrow = [doc.typeLabel, doc.date, doc.place].filter(Boolean).join(" · ");
  const running = [doc.title, doc.mainRef].filter(Boolean).join(" · ");

  const pageCss = `
@page { size: ${o.papier.toUpperCase()}; margin: ${mt}mm ${right}mm ${mb}mm ${ml}mm;
  @top-left { content: ${cssString(running)}; font: 7.5pt Inter, sans-serif; color: #5f574d; letter-spacing: .06em; }
  @bottom-center { content: counter(page) " / " counter(pages); font: 8pt Inter, sans-serif; color: #5f574d; }
}
@page :first { @top-left { content: none; } }
@media print {
  html, body { background: #fff !important; }
  .print-sheet { width: auto !important; padding: 0 !important; box-shadow: none !important; margin: 0 !important; }
}`;

  return (
    <div className="flex min-h-dvh flex-wrap bg-bg print:block print:bg-white">
      <style>{pageCss}</style>

      <aside aria-label="Druckeinstellungen" className="flex w-full flex-col gap-6 border-border px-6 py-6 md:sticky md:top-0 md:h-dvh md:w-[340px] md:overflow-y-auto md:border-r print:hidden">
        <Link href={`/archiv/${doc.id}`} className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden="true" /> Zurück zum Editor
        </Link>
        <div>
          <h1 className="font-serif text-[28px] leading-tight font-semibold">Drucken &amp; PDF</h1>
          <p className="mt-1 text-sm text-muted">{doc.title}</p>
        </div>

        <Segment
          label="Inhalt"
          value={o.inhalt}
          onChange={(v) => set("inhalt", v)}
          options={[["manuskript", "Manuskript"], ["gliederung", "Gliederung"], ["beides", "Beides"]]}
        />
        <Segment label="Papier" value={o.papier} onChange={(v) => set("papier", v)} options={[["a4", "A4"], ["a5", "A5"]]} hint="A5 passt in die Bibel und aufs Kanzelpult." />
        <Segment label="Schrift" value={o.schrift} onChange={(v) => set("schrift", v)} options={[["normal", "Normal"], ["kanzel", "Kanzel (groß)"]]} />

        <fieldset className="flex flex-col">
          <legend className="eyebrow mb-1">Extras</legend>
          {showManuscript && <Check label="Notizen mitdrucken" checked={o.notizen} onChange={(v) => set("notizen", v)} />}
          <Check label="Breiter Rand für Handnotizen" checked={o.rand} onChange={(v) => set("rand", v)} />
          {showOutline && doc.mainText && <Check label="Haupttext unter die Gliederung" checked={o.haupttext} onChange={(v) => set("haupttext", v)} />}
        </fieldset>

        {((showManuscript && !doc.hasManuscript) || (showOutline && !doc.hasOutline)) && (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-ink-2">
            {showOutline && !doc.hasOutline ? "Die Gliederung ist noch leer." : "Das Manuskript ist noch leer."}
          </p>
        )}

        <div className="mt-auto flex flex-col gap-2.5">
          <p className="text-xs leading-relaxed text-muted">Seitenumbrüche, Kopfzeile und Seitenzahlen entstehen beim Drucken. Im Druckfenster „Als PDF sichern“ wählen.</p>
          <button type="button" onClick={() => window.print()} className="btn-accent min-h-12">
            <Printer className="size-4" aria-hidden="true" /> Drucken / als PDF sichern
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-[999_1_560px] justify-center overflow-x-auto bg-surface-2 px-6 py-10 print:block print:overflow-visible print:bg-white print:p-0">
        <div
          className={`print-sheet print-doc h-fit shrink-0 bg-white shadow-[0_2px_6px_rgba(42,37,32,.08),0_20px_50px_rgba(42,37,32,.12)] ${o.notizen ? "with-notes" : ""}`}
          style={{
            width: `${PAPER_MM[o.papier]}mm`,
            padding: `${mt}mm ${right}mm ${mb}mm ${ml}mm`,
            ["--print-size" as string]: size,
            ["--print-leading" as string]: leading,
          }}
        >
          {/* Kopf: wie ein Titelblatt */}
          <header>
            {eyebrow && <p className="text-[8pt] font-semibold tracking-[0.12em] text-[var(--accent)] uppercase">{eyebrow}</p>}
            <h1 className="mt-2 font-serif text-[22pt] leading-[1.15] font-semibold text-balance" style={o.papier === "a5" ? { fontSize: "17pt" } : undefined}>
              {doc.title}
            </h1>
            {metaLine && (
              <p className="mt-2.5 flex items-center gap-3 text-[9pt] text-[var(--ink-2)]">
                <span className="h-0.5 w-8 shrink-0 bg-[var(--accent)]" aria-hidden="true" />
                {metaLine}
              </p>
            )}
          </header>

          {showOutline && (
            <section className="mt-[7mm]">
              {(doc.coreMessage || doc.goal) && (
                <dl className="mb-[5mm] grid grid-cols-[22mm_minmax(0,1fr)] gap-x-[4mm] gap-y-[2mm] border-y border-[var(--border)] py-[3.5mm]">
                  {doc.coreMessage && (
                    <>
                      <dt className="pt-[0.5mm] text-[7.5pt] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">Kernsatz</dt>
                      <dd className="font-serif leading-snug italic" style={{ fontSize: `calc(${size} * 1.15)` }}>{doc.coreMessage}</dd>
                    </>
                  )}
                  {doc.goal && (
                    <>
                      <dt className="text-[7.5pt] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">Ziel</dt>
                      <dd className="text-[9.5pt] text-[var(--ink-2)]">{doc.goal}</dd>
                    </>
                  )}
                </dl>
              )}
              <RenderDoc doc={doc.outline} outline />
              {minutes > 0 && <p className="mt-[3mm] text-right text-[8pt] text-[var(--muted)]">gesamt ca. {minutes} Min.</p>}
              {o.haupttext && doc.mainText && (
                <figure className="mt-[6mm] break-inside-avoid border-y border-[#c9b98f] py-[3mm]">
                  <figcaption className="text-[7.5pt] font-semibold tracking-[0.12em] text-[var(--accent)] uppercase">
                    {doc.mainText.ref}
                    {doc.mainText.translation && <span className="font-normal tracking-normal normal-case text-[var(--muted)]"> · {doc.mainText.translation}</span>}
                  </figcaption>
                  <blockquote className="mt-[1.5mm] font-serif leading-normal italic" style={{ fontSize: `calc(${size} * 0.95)` }}>{doc.mainText.text}</blockquote>
                </figure>
              )}
            </section>
          )}

          {showManuscript && (
            <section className={showOutline ? "mt-[8mm] break-before-page" : "mt-[8mm]"}>
              {showOutline && <p className="mb-[5mm] text-[8pt] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase print:hidden">Manuskript · neue Seite</p>}
              <RenderDoc doc={doc.content} />
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function Segment<T extends string>({ label, value, options, onChange, hint }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="eyebrow" id={`seg-${label}`}>{label}</span>
      <div role="group" aria-labelledby={`seg-${label}`} className="grid gap-1 rounded-xl border border-border bg-surface p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`min-h-10 rounded-lg px-2 text-sm ${value === v ? "bg-accent-soft font-semibold text-ink" : "text-ink-2 hover:bg-surface-2"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-[18px] accent-[var(--accent)]" />
      {label}
    </label>
  );
}
