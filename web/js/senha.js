'use strict';
async function telaSenha() {
  $('#main').innerHTML = voltarMais() + `<form class="card" id="fSen"><h2>Trocar minha senha</h2>
    <label>Nova senha</label><input name="s1" type="password" minlength="6" autocomplete="new-password" required>
    <label>Repita a nova senha</label><input name="s2" type="password" minlength="6" autocomplete="new-password" required>
    <button class="btn">Salvar</button></form>`;
  $('#fSen').onsubmit = async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.target);
    if (f.get('s1') !== f.get('s2')) return toast('As senhas não conferem');
    const { error } = await sb.auth.updateUser({ password: String(f.get('s1')) });
    if (error) return toast(erroMsg(error));
    toast('Senha alterada'); S.tab = 'mais'; render();
  };
}

