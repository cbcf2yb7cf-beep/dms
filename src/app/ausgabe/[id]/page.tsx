import { notFound } from "next/navigation";
import { PrintView } from "@/components/print/print-view";
import { bibleAvailable, DEFAULT_TRANSLATION, textForRef, translations } from "@/lib/bible/db";
import { formatRef, parseRef } from "@/lib/bible/refs";
import { EMPTY_DOC, hasText, type JSONNode } from "@/lib/content";
import { TYPE_LABELS } from "@/lib/doc-meta";
import { getDocument } from "@/lib/documents";
import { formatDay } from "@/lib/format";
import { requireUser } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const doc = getDocument((await params).id);
  return { title: doc?.title || "Ohne Titel" };
}

/** Drucken & PDF: Manuskript und/oder Gliederung als gesetzte Seiten (A4/A5). */
export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const doc = getDocument((await params).id);
  if (!doc || doc.deletedAt) notFound();

  const content = JSON.parse(doc.contentJson) as JSONNode;
  const outline = doc.outlineJson ? (JSON.parse(doc.outlineJson) as JSONNode) : EMPTY_DOC;
  const main = doc.mainRef.trim() ? parseRef(doc.mainRef) : undefined;

  // Haupttext für den Kanzelzettel (falls die Bibeldaten da sind).
  let mainText: { ref: string; text: string; translation: string } | null = null;
  if (main && bibleAvailable()) {
    try {
      const text = textForRef(DEFAULT_TRANSLATION, main);
      const tr = translations().find((t) => t.id === DEFAULT_TRANSLATION);
      if (text) mainText = { ref: formatRef(main, "name"), text, translation: tr?.short ?? tr?.name ?? "" };
    } catch {
      mainText = null;
    }
  }

  return (
    <PrintView
      doc={{
        id: doc.id,
        title: doc.title || "Ohne Titel",
        typeLabel: TYPE_LABELS[doc.type],
        date: formatDay(doc.heldOn, true),
        place: doc.place,
        occasion: doc.occasion,
        series: doc.series,
        mainRef: main ? formatRef(main, "name") : doc.mainRef.trim(),
        coreMessage: doc.coreMessage,
        goal: doc.goal,
        content,
        outline,
        hasManuscript: hasText(content),
        hasOutline: hasText(outline),
        mainText,
      }}
    />
  );
}
