-- Medições: Padrão Vanuza (códigos 03 e 103), Padrão Guilherme, horímetros do gerador e do trator; leitura com hora
alter table public.medidores add column grupo text, add column codigo text;
alter table public.leituras add column hora time;
update public.medidores set nome = 'Padrão Vanuza – 03', grupo = 'Padrão Vanuza', codigo = '03', ordem = 1 where id = 1;
update public.medidores set nome = 'Padrão Guilherme', grupo = 'Padrão Guilherme', ordem = 3 where id = 2;
update public.medidores set ativo = false, ordem = 9 where id = 3; -- Casa (pode reativar em Cadastros)
update public.medidores set nome = 'Horímetro gerador', grupo = 'Horímetro gerador', ordem = 4 where id = 4;
insert into public.medidores (nome, grupo, codigo, tipo, unidade, ordem) values
  ('Padrão Vanuza – 103', 'Padrão Vanuza', '103', 'energia', 'kWh', 2),
  ('Horímetro trator', 'Horímetro trator', null, 'horimetro', 'h', 5);
update public.medidores set grupo = nome where grupo is null;
