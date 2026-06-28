-- ============================================================================
-- 12_rag_knowledge.sql
-- Module 33: AI Hospital Knowledge Base (RAG). Each hospital uploads policy
-- documents; we chunk + embed them so the AI answers ONLY from that hospital's
-- material. Uses pgvector. text-embedding-004 returns 768-dim vectors.
-- ============================================================================

create table if not exists kb_documents (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  title       text not null,
  category    text,                 -- policy, insurance_rules, lab_instructions, floor_map...
  storage_path text,
  source_text text,
  created_at  timestamptz default now()
);

create table if not exists kb_chunks (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  document_id uuid not null references kb_documents(id) on delete cascade,
  chunk_index int not null,
  content     text not null,
  embedding   vector(768),
  created_at  timestamptz default now()
);
-- Approximate nearest-neighbour index for fast semantic search.
create index if not exists idx_kb_chunks_embedding
  on kb_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index if not exists idx_kb_chunks_hospital on kb_chunks(hospital_id);

-- Semantic search scoped to a single hospital (tenant isolation enforced here
-- AND by RLS). Returns the most relevant chunks for a query embedding.
create or replace function public.match_kb_chunks(
  p_hospital uuid,
  p_query_embedding vector(768),
  p_match_count int default 6
)
returns table (id uuid, content text, similarity float)
language sql stable as $$
  select c.id, c.content,
         1 - (c.embedding <=> p_query_embedding) as similarity
  from kb_chunks c
  where c.hospital_id = p_hospital
  order by c.embedding <=> p_query_embedding
  limit p_match_count;
$$;
