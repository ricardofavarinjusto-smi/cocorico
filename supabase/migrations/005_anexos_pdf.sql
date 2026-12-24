-- Recebimentos: PDF do fechamento da cooperativa; bucket aceita PDF; lote fechado ainda aceita anexos
alter table public.recebimentos add column fechamento_path text;
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'], file_size_limit = 10485760 where id = 'comprovantes';
create or replace function public.trava_lote_fechado() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  select status into st from public.lotes where id = coalesce(new.lote_id, old.lote_id);
  if st = 'fechado' then
    if tg_op = 'UPDATE' and
       (to_jsonb(new) - 'foto_path' - 'fechamento_path' - 'comprovante_pagto_path') =
       (to_jsonb(old) - 'foto_path' - 'fechamento_path' - 'comprovante_pagto_path') then
      return new;
    end if;
    raise exception 'Este lote está fechado. Reabra o lote para alterar.';
  end if;
  if tg_op = 'UPDATE' and new.lote_id <> old.lote_id then
    select status into st from public.lotes where id = old.lote_id;
    if st = 'fechado' then raise exception 'Este lote está fechado.'; end if;
  end if;
  return coalesce(new, old);
end $$;
revoke execute on function public.trava_lote_fechado() from public, anon, authenticated;
-- Lote 02 (dados do fechamento Lar): alojamento 09/10/2026, abate 25/11/2026
