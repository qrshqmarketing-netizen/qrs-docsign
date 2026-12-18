-- QRS Sign: the documents table and the private bucket for PDFs.
-- The app reaches Supabase only from its server with the secret key, so nothing here is open to the public:
-- row level security is on with no policies (anonymous and signed-in Supabase users get nothing), and the bucket is private.

create table if not exists public.docsign_documents (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists docsign_documents_updated_at on public.docsign_documents (updated_at desc);
alter table public.docsign_documents enable row level security;
revoke all on public.docsign_documents from anon, authenticated;

-- Private bucket for the uploaded originals and the signed PDFs (15 MB limit, PDFs only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('docsign', 'docsign', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;
