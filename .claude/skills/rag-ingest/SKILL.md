---
name: rag-ingest
description: Ingest a hospital's documents into the RAG knowledge base — chunk text, embed with Gemini text-embedding-004, and insert into kb_documents/kb_chunks for a given hospital_id. Use when asked to add hospital policies/FAQs/floor maps to the AI knowledge base (Module 33).
---

# Ingest documents into the hospital RAG knowledge base

Goal: make the chatbot answer hospital-specific questions ONLY from that
hospital's material (`match_kb_chunks` is tenant-scoped).

## Steps
1. Insert a row into `kb_documents` (`hospital_id`, `title`, `category`,
   optional `storage_path`, `source_text`).
2. Chunk `source_text` (~500–800 tokens, ~100 overlap).
3. For each chunk: `embed(chunk)` via `src/lib/ai/gemini.ts` → 768-dim vector.
4. Insert into `kb_chunks` (`hospital_id`, `document_id`, `chunk_index`,
   `content`, `embedding`).
5. Verify: call `match_kb_chunks(hospital, embed("some question"), 6)` and
   confirm relevant chunks return.

## Notes
- Embedding dim MUST be 768 (matches `vector(768)` + `text-embedding-004`).
- Re-embed if you change chunking; clear old `kb_chunks` for that document first.
- Build this as a server route/script using `createAdminClient()` for bulk insert
  (service-role), since ingestion is a trusted operation.
