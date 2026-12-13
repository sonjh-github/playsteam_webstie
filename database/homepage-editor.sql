-- LMS backend only. Browser roles retain read-only access.
create table homepage.article_revisions (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  frontmatter jsonb not null,
  body_markdown text not null,
  raw_content text not null,
  source_sha256 text not null,
  edited_by uuid not null,
  saved_at timestamptz not null default now()
);
alter table homepage.article_revisions enable row level security;
revoke all on homepage.article_revisions from public, anon, authenticated;
grant select, insert on homepage.article_revisions to service_role;
create index article_revisions_slug_saved_at on homepage.article_revisions(slug, saved_at desc);

create function public.homepage_editor_articles()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', slug, 'frontmatter', frontmatter, 'version', source_sha256
  ) order by date desc, slug), '[]'::jsonb)
  from homepage.articles where published is true;
$$;

create function public.homepage_editor_save(
  p_slug text, p_patch jsonb, p_version text, p_actor uuid, p_media jsonb default '[]'
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  old homepage.articles%rowtype;
  fm jsonb;
  raw text;
  hash text;
  media jsonb;
  bytes bytea;
begin
  if not exists (select 1 from public."EDITOR" where id=p_actor and "authContent" is true) then
    raise sqlstate '42501' using message='콘텐츠 관리 권한이 없습니다.';
  end if;
  if p_slug is null or p_slug !~ '^[[:alnum:]][[:alnum:]._-]{0,159}$'
     or jsonb_typeof(p_patch) is distinct from 'object'
     or p_patch - array['title','summary','category','region','date','when','corner','issue','card','block'] <> '{}'::jsonb
     or nullif(btrim(p_patch->>'title'),'') is null
     or jsonb_typeof(p_media) is distinct from 'array' or jsonb_array_length(p_media)>3 then
    raise sqlstate '22023' using message='올바른 글 내용을 입력해 주세요.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('homepage:' || p_slug,0));
  select * into old from homepage.articles where slug=p_slug for update;
  if found then
    if old.published is not true then raise sqlstate '42501' using message='수정할 수 없는 원본입니다.'; end if;
    if p_version is distinct from old.source_sha256 then
      raise sqlstate '40001' using message='다른 선생님이 수정한 글입니다. 목록에서 다시 열어 주세요.';
    end if;
    insert into homepage.article_revisions(slug,frontmatter,body_markdown,raw_content,source_sha256,edited_by)
    values(old.slug,old.frontmatter,old.body_markdown,old.raw_content,old.source_sha256,p_actor);
  elsif p_version is not null then
    raise sqlstate '40001' using message='원본 글을 찾을 수 없습니다. 목록을 새로고침해 주세요.';
  end if;
  fm := coalesce(old.frontmatter, '{"published":true}'::jsonb) || p_patch;
  -- Preserve metadata the editor does not own, including legacy block options.
  fm := jsonb_set(fm,'{block}',coalesce(old.frontmatter->'block','{}') || (p_patch->'block'));
  for media in select value from jsonb_array_elements(p_media) loop
    if media->>'path' !~ '^/assets/uploads/[a-f0-9-]{36}\.(webp|jpg|png)$'
       or media->>'mime' not in ('image/webp','image/jpeg','image/png') then
      raise sqlstate '22023' using message='지원하지 않는 이미지입니다.';
    end if;
    bytes := decode(media->>'base64','base64');
    if octet_length(bytes) not between 1 and 1572864 then
      raise sqlstate '22023' using message='이미지 크기가 너무 큽니다.';
    end if;
    insert into homepage.media_assets(source_path,public_path,mime_type,byte_size,content,source_commit,source_sha256)
    values('src' || (media->>'path'),media->>'path',media->>'mime',octet_length(bytes),bytes,'homepage-editor',encode(sha256(bytes),'hex'));
  end loop;
  if exists (select 1 from jsonb_array_elements(fm->'block'->'photos') p
    where not exists (select 1 from homepage.media_assets m where m.public_path=p->>'src')) then
    raise sqlstate '22023' using message='사진을 다시 선택해 주세요.';
  end if;
  raw := E'---\n' || fm::text || E'\n---\n' || coalesce(old.body_markdown,'');
  hash := encode(sha256(convert_to(raw,'UTF8')),'hex');
  insert into homepage.articles(slug,source_path,frontmatter,body_markdown,raw_content,source_commit,source_sha256)
  values(p_slug,'src/playsteam/articles/' || p_slug || '.md',fm,coalesce(old.body_markdown,''),raw,'homepage-editor',hash)
  on conflict(slug) do update set frontmatter=excluded.frontmatter, raw_content=excluded.raw_content,
    source_sha256=excluded.source_sha256;
  return jsonb_build_object('slug',p_slug,'frontmatter',fm,'version',hash);
end;
$$;

revoke all on function public.homepage_editor_articles() from public, anon, authenticated;
revoke all on function public.homepage_editor_save(text,jsonb,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.homepage_editor_articles() to service_role;
grant execute on function public.homepage_editor_save(text,jsonb,text,uuid,jsonb) to service_role;
