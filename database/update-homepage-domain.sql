-- Keep Supabase JSON, source text and integrity hashes in sync.
begin;
with updated as (
  select name, replace(raw_content, 'playsteam.co.kr', 'playsteam.org') as new_raw
  from homepage.data_files
  where raw_content like '%playsteam.co.kr%'
)
update homepage.data_files d
set data = u.new_raw::jsonb,
    raw_content = u.new_raw,
    source_sha256 = encode(sha256(convert_to(u.new_raw, 'UTF8')), 'hex')
from updated u
where d.name = u.name;
commit;
