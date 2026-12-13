// Tiptap-JSON → React (ohne Editor), für Druck und PDF. React maskiert allen Text.

import type { ReactNode } from "react";
import type { JSONNode } from "@/lib/content";
import { findRefSpans } from "@/lib/bible/refs";
import { headingNumbers, minutesIn } from "@/lib/konzept";

type Range = { start: number; end: number; cls: string };
type Ctx = { outline: boolean; numbers: (string | null)[]; heading: number };

const safeHref = (href: unknown) => (typeof href === "string" && /^(https?:|mailto:)/i.test(href) ? href : undefined);

function withMarks(text: string, marks: JSONNode["marks"], key: string): ReactNode {
  let out: ReactNode = text;
  for (const m of marks ?? []) {
    if (m.type === "bold") out = <strong key={key}>{out}</strong>;
    else if (m.type === "italic") out = <em key={key}>{out}</em>;
    else if (m.type === "underline") out = <u key={key}>{out}</u>;
    else if (m.type === "strike") out = <s key={key}>{out}</s>;
    else if (m.type === "highlight") out = <mark key={key}>{out}</mark>;
    else if (m.type === "link") out = <a key={key} href={safeHref(m.attrs?.href)}>{out}</a>;
  }
  return out;
}

/** Inhalt eines Absatzes; Bereiche (Bibelstellen, Minuten) werden als <span class> hervorgehoben. */
function inline(children: JSONNode[] | undefined, ranges: Range[]): ReactNode[] {
  const out: ReactNode[] = [];
  let offset = 0;
  (children ?? []).forEach((c, i) => {
    if (c.type === "hardBreak") {
      out.push(<br key={`b${i}`} />);
      return;
    }
    if (c.type !== "text" || !c.text) return;
    const text = c.text;
    const from = offset;
    offset += text.length;
    // Schnittstellen innerhalb dieses Textstücks
    const cuts = new Set([0, text.length]);
    for (const r of ranges) for (const p of [r.start - from, r.end - from]) if (p > 0 && p < text.length) cuts.add(p);
    const points = [...cuts].sort((a, b) => a - b);
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k];
      const part = text.slice(a, points[k + 1]);
      const key = `${i}-${a}`;
      const hit = ranges.find((r) => r.start <= from + a && from + a < r.end);
      const marked = withMarks(part, c.marks, `m${key}`);
      out.push(hit ? <span key={key} className={hit.cls}>{marked}</span> : <span key={key}>{marked}</span>);
    }
  });
  return out;
}

function rangesFor(node: JSONNode, ctx: Ctx): Range[] {
  if (!ctx.outline) return [];
  const text = (node.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
  const ranges: Range[] = [];
  const min = minutesIn(text);
  if (min) {
    const lead = text.slice(min.index).length - text.slice(min.index).trimStart().length;
    ranges.push({ start: min.index + lead, end: text.trimEnd().length, cls: "minutes-tag" });
  }
  for (const s of findRefSpans(text)) if (!min || s.end <= min.index) ranges.push({ ...s, cls: "ref-pill" });
  return ranges;
}

function block(node: JSONNode, key: string, ctx: Ctx): ReactNode {
  const kids = () => (node.content ?? []).map((c, i) => block(c, `${key}.${i}`, ctx));
  switch (node.type) {
    case "paragraph":
      return <p key={key}>{inline(node.content, rangesFor(node, ctx))}</p>;
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      const num = ctx.numbers[ctx.heading++] ?? undefined;
      const content = inline(node.content, rangesFor(node, ctx));
      if (level === 2) return <h2 key={key} data-num={num}>{content}</h2>;
      if (level === 3) return <h3 key={key}>{content}</h3>;
      return <h4 key={key}>{content}</h4>;
    }
    case "bulletList":
      return <ul key={key}>{kids()}</ul>;
    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return <ol key={key} start={start !== 1 ? start : undefined}>{kids()}</ol>;
    }
    case "listItem":
      return <li key={key}>{kids()}</li>;
    case "blockquote":
      return <blockquote key={key}>{kids()}</blockquote>;
    case "bibleBlock":
      return (
        <div key={key} className="bible-block" data-type="bible" data-reference={String(node.attrs?.reference ?? "")} data-translation={String(node.attrs?.translation ?? "")}>
          {kids()}
        </div>
      );
    case "note":
      return <aside key={key} className="note-block" data-type="note">{kids()}</aside>;
    case "horizontalRule":
      return <hr key={key} />;
    default:
      return node.content ? <div key={key}>{kids()}</div> : null;
  }
}

/** Manuskript oder Gliederung als statisches HTML in den Klassen des Editors. */
export function RenderDoc({ doc, outline = false, className = "" }: { doc: JSONNode; outline?: boolean; className?: string }) {
  const heads: { level: number; text: string }[] = [];
  const walk = (n: JSONNode) => {
    if (n.type === "heading") heads.push({ level: Number(n.attrs?.level ?? 2), text: (n.content ?? []).map((c) => c.text ?? "").join("") });
    else n.content?.forEach(walk);
  };
  walk(doc);
  const ctx: Ctx = { outline, numbers: outline ? [] : headingNumbers(heads), heading: 0 };
  return <div className={`manuscript ${outline ? "outline-doc" : ""} ${className}`}>{(doc.content ?? []).map((c, i) => block(c, String(i), ctx))}</div>;
}
