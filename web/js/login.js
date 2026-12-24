'use strict';
// ---------- Login ----------
async function telaLogin(aviso) {
  let primeiro = false;
  try { const { data } = await sb.functions.invoke('usuarios', { body: { acao: 'status' } }); primeiro = !!data?.primeiroAcesso; } catch (_) { }
  $('#app').innerHTML = `
  <div class="login">
    <div class="logo">🐓</div>
    <h1 class="center" style="margin:4px 0 2px">Cocoricó</h1>
    <p class="center muted" style="margin:0 0 18px">Despesas dos aviários</p>
    ${aviso ? `<div class="msg bad">${esc(aviso)}</div>` : ''}
    ${primeiro ? `<div class="msg warn">Primeiro acesso: crie a senha do administrador (usuário <b>ricardo</b>).</div>` : ''}
    <form id="fLogin">
      <label>Usuário</label>
      <input name="login" autocomplete="username" autocapitalize="none" autocorrect="off" required ${primeiro ? 'value="ricardo" readonly' : ''}>
      <label>Senha</label>
      <input name="senha" type="password" autocomplete="${primeiro ? 'new-password' : 'current-password'}" required minlength="${primeiro ? 6 : 1}">
      ${primeiro ? `<label>Seu nome</label><input name="nome" value="Ricardo" required>` : ''}
      <button class="btn" type="submit">${primeiro ? 'Criar administrador e entrar' : 'Entrar'}</button>
    </form>
    ${window.COCO_DEMO ? `<div class="card" style="margin-top:18px"><b>Demonstração</b><p class="muted" style="margin:4px 0 8px">Toque para entrar como (senha 123456):</p><div class="chips">${[['ricardo','Ricardo · admin'],['vanuza','Vanuza · sócia'],['guilherme','Guilherme · sócio'],['marlon','Marlon · caseiro']].map(([l,t]) => `<button type="button" class="chip" data-demo="${l}">${t}</button>`).join('')}</div></div>` : ''}
  </div>`;
  $$('[data-demo]').forEach(x => x.onclick = () => { $('[name=login]').value = x.dataset.demo; $('[name=senha]').value = window.COCO_DEMO_SENHA || ''; $('#fLogin').requestSubmit(); });
  $('#fLogin').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target), btn = $('button', ev.target);
    const login = String(f.get('login')).trim().toLowerCase().replace(/\s+/g, '');
    const senha = String(f.get('senha'));
    btn.disabled = true;
    try {
      if (primeiro) {
        const { data, error } = await sb.functions.invoke('usuarios', { body: { login, senha, nome: f.get('nome') } });
        if (error || data?.erro) throw new Error(data?.erro || error.message);
      }
      const { error } = await sb.auth.signInWithPassword({ email: `${login}@${DOMINIO}`, password: senha });
      if (error) throw error;
      await iniciar();
    } catch (e) { btn.disabled = false; telaLogin(erroMsg(e)); }
  };
}

