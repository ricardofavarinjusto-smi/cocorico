'use strict';
const CFG = window.COCO_CFG;
const sb = window.COCO_SB || window.supabase.createClient(CFG.supabaseUrl, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
const DOMINIO = 'cocorico.local';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const cents = (v) => Math.round((Number(v) || 0) * 100);
const dataBR = (d) => d ? d.split('-').reverse().join('/') : '';
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const nLote = (l) => l ? 'Lote ' + String(l.numero).padStart(2, '0') : '';
function parseValor(s) {
  s = String(s || '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Number(s);
}
function fmtInput(v) { return v == null || v === '' ? '' : Number(v).toFixed(2).replace('.', ','); }
function pergunta(msg, sim = 'Confirmar', perigo = false) {
  return new Promise(ok => {
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div class="card" style="max-width:360px;width:100%;margin:0"><p style="margin:0 0 6px">${esc(msg)}</p><button class="btn ${perigo ? 'del' : ''}" data-r="1">${esc(sim)}</button><button class="btn sec" data-r="0">Cancelar</button></div>`;
    d.onclick = (e) => { const r = e.target.dataset?.r; if (r == null && e.target !== d) return; d.remove(); ok(r === '1'); };
    document.body.appendChild(d);
  });
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2600); }
function erroMsg(e) {
  const m = e?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Usuário ou senha incorretos.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com a internet.';
  return m;
}

const S = {
  perfil: null, socios: [], cats: [], medidores: [], aviarios: [], lotes: [], perfis: [],
  loteId: null, tab: 'lote', filtro: { pago: '', cat: '' }, edit: null,
};
const isGestor = () => S.perfil && (S.perfil.papel === 'admin' || S.perfil.papel === 'socio');
const isAdmin = () => S.perfil?.papel === 'admin';
const lote = () => S.lotes.find(l => l.id === S.loteId);
const socio = (id) => S.socios.find(s => s.id === id);
const cat = (id) => S.cats.find(c => c.id === id);

// ---------- Inicialização ----------
async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return telaLogin();
  const { data: perfil, error } = await sb.from('perfis').select('*').eq('id', session.user.id).maybeSingle();
  if (error) { telaLogin(erroMsg(error)); return; }
  if (!perfil || !perfil.ativo) { await sb.auth.signOut(); return telaLogin('Seu usuário está desativado. Fale com o administrador.'); }
  S.perfil = perfil;
  await carregarBase();
  S.tab = isGestor() ? 'lote' : 'minhas';
  render();
}

async function carregarBase() {
  const [so, ca, me, av, lo] = await Promise.all([
    sb.from('socios').select('*').order('ordem'),
    sb.from('categorias').select('*').order('ordem').order('nome'),
    sb.from('medidores').select('*').order('ordem').order('id'),
    sb.from('aviarios').select('*').order('numero'),
    sb.from('lotes').select('*').order('numero', { ascending: false }),
  ]);
  for (const r of [so, ca, me, av, lo]) if (r.error) throw r.error;
  S.socios = so.data; S.cats = ca.data; S.medidores = me.data; S.aviarios = av.data; S.lotes = lo.data;
  if (!S.lotes.find(l => l.id === S.loteId)) {
    const aberto = S.lotes.find(l => l.status === 'aberto');
    S.loteId = (aberto || S.lotes[0])?.id ?? null;
  }
  if (isGestor()) {
    const { data } = await sb.from('perfis').select('id,nome,login,papel,socio_id,ativo').order('nome');
    S.perfis = data || [];
  }
}

// ---------- Estrutura ----------
function render() {
  const tabs = isGestor()
    ? [['lote', '📋', 'Lote'], ['nova', '➕', 'Despesa'], ['leit', '📟', 'Medições'], ['receb', '💵', 'Recebido'], ['acerto', '⚖️', 'Acerto'], ['graf', '📊', 'Gráficos'], ['mais', '⚙️', 'Mais']]
    : [['minhas', '📋', 'Minhas'], ['nova', '➕', 'Despesa'], ['leit', '📟', 'Medições'], ['mais', '⚙️', 'Conta']];
  const optsLote = S.lotes.map(l => `<option value="${l.id}" ${l.id === S.loteId ? 'selected' : ''}>${nLote(l)}${l.status === 'fechado' ? ' · fechado' : ''}</option>`).join('');
  $('#app').innerHTML = `
  <header>
    <h1>🐓 Cocoricó${window.COCO_DEMO ? ' <small style="font-size:11px;background:#fff3;padding:2px 6px;border-radius:6px">demo</small>' : ''}</h1>
    ${isGestor() && S.lotes.length ? `<select id="selLote" aria-label="Lote">${optsLote}</select>` : (lote() ? `<span>${nLote(lote())}</span>` : '')}
  </header>
  <main id="main"></main>
  <nav>${tabs.map(([k, i, t]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"><span class="i">${i}</span>${t}</button>`).join('')}</nav>`;
  $$('nav button').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; S.edit = null; render(); window.scrollTo(0, 0); });
  const sel = $('#selLote'); if (sel) sel.onchange = () => { S.loteId = Number(sel.value); render(); };
  const fn = { lote: telaLote, minhas: telaLote, nova: telaDespesa, receb: telaReceb, acerto: telaAcerto, pagar: telaPagar, leit: telaLeituras, graf: telaGraficos, mais: telaMais, lotes: telaLotes, cad: telaCadastros, usuarios: telaUsuarios, senha: telaSenha }[S.tab];
  fn().catch(e => { $('#main').innerHTML = `<div class="msg bad">${esc(erroMsg(e))}</div>`; });
}
function semLote() {
  return isGestor()
    ? `<div class="card center"><p>Nenhum lote cadastrado ainda.</p><button class="btn" onclick="S.tab='lotes';render()">Abrir primeiro lote</button></div>`
    : `<div class="card center"><p>Nenhum lote aberto.</p><p class="muted">Peça para o administrador abrir o lote.</p></div>`;
}
function avisoFechado() { return lote()?.status === 'fechado' ? `<div class="msg warn">🔒 ${nLote(lote())} está fechado. Para alterar, reabra em Mais › Lotes.</div>` : ''; }

// ---------- Lote / despesas ----------
async function buscarDespesas() {
  const { data, error } = await sb.from('despesas').select('*').eq('lote_id', S.loteId).order('data', { ascending: false }).order('id', { ascending: false });
  if (error) throw error; return data;
}
async function buscarReceb() {
  const { data, error } = await sb.from('recebimentos').select('*').eq('lote_id', S.loteId).order('id');
  if (error) throw error; return data;
}
function detalheDesp(d) {
  const p = [];
  if (d.aviario) p.push(S.aviarios.find(a => a.numero === d.aviario)?.nome || 'Aviário ' + d.aviario);
  if (d.medidor_id) { const md = S.medidores.find(m => m.id === d.medidor_id); p.push(md ? (md.grupo || md.nome) : 'Medidor'); }
  if (d.descricao) p.push(d.descricao);
  return p.join(' · ');
}
const aPagar = (d) => d.status_pagamento === 'a_pagar';
const vencida = (d) => aPagar(d) && d.vencimento && d.vencimento < hoje();
function tagPagto(d) {
  if (aPagar(d)) return `<span class="tag ${vencida(d) ? 'bad' : 'warn'}">${vencida(d) ? 'Vencida' : 'A pagar'}${d.vencimento ? ' · vence ' + dataBR(d.vencimento).slice(0, 5) : ''}</span>`;
  const p = d.pago_por ? `Pago ${esc(socio(d.pago_por)?.nome)}` : 'Pago · pagador a definir';
  return `<span class="tag ${d.pago_por ? 'ok' : 'warn'}">${p}${d.forma_pagamento === 'prazo' ? ' · a prazo' : ''}</span>`;
}
async function telaLote() {
  const m = $('#main');
  if (!S.loteId) { m.innerHTML = semLote(); return; }
  m.innerHTML = '<p class="muted center">Carregando…</p>';
  const [desp, rec, contas] = await Promise.all([
    buscarDespesas(),
    isGestor() ? buscarReceb() : Promise.resolve([]),
    isGestor() ? sb.from('despesas').select('*').eq('status_pagamento', 'a_pagar').order('vencimento').then(r => { if (r.error) throw r.error; return r.data; }) : Promise.resolve([]),
  ]);
  const f = S.filtro;
  const lista = desp.filter(d => (!f.cat || d.categoria_id === Number(f.cat)) && (!f.pago || (f.pago === 'ap' ? aPagar(d) : f.pago === 'nd' ? (!aPagar(d) && !d.pago_por) : (!aPagar(d) && d.pago_por === Number(f.pago)))));
  const totDesp = desp.reduce((a, d) => a + cents(d.valor), 0);
  const totRec = rec.reduce((a, r) => a + cents(r.valor_liquido), 0);
  const semPag = desp.filter(d => !aPagar(d) && !d.pago_por).length;
  const porCat = {};
  desp.forEach(d => porCat[d.categoria_id] = (porCat[d.categoria_id] || 0) + cents(d.valor));
  const quem = (id) => S.perfis.find(p => p.id === id)?.nome;
  let html = avisoFechado();
  const l = lote();
  if (isGestor()) {
    if (contas.length) {
      const tot = contas.reduce((a, d) => a + cents(d.valor), 0), venc = contas.filter(vencida).length;
      html += `<div class="card" style="border-color:${venc ? '#e8b4b4' : '#f0d3a8'}"><div class="split"><h2 style="margin:0">Contas a pagar</h2><b>${brl(tot / 100)}</b></div>
        ${venc ? `<p style="color:var(--bad);margin:4px 0 0;font-size:14px">${venc} vencida(s)</p>` : ''}
        <ul class="list">${contas.map(d => `<li class="item" data-pg="${d.id}"><div class="grow"><div class="t">${esc(cat(d.categoria_id)?.nome)}</div><div class="s">${esc(detalheDesp(d))}${d.lote_id !== S.loteId ? ` · ${esc(nLote(S.lotes.find(x => x.id === d.lote_id)))}` : ''}</div>${tagPagto(d)}</div><div class="v">${brl(d.valor)}<div class="s" style="color:var(--pri)">Pagar ›</div></div></li>`).join('')}</ul></div>`;
    }
    html += `<div class="kpis">
      <div class="kpi"><small>Recebido</small><b>${brl(totRec / 100)}</b></div>
      <div class="kpi"><small>Despesas</small><b>${brl(totDesp / 100)}</b></div>
      <div class="kpi"><small>Resultado</small><b>${brl((totRec - totDesp) / 100)}</b></div></div>`;
    if (l?.data_alojamento || l?.data_retirada) html += `<p class="muted" style="margin:-4px 0 12px">Alojamento ${dataBR(l.data_alojamento) || '—'} · Retirada ${dataBR(l.data_retirada) || '—'}</p>`;
    if (semPag) html += `<div class="msg warn">${semPag} despesa(s) paga(s) sem "pago por" definido. Defina antes de fechar o acerto.</div>`;
    if (Object.keys(porCat).length) html += `<div class="card"><h2>Por categoria</h2><table class="tb">${Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<tr><td>${esc(cat(Number(c))?.nome)}</td><td>${brl(v / 100)}</td></tr>`).join('')}<tr class="sum"><td>Total</td><td>${brl(totDesp / 100)}</td></tr></table></div>`;
  } else {
    html += `<div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><small>Meus lançamentos</small><b>${desp.length}</b></div><div class="kpi"><small>Total lançado</small><b>${brl(totDesp / 100)}</b></div></div>`;
  }
  html += `<div class="card"><div class="split" style="align-items:center"><h2 style="margin:0">Despesas</h2>${l?.status === 'aberto' ? `<button class="btn sm" onclick="S.tab='nova';S.edit=null;render()">➕ Nova</button>` : ''}</div>`;
  if (isGestor()) {
    html += `<div class="row" style="margin-top:10px">
      <select id="fCat"><option value="">Todas categorias</option>${S.cats.map(c => `<option value="${c.id}" ${String(c.id) === f.cat ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>
      <select id="fPago"><option value="">Todos pagamentos</option>${S.socios.map(s => `<option value="${s.id}" ${String(s.id) === f.pago ? 'selected' : ''}>Pago ${esc(s.nome)}</option>`).join('')}<option value="ap" ${f.pago === 'ap' ? 'selected' : ''}>A pagar</option><option value="nd" ${f.pago === 'nd' ? 'selected' : ''}>Sem pagador</option></select></div>`;
  }
  if (!lista.length) html += `<p class="muted center" style="margin:18px 0 6px">Nenhuma despesa ${desp.length ? 'com esse filtro' : 'lançada neste lote'}.</p>`;
  let dia = '';
  html += '<ul class="list">';
  for (const d of lista) {
    if (d.data !== dia) { dia = d.data; html += `</ul><div class="day">${dataBR(d.data)}</div><ul class="list">`; }
    const lancou = isGestor() && quem(d.criado_por) ? ` · ${esc(quem(d.criado_por))}` : '';
    const fotos = (d.foto_path ? ' 📷' : '') + (d.comprovante_pagto_path ? ' 🧾' : '');
    html += `<li class="item" data-id="${d.id}"><div class="grow"><div class="t">${esc(cat(d.categoria_id)?.nome)}${fotos}</div><div class="s">${esc(detalheDesp(d))}${lancou}</div>${isGestor() || aPagar(d) ? tagPagto(d) : ''}</div><div class="v">${brl(d.valor)}</div></li>`;
  }
  html += '</ul></div>';
  m.innerHTML = html;
  $$('.item[data-id]', m).forEach(li => li.onclick = () => { S.edit = desp.find(d => d.id === Number(li.dataset.id)); S.tab = 'nova'; render(); });
  $$('.item[data-pg]', m).forEach(li => li.onclick = () => { S.edit = contas.find(d => d.id === Number(li.dataset.pg)); S.tab = 'pagar'; render(); });
  if ($('#fCat')) { $('#fCat').onchange = e => { f.cat = e.target.value; telaLote(); }; $('#fPago').onchange = e => { f.pago = e.target.value; telaLote(); }; }
}

// ---------- Fotos ----------
async function comprimir(file, max = 1600, q = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
  } finally { URL.revokeObjectURL(url); }
}
async function enviarFoto(blob, pasta) {
  const pdf = blob.type === 'application/pdf';
  const path = `${pasta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${pdf ? 'pdf' : 'jpg'}`;
  const { error } = await sb.storage.from('comprovantes').upload(path, blob, { contentType: pdf ? 'application/pdf' : 'image/jpeg' });
  if (error) throw error; return path;
}
async function urlFoto(path) {
  const { data, error } = await sb.storage.from('comprovantes').createSignedUrl(path, 3600);
  if (error) throw error; return data.signedUrl;
}
function verFoto(src) {
  const d = document.createElement('div'); d.className = 'modal'; d.innerHTML = `<img src="${esc(src)}" alt="Comprovante">`;
  d.onclick = () => d.remove(); document.body.appendChild(d);
}
// Campo de foto reutilizável: pref = prefixo dos ids; st = { blob, remover }
function campoFoto(pref, titulo, atualPath, podeRemover = true, pdf = false) {
  return `<label>${titulo}</label>
  <input type="file" id="${pref}In" accept="${pdf ? 'image/*,application/pdf' : 'image/*'}" ${pdf ? '' : 'capture="environment"'} class="hide">
  <a id="${pref}Link" class="btn sec sm hide" target="_blank" rel="noopener" style="margin:0 0 8px">📄 Abrir PDF</a>
  <div class="fotobox" id="${pref}Box">${pdf ? '📎 Escolher PDF ou foto' : '📷 Tirar foto ou escolher da galeria'}</div>
  <img id="${pref}Prev" class="foto hide" alt="">
  ${atualPath && podeRemover ? `<button type="button" class="btn sec sm" id="${pref}Rm" style="margin-top:8px">Remover anexo</button>` : ''}`;
}
function ligarFoto(pref, st, atualPath) {
  const inp = $('#' + pref + 'In'), prev = $('#' + pref + 'Prev'), box = $('#' + pref + 'Box');
  if (!inp) return;
  box.onclick = () => inp.click();
  const link = $('#' + pref + 'Link');
  const ehPdf = (p) => /\.pdf$/i.test(p || '');
  if (atualPath && ehPdf(atualPath)) urlFoto(atualPath).then(u => { link.href = u; link.classList.remove('hide'); box.textContent = '📄 PDF anexado (toque para trocar)'; }).catch(() => { box.textContent = '📄 PDF anexado (toque para trocar)'; });
  else if (atualPath) urlFoto(atualPath).then(u => { prev.src = u; prev.classList.remove('hide'); prev.onclick = () => verFoto(u); box.textContent = '📷 Trocar foto'; }).catch(() => { box.textContent = '📷 Foto salva (toque para trocar)'; });
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.type === 'application/pdf') {
      if (f.size > 10 * 1024 * 1024) { box.textContent = 'PDF maior que 10 MB. Escolha outro.'; return; }
      st.blob = f; st.remover = false; prev.classList.add('hide'); link?.classList.add('hide'); box.textContent = `📄 ${f.name} (pronto para salvar)`; return;
    }
    link?.classList.add('hide');
    box.textContent = 'Preparando foto…';
    try { st.blob = await comprimir(f); st.remover = false; prev.src = URL.createObjectURL(st.blob); prev.classList.remove('hide'); prev.onclick = () => verFoto(prev.src); box.textContent = '📷 Trocar foto'; }
    catch (_) { box.textContent = 'Não consegui ler essa imagem. Tente outra.'; }
  };
  const rm = $('#' + pref + 'Rm'); if (rm) rm.onclick = () => { st.remover = true; st.blob = null; prev.classList.add('hide'); link?.classList.add('hide'); rm.remove(); box.textContent = '📷 Tirar foto ou escolher da galeria'; };
}
const temFoto = (st, atual) => !!st.blob || (!!atual && !st.remover);
async function salvarFoto(st, atual, pasta) {
  if (st.blob) return await enviarFoto(st.blob, pasta);
  return st.remover ? null : (atual || null);
}

// ---------- Lançar / editar despesa ----------
async function telaDespesa() {
  const m = $('#main');
  const d = S.edit;
  const lotesAbertos = S.lotes.filter(l => l.status === 'aberto');
  const loteDesp = d ? S.lotes.find(l => l.id === d.lote_id) : (lote()?.status === 'aberto' ? lote() : lotesAbertos[0]);
  if (!loteDesp) { m.innerHTML = semLote(); return; }
  const fechado = loteDesp.status === 'fechado';
  const st = {
    cat: d?.categoria_id || null, av: d?.aviario || null, med: d?.medidor_id || null,
    pago: d ? d.pago_por : (S.perfil.socio_id || null), forma: d?.forma_pagamento || null,
    nota: { blob: null, remover: false }, comp: { blob: null, remover: false },
  };
  const cats = S.cats.filter(c => c.ativo || c.id === st.cat);
  const pendente = d && aPagar(d);
  const pagoPrazo = d && d.forma_pagamento === 'prazo' && !aPagar(d);
  m.innerHTML = `
  ${fechado ? `<div class="msg warn">🔒 ${nLote(loteDesp)} está fechado. Só é possível consultar.</div>` : ''}
  <form class="card" id="fDesp">
    <h2>${d ? 'Editar despesa' : 'Nova despesa'} · ${nLote(loteDesp)}</h2>
    ${isGestor() && !d && lotesAbertos.length > 1 ? `<label>Lote</label><select name="lote">${lotesAbertos.map(l => `<option value="${l.id}" ${l.id === loteDesp.id ? 'selected' : ''}>${nLote(l)}</option>`).join('')}</select>` : ''}
    ${campoFoto('nota', 'Foto da nota / cupom da despesa' + (d ? '' : ' *'), d?.foto_path, !!d)}
    <label>Categoria</label>
    <div class="chips" id="cCat">${cats.map(c => `<button type="button" class="chip ${c.id === st.cat ? 'on' : ''}" data-v="${c.id}">${esc(c.nome)}</button>`).join('')}</div>
    <div id="blkAv" class="hide"><label>Qual aviário?</label><div class="chips" id="cAv">${S.aviarios.map(a => `<button type="button" class="chip ${a.numero === st.av ? 'on' : ''}" data-v="${a.numero}">${esc(a.nome)}</button>`).join('')}</div></div>
    <div id="blkMed" class="hide"><label>Qual padrão?</label><div class="chips" id="cMed">${S.medidores.filter(x => (x.ativo && x.tipo !== 'horimetro' && (!x.codigo || x.codigo === '03')) || x.id === st.med).map(x => `<button type="button" class="chip ${x.id === st.med ? 'on' : ''}" data-v="${x.id}">${esc(x.grupo || x.nome)}</button>`).join('')}</div></div>
    <div class="row">
      <div><label>Valor (R$)</label><input name="valor" inputmode="decimal" placeholder="0,00" value="${fmtInput(d?.valor)}" required></div>
      <div><label>Data</label><input name="data" type="date" value="${d?.data || hoje()}" required></div>
    </div>
    <label>Descrição (opcional)</label>
    <input name="descricao" value="${esc(d?.descricao)}" placeholder="Ex.: troca de lâmpadas, 200 L diesel…" maxlength="200">
    ${pendente || pagoPrazo ? '' : `<label>Forma de pagamento</label>
    <div class="chips" id="cForma"><button type="button" class="chip ${st.forma === 'avista' ? 'on' : ''}" data-v="avista">À vista</button><button type="button" class="chip ${st.forma === 'prazo' ? 'on' : ''}" data-v="prazo">A prazo</button></div>`}
    <div id="blkPrazo" class="hide"><label>Vencimento</label><input name="vencimento" type="date" value="${d?.vencimento || ''}">
      <p class="muted" style="margin:6px 0 0">Fica em "Contas a pagar" até alguém registrar o pagamento.</p></div>
    <div id="blkVista" class="hide">
      ${isGestor() ? `<label>Pago por</label><div class="chips" id="cPago">${S.socios.filter(s => s.ativo || s.id === st.pago).map(s => `<button type="button" class="chip ${s.id === st.pago ? 'on' : ''}" data-v="${s.id}">${esc(s.nome)}</button>`).join('')}<button type="button" class="chip ${!st.pago ? 'on' : ''}" data-v="">A definir</button></div>` : ''}
      ${pagoPrazo ? `<label>Pago em</label><input name="pago_em" type="date" value="${d.pago_em || ''}">` : ''}
      ${campoFoto('comp', 'Foto do comprovante de pagamento' + (d?.comprovante_pagto_path || (d && !pagoPrazo) ? '' : ' *'), d?.comprovante_pagto_path)}
    </div>
    ${pendente ? `<div class="msg warn" style="margin-top:14px">A pagar${d.vencimento ? ' · vence ' + dataBR(d.vencimento) : ''}.${isGestor() && !fechado ? '' : ' Um sócio registra o pagamento.'}</div>` : ''}
    <div id="errDesp"></div>
    ${fechado ? '' : `<button class="btn" type="submit">${d ? 'Salvar alterações' : 'Salvar despesa'}</button>`}
    ${pendente && isGestor() && !fechado ? `<button class="btn" type="button" id="btPagar" style="background:var(--ok)">💲 Registrar pagamento</button>` : ''}
    ${d && !fechado ? `<button class="btn del" type="button" id="btDel">Excluir despesa</button>` : ''}
    ${d ? `<button class="btn sec" type="button" id="btVoltar">Voltar</button>` : ''}
  </form>`;
  const sync = () => {
    const c = cat(st.cat);
    $('#blkAv').classList.toggle('hide', !c?.pede_aviario);
    $('#blkMed').classList.toggle('hide', !c?.pede_medidor);
    const forma = pendente ? 'prazo-pend' : pagoPrazo ? 'avista' : st.forma;
    $('#blkPrazo').classList.toggle('hide', !(forma === 'prazo' || forma === 'prazo-pend'));
    $('#blkVista').classList.toggle('hide', forma !== 'avista');
  };
  const chips = (id, key, num = true) => $$(`#${id} .chip`).forEach(b => b.onclick = () => {
    $$(`#${id} .chip`).forEach(x => x.classList.remove('on')); b.classList.add('on');
    st[key] = b.dataset.v === '' ? null : (num ? Number(b.dataset.v) : b.dataset.v); sync();
  });
  chips('cCat', 'cat'); chips('cAv', 'av'); chips('cMed', 'med'); if ($('#cPago')) chips('cPago', 'pago'); if ($('#cForma')) chips('cForma', 'forma', false);
  sync();
  ligarFoto('nota', st.nota, d?.foto_path); ligarFoto('comp', st.comp, d?.comprovante_pagto_path);
  const voltar = () => { S.edit = null; S.tab = isGestor() ? 'lote' : 'minhas'; render(); };
  if ($('#btVoltar')) $('#btVoltar').onclick = voltar;
  if ($('#btPagar')) $('#btPagar').onclick = () => { S.tab = 'pagar'; render(); };
  if ($('#btDel')) $('#btDel').onclick = async () => {
    if (!(await pergunta('Excluir esta despesa?', 'Excluir', true))) return;
    const { error } = await sb.from('despesas').delete().eq('id', d.id);
    if (error) return toast(erroMsg(error));
    const fs = [d.foto_path, d.comprovante_pagto_path].filter(Boolean); if (fs.length) await sb.storage.from('comprovantes').remove(fs);
    toast('Despesa excluída'); voltar();
  };
  $('#fDesp').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target), err = $('#errDesp'), btn = $('button[type=submit]', ev.target);
    const c = cat(st.cat), valor = parseValor(f.get('valor'));
    const forma = pendente ? 'prazo' : pagoPrazo ? 'prazo' : st.forma;
    const mudouParaVista = forma === 'avista' && (!d || d.forma_pagamento !== 'avista');
    const falta = (!d && !temFoto(st.nota)) ? 'Tire a foto da nota / cupom da despesa.'
      : !c ? 'Escolha a categoria.' : (c.pede_aviario && !st.av) ? 'Escolha o aviário.' : (c.pede_medidor && !st.med) ? 'Escolha o medidor.'
      : !(valor > 0) ? 'Informe um valor válido.' : !forma ? 'Escolha a forma de pagamento.'
      : (forma === 'prazo' && (pendente || !d || d.forma_pagamento !== 'prazo') && !f.get('vencimento')) ? 'Informe o vencimento.'
      : (forma === 'avista' && mudouParaVista && !temFoto(st.comp)) ? 'Tire a foto do comprovante de pagamento.'
      : (st.comp.remover && !pagoPrazo && forma === 'avista' && d?.comprovante_pagto_path && !st.comp.blob) ? 'A despesa à vista precisa do comprovante de pagamento.' : '';
    if (falta) { err.innerHTML = `<div class="msg bad" style="margin-top:12px">${falta}</div>`; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const loteId = Number(f.get('lote') || loteDesp.id);
      const nota = await salvarFoto(st.nota, d?.foto_path, loteId);
      const comp = forma === 'avista' || pagoPrazo ? await salvarFoto(st.comp, d?.comprovante_pagto_path, loteId) : (d?.comprovante_pagto_path || null);
      const reg = {
        lote_id: loteId, categoria_id: c.id, aviario: c.pede_aviario ? st.av : null, medidor_id: c.pede_medidor ? st.med : null,
        valor: Math.round(valor * 100) / 100, data: f.get('data'), descricao: String(f.get('descricao') || '').trim() || null,
        foto_path: nota, comprovante_pagto_path: comp, forma_pagamento: forma,
      };
      if (forma === 'prazo' && (pendente || !pagoPrazo)) { reg.status_pagamento = 'a_pagar'; reg.vencimento = f.get('vencimento') || null; reg.pago_em = null; if (isGestor()) reg.pago_por = null; }
      else { reg.status_pagamento = 'pago'; reg.pago_em = pagoPrazo ? (f.get('pago_em') || d.pago_em) : (f.get('data')); if (!pagoPrazo) reg.vencimento = null; if (isGestor()) reg.pago_por = st.pago; }
      const r = d ? await sb.from('despesas').update(reg).eq('id', d.id) : await sb.from('despesas').insert(reg);
      if (r.error) throw r.error;
      const velhas = [d?.foto_path !== nota && d?.foto_path, d?.comprovante_pagto_path !== comp && d?.comprovante_pagto_path].filter(Boolean);
      if (velhas.length) await sb.storage.from('comprovantes').remove(velhas);
      toast(d ? 'Despesa atualizada' : (forma === 'prazo' ? 'Salva em contas a pagar ✔' : 'Despesa salva ✔'));
      if (d) voltar(); else { S.edit = null; render(); }
    } catch (e) { btn.disabled = false; btn.textContent = d ? 'Salvar alterações' : 'Salvar despesa'; err.innerHTML = `<div class="msg bad" style="margin-top:12px">${esc(erroMsg(e))}</div>`; }
  };
}

// ---------- Registrar pagamento de conta a prazo ----------
async function telaPagar() {
  const m = $('#main'), d = S.edit;
  if (!d || !aPagar(d)) { S.tab = 'lote'; return render(); }
  const st = { pago: S.perfil.socio_id || null, comp: { blob: null, remover: false } };
  m.innerHTML = `<form class="card" id="fPag"><h2>Registrar pagamento</h2>
    <table class="tb"><tr><td>${esc(cat(d.categoria_id)?.nome)}${d.descricao ? ' · ' + esc(d.descricao) : ''}</td><td><b>${brl(d.valor)}</b></td></tr>
    <tr><td>${esc(nLote(S.lotes.find(x => x.id === d.lote_id)))} · lançada em ${dataBR(d.data)}</td><td>${d.vencimento ? 'vence ' + dataBR(d.vencimento) : ''}</td></tr></table>
    ${d.foto_path ? `<button type="button" class="btn sec sm" id="verNota" style="margin-top:10px">📷 Ver nota</button>` : ''}
    <label>Pago em</label><input name="pago_em" type="date" value="${hoje()}" required>
    <label>Pago por</label><div class="chips" id="cPago">${S.socios.filter(s => s.ativo).map(s => `<button type="button" class="chip ${s.id === st.pago ? 'on' : ''}" data-v="${s.id}">${esc(s.nome)}</button>`).join('')}</div>
    ${campoFoto('comp', 'Foto do comprovante de pagamento *', null)}
    <div id="errPag"></div>
    <button class="btn" style="background:var(--ok)">Confirmar pagamento</button>
    <button type="button" class="btn sec" id="btCanPag">Voltar</button></form>`;
  $$('#cPago .chip').forEach(b => b.onclick = () => { $$('#cPago .chip').forEach(x => x.classList.remove('on')); b.classList.add('on'); st.pago = Number(b.dataset.v); });
  ligarFoto('comp', st.comp, null);
  if ($('#verNota')) $('#verNota').onclick = async () => { try { verFoto(await urlFoto(d.foto_path)); } catch (e) { toast(erroMsg(e)); } };
  $('#btCanPag').onclick = () => { S.edit = null; S.tab = 'lote'; render(); };
  $('#fPag').onsubmit = async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.target), btn = $('button:not([type])', ev.target), err = $('#errPag');
    const falta = !st.pago ? 'Escolha quem pagou.' : !temFoto(st.comp) ? 'Tire a foto do comprovante de pagamento.' : '';
    if (falta) { err.innerHTML = `<div class="msg bad" style="margin-top:12px">${falta}</div>`; return; }
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const comp = await enviarFoto(st.comp.blob, d.lote_id);
      const { error } = await sb.from('despesas').update({ status_pagamento: 'pago', pago_em: f.get('pago_em'), pago_por: st.pago, comprovante_pagto_path: comp }).eq('id', d.id);
      if (error) throw error;
      S.edit = null; S.tab = 'lote'; toast('Pagamento registrado ✔'); render();
    } catch (e) { btn.disabled = false; btn.textContent = 'Confirmar pagamento'; err.innerHTML = `<div class="msg bad" style="margin-top:12px">${esc(erroMsg(e))}</div>`; }
  };
}

