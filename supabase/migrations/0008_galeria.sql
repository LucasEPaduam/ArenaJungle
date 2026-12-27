-- Arena Jungle — 0008: galeria de álbuns
-- Aplique no SQL Editor do Supabase DEPOIS do 0007 (e depois de fazer o backup). Pode ser executado mais de uma vez. Só acrescenta.
-- Enquanto não for aplicada, o site continua igual: a seção de fotos não aparece e só a tela "Galeria" do admin mostra um aviso.
-- O app grava SOMENTE pelo servidor (service_role). RLS ligado e sem políticas, como nas demais tabelas.
-- Bucket "galeria": LEITURA PÚBLICA por link (inclusive de álbum ainda não publicado, se alguém tiver o endereço exato);
-- sem políticas em storage.objects, a chave pública não lista, não envia, não altera e não apaga arquivos.

begin;

create table if not exists albums (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> '' and char_length(name) <= 80),
  event_date date not null,
  published boolean not null default false,
  -- foto escolhida como capa; nulo ou foto já excluída = a primeira (sem chave estrangeira, de propósito)
  cover_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references albums (id) on delete cascade,
  path text not null unique,
  thumb_path text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists photos_album on photos (album_id, created_at);

alter table albums enable row level security;
alter table photos enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('galeria', 'galeria', true, 1048576, array['image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

commit;
