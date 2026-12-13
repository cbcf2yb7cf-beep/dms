-- Konzept einer Predigt: Kernsatz (ein Satz, worum es geht) und Ziel (was die Hörer mitnehmen).
ALTER TABLE documents ADD COLUMN core_message TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN goal TEXT NOT NULL DEFAULT '';
