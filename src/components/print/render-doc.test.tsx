import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { JSONNode } from "@/lib/content";
import { RenderDoc } from "./render-doc";

const p = (...content: object[]) => ({ type: "paragraph", content });
const t = (text: string, marks?: object[]) => ({ type: "text", text, ...(marks && { marks }) });

describe("RenderDoc", () => {
  it("Gliederung: Bibelstellen und Minuten als Marken, Fettdruck bleibt", () => {
    const doc = {
      type: "doc",
      content: [{ type: "orderedList", content: [{ type: "listItem", content: [p(t("Joseph "), t("1Mo 50,20", [{ type: "bold" }]), t(" (6 Min.)"))] }] }],
    };
    const html = renderToStaticMarkup(<RenderDoc doc={doc as JSONNode} outline />);
    expect(html).toContain('class="manuscript outline-doc');
    expect(html).toContain('<span class="ref-pill"><strong>1Mo 50,20</strong></span>');
    expect(html).toContain('<span class="minutes-tag">(6 Min.)</span>');
  });

  it("Manuskript: Ziffern, Bibel-Block, Text wird maskiert, unsichere Links entfernt", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [t("Einleitung")] },
        { type: "heading", attrs: { level: 2 }, content: [t("Erster Punkt")] },
        { type: "bibleBlock", attrs: { reference: "Röm 8,28", translation: "Luther 1912" }, content: [p(t("Wir wissen <aber>"))] },
        p(t("Link", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])),
      ],
    };
    const html = renderToStaticMarkup(<RenderDoc doc={doc as JSONNode} />);
    expect(html).toContain("<h2><span>Einleitung</span></h2>");
    expect(html).toContain('<h2 data-num="I">');
    expect(html).toContain('data-reference="Röm 8,28"');
    expect(html).toContain("Wir wissen &lt;aber&gt;");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("minutes-tag");
  });
});
