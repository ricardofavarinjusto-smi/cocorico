-- Forma de pagamento: à vista (pago na hora, com comprovante) ou a prazo (fica a pagar até registrar o pagamento)
alter table public.despesas
  add column forma_pagamento text not null default 'avista' check (forma_pagamento in ('avista','prazo')),
  add column status_pagamento text not null default 'pago' check (status_pagamento in ('pago','a_pagar')),
  add column vencimento date,
  add column pago_em date,
  add column comprovante_pagto_path text;
alter table public.despesas add constraint avista_e_pago check (forma_pagamento = 'prazo' or status_pagamento = 'pago');
update public.despesas set pago_em = data where pago_em is null;
create index on public.despesas (status_pagamento, vencimento);
