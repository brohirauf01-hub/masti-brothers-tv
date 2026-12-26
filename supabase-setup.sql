-- Run in Supabase Dashboard > SQL Editor.
-- Create the first admin user in Authentication > Users, then copy that user's UUID
-- into public.admin_users below using the SQL statement in README.txt.
create table if not exists public.videos (
  id uuid primary key,
  title text not null,
  description text default '',
  category text not null check (category in ('Videos','Shorts')),
  video_url text,
  youtube_id text,
  thumbnail_url text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  constraint videos_source_check check (
    (video_url is not null and youtube_id is null) or
    (video_url is null and youtube_id is not null)
  )
);
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.videos enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "Public can read published videos" on public.videos;
create policy "Public can read published videos" on public.videos
for select using (published = true);

drop policy if exists "Signed-in admins can read all videos" on public.videos;
create policy "Signed-in admins can read all videos" on public.videos
for select to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Signed-in admins can insert videos" on public.videos;
create policy "Signed-in admins can insert videos" on public.videos
for insert to authenticated with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Signed-in admins can update videos" on public.videos;
create policy "Signed-in admins can update videos" on public.videos
for update to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
) with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Signed-in admins can delete videos" on public.videos;
create policy "Signed-in admins can delete videos" on public.videos
for delete to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mbtv-media', 'mbtv-media', true, 104857600, array['video/mp4','video/webm','video/quicktime','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 104857600;

drop policy if exists "Public can view Masti media" on storage.objects;
create policy "Public can view Masti media" on storage.objects
for select using (bucket_id = 'mbtv-media');
drop policy if exists "Signed-in admins can upload Masti media" on storage.objects;
create policy "Signed-in admins can upload Masti media" on storage.objects
for insert to authenticated with check (
  bucket_id = 'mbtv-media' and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Signed-in admins can update Masti media" on storage.objects;
create policy "Signed-in admins can update Masti media" on storage.objects
for update to authenticated using (
  bucket_id = 'mbtv-media' and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
) with check (
  bucket_id = 'mbtv-media' and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Signed-in admins can delete Masti media" on storage.objects;
create policy "Signed-in admins can delete Masti media" on storage.objects
for delete to authenticated using (
  bucket_id = 'mbtv-media' and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
