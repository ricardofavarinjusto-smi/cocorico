-- Funções internas não ficam expostas na API para quem não está logado
revoke execute on function public.meu_papel() from public, anon;
revoke execute on function public.trava_lote_fechado() from public, anon, authenticated;
