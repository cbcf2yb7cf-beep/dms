import { Extension, mergeAttributes, Node, type CommandProps } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extensions";
import { findRefSpans } from "@/lib/bible/refs";
import { headingNumbers, minutesIn } from "@/lib/konzept";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockInsert: {
      /**
       * Fügt einen Bibel- oder Notiz-Block ein: um markierten Text herum, sonst anstelle eines
       * leeren Absatzes oder direkt nach dem aktuellen Absatz/der Überschrift. Cursor landet im Block.
       */
      insertBlock: (name: "bibleBlock" | "note", attrs?: Record<string, string>, text?: string) => ReturnType;
    };
  }
}

function insertBlock(name: "bibleBlock" | "note", attrs: Record<string, string> = {}, text = "") {
  return ({ state, tr, dispatch, commands }: CommandProps) => {
    const { selection, schema } = state;
    const type = schema.nodes[name];
    if (!type) return false;

    // Markierter Text ohne eigenen Verstext: den markierten Bereich einpacken.
    if (!selection.empty && !text.trim() && commands.wrapIn(name, attrs)) return true;

    const paragraphs = text
      .split(/\n\s*\n|\n/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => schema.nodes.paragraph.create(null, schema.text(t)));
    const node = type.create(attrs, paragraphs.length ? paragraphs : [schema.nodes.paragraph.create()]);

    const { $from } = selection;
    let from: number;
    let to: number;
    if ($from.depth === 0) {
      from = to = selection.from;
    } else {
      const block = $from.node(1); // oberster Block, in dem der Cursor steht
      const isEmptyParagraph = block.type.name === "paragraph" && block.content.size === 0;
      from = isEmptyParagraph ? $from.before(1) : $from.after(1);
      to = isEmptyParagraph ? $from.after(1) : from;
    }
    if (!dispatch) return true;
    tr.replaceWith(from, to, node);
    tr.setSelection(TextSelection.create(tr.doc, from + node.nodeSize - 2)); // Ende des letzten Absatzes im Block
    tr.scrollIntoView();
    return true;
  };
}

/** Bibelstelle: eingerückter Block mit Stellenangabe (oben) und Übersetzung (unten). */
export const BibleBlock = Node.create({
  name: "bibleBlock",
  group: "block",
  content: "paragraph+",
  defining: true,
  addAttributes() {
    return {
      reference: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-reference") ?? "",
        renderHTML: (attrs) => ({ "data-reference": attrs.reference }),
      },
      translation: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-translation") ?? "",
        renderHTML: (attrs) => ({ "data-translation": attrs.translation }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="bible"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "bible", class: "bible-block" }), 0];
  },
  addCommands() {
    return { insertBlock: (name, attrs, text) => insertBlock(name, attrs, text) };
  },
});

/** Persönliche Notiz – im Manuskript sichtbar, aber farblich abgesetzt (z. B. „nicht vorlesen“). */
export const Note = Node.create({
  name: "note",
  group: "block",
  content: "paragraph+",
  defining: true,
  parseHTML() {
    return [{ tag: 'aside[data-type="note"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-type": "note", class: "note-block" }), 0];
  },
});

/** Hauptüberschriften bekommen römische Ziffern (I, II …) – nur Anzeige, nicht im Text gespeichert. */
const HeadingNumbers = Extension.create({
  name: "headingNumbers",
  addProseMirrorPlugins() {
    const key = new PluginKey<DecorationSet>("headingNumbers");
    const build = (doc: PMNode) => {
      const heads: { pos: number; size: number; level: number; text: string }[] = [];
      doc.descendants((node, pos) => {
        if (node.type.name === "heading") heads.push({ pos, size: node.nodeSize, level: Number(node.attrs.level), text: node.textContent });
        return node.type.name !== "heading";
      });
      const nums = headingNumbers(heads);
      return DecorationSet.create(
        doc,
        heads.flatMap((h, i) => (nums[i] ? [Decoration.node(h.pos, h.pos + h.size, { "data-num": nums[i]!, class: "has-num" })] : [])),
      );
    };
    return [
      new Plugin({
        key,
        state: { init: (_, state) => build(state.doc), apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old) },
        props: { decorations: (state) => key.getState(state) ?? null },
      }),
    ];
  },
});

/** Gliederung: Bibelstellen als Marken, Minutenangaben am Zeilenende als Zeit-Marke. */
const OutlineMarks = Extension.create({
  name: "outlineMarks",
  addProseMirrorPlugins() {
    const key = new PluginKey<DecorationSet>("outlineMarks");
    const build = (doc: PMNode) => {
      const decos: Decoration[] = [];
      doc.descendants((node, pos) => {
        if (!node.isTextblock) return true;
        // Text des Absatzes mit Position je Zeichen (Zeilenumbrüche u. Ä. zählen nicht mit).
        let text = "";
        const at: number[] = [];
        node.forEach((child, offset) => {
          if (!child.isText) return;
          for (let i = 0; i < child.text!.length; i++) at.push(pos + 1 + offset + i);
          text += child.text;
        });
        if (!text) return false;
        const range = (from: number, to: number, cls: string) => {
          if (to > from) decos.push(Decoration.inline(at[from], at[to - 1] + 1, { class: cls }));
        };
        const min = minutesIn(text);
        if (min) {
          const start = min.index + (text.slice(min.index).length - text.slice(min.index).trimStart().length);
          range(start, text.trimEnd().length, "minutes-tag");
        }
        for (const span of findRefSpans(text)) if (!min || span.end <= min.index) range(span.start, span.end, "ref-pill");
        return false;
      });
      return DecorationSet.create(doc, decos);
    };
    return [
      new Plugin({
        key,
        state: { init: (_, state) => build(state.doc), apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old) },
        props: { decorations: (state) => key.getState(state) ?? null },
      }),
    ];
  },
});

function makeExtensions(placeholder: string) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      code: false,
      codeBlock: false,
      link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
    }),
    Highlight,
    BibleBlock,
    Note,
    Placeholder.configure({
      placeholder: ({ node }) => (node.type.name === "heading" ? "Überschrift" : placeholder),
    }),
  ];
}

export const extensions = [...makeExtensions("Schreiben … (Überschriften erscheinen links)"), HeadingNumbers];

/** Eigene Gliederung: gleiche Bausteine wie das Manuskript, anderer Hinweistext. */
export const outlineExtensions = [
  ...makeExtensions("Gliederung … „1. “ startet eine Liste, Tab rückt ein, „(6 Min.)“ am Ende = Zeitangabe"),
  OutlineMarks,
];
