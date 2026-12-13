-- Same public content as homepage_snapshot, without downloading all images per page.
create function public.homepage_content() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'settings', (select jsonb_object_agg(name,data) from homepage.data_files
      where name in ('audiences','boxes','home','programs','site','trends')),
    'articles', (select coalesce(jsonb_agg(jsonb_build_object('slug',slug,'frontmatter',frontmatter)
      order by frontmatter->>'date' desc,slug),'[]'::jsonb) from homepage.articles where published is true)
  );
$$;
create function public.homepage_image(p_path text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('base64',encode(content,'base64'),'sha256',source_sha256)
  from homepage.media_assets where public_path=p_path;
$$;
revoke all on function public.homepage_content() from public;
revoke all on function public.homepage_image(text) from public;
grant execute on function public.homepage_content(), public.homepage_image(text) to anon,authenticated,service_role;
