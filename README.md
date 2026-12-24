# 🐓 Cocoricó

App de despesas, medições (energia e horímetros), gráficos e acerto por lote dos aviários (uso da família). Instalável no celular e no computador (PWA).

- **App:** https://ricardofavarinjusto-smi.github.io/cocorico/
- **Banco:** Supabase, projeto `cocorico` (sa-east-1)
- **Fotos e PDFs dos comprovantes:** Supabase Storage, bucket privado `comprovantes` (fotos comprimidas no celular antes de enviar)

## Perfis
- **Administrador:** tudo + cadastro de usuários
- **Sócio:** lança/edita despesas e recebimentos, fecha lote, cadastros, gráficos
- **Caseiro:** lança despesas (sem "pago por") e medições; vê só o que ele mesmo lançou

## Acerto do lote
1. Recebido (líquido) de cada sócio = pagamentos da cooperativa em nome dele
2. Resultado do lote = total líquido − total de despesas pagas
3. Parte de cada sócio = resultado × percentual (padrão 50/50)
4. Saldo de cada sócio = líquido dele − despesas que ele pagou
5. Acerto = saldo − parte → positivo **devolve**, negativo **recebe**

## Estrutura
- `web/` — o app (`index.html`, `js/app-1.js`, `js/login.js`, `js/app-2.js`, `config.js`)
- `supabase/migrations/` — tabelas e permissões (RLS)
- `supabase/functions/usuarios/` — cadastro de usuários (login `nome` → e-mail interno `nome@cocorico.local`)
- `scripts/icones.py` — gera os ícones na publicação
