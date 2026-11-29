-- Eigene Gliederung je Dokument (getrennt vom Manuskript), als Tiptap-JSON.
-- '' = noch keine Gliederung. outline_text dient der Volltextsuche.
ALTER TABLE documents ADD COLUMN outline_json TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN outline_text TEXT NOT NULL DEFAULT '';
-- Versionen sichern die Gliederung mit ('' = Version von vor dieser Funktion).
ALTER TABLE document_versions ADD COLUMN outline_json TEXT NOT NULL DEFAULT '';
