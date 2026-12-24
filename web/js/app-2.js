'use strict';
// ---------- Leituras: padrões de energia e horímetro ----------
const num = (v, d = 2) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
const hhmm = (v) => { const t = Math.round(Math.abs(Number(v) || 0) * 60); return (v < 0 ? '-' : '') + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const fmtL = (v, x) => x?.tipo === 'horimetro' ? hhmm(v) : num(v);
const parseLeitura = (s) => { s = String(s || '').trim(); const m = s.match(/^(\d+)\s*[:h]\s*(\d{1,2})$/i); return m ? Number(m[1]) + Number(m[2]) / 60 : parseValor(s); };
const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const agoraHora = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const chaveL = (l) => l.data + ' ' + (l.hora || '00:00');
const ordL = (a, b) => chaveL(a) < chaveL(b) ? -1 : chaveL(a) > chaveL(b) ? 1 : a.id - b.id;
const rotMed = (x) => x.codigo ? `${x.grupo} · código ${x.codigo}` : x.nome;
async function telaLeituras() {
  const m = $('#main');
  const meds = S.medidores.filter(x => x.ativo).sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  const grupos = []; meds.forEach(x => { const g = x.grupo || x.nome; let G = grupos.find(y => y.nome === g); if (!G) grupos.push(G = { nome: g, meds: [], tipo: x.tipo }); G.meds.push(x); });
  const { data: brutas, error } = await sb.from('leituras').select('*').order('data').order('id');
  if (error) throw error;
  const todas = [...brutas].sort(ordL);
  const porMed = {}; S.medidores.forEach(x => porMed[x.id] = todas.filter(l => l.medidor_id === x.id));
  const anterior = (l) => { const arr = porMed[l.medidor_id] || []; const i = arr.findIndex(x => x.id === l.id); return i > 0 ? arr[i - 1] : null; };
  const L = lote();
  const e = S.edit && S.edit._leit ? S.edit : null;
  const loteNovo = e ? S.lotes.find(x => x.id === e.lote_id) : (L?.status === 'aberto' ? L : S.lotes.find(x => x.status === 'aberto'));
  const medE = e ? S.medidores.find(x => x.id === e.medidor_id) : null;
  const st = { g: medE ? (medE.grupo || medE.nome) : (S.ultGrupo && grupos.some(g => g.nome === S.ultGrupo) ? S.ultGrupo : grupos[0]?.nome), foto: { blob: null, remover: false } };
  let html = '';
  if (L) html += `<div class="card"><h2>${nLote(L)} · consumo</h2><table class="tb">${meds.map(x => { const c = consumoNoLote(porMed[x.id], L.id); return `<tr><td>${esc(rotMed(x))}</td><td>${c != null ? '<b>' + fmtL(c, x) + ' ' + esc(x.unidade) + '</b>' : '<span class="muted">' + (porMed[x.id].some(l => l.lote_id === L.id) ? '1 leitura' : 'sem leitura') + '</span>'}</td></tr>`; }).join('')}</table>
    <p class="muted" style="margin:8px 0 0">O consumo do lote conta a partir da última leitura antes do lote (ou da 1ª leitura do lote).</p></div>`;
  if (!loteNovo) html += semLote();
  else if (loteNovo.status === 'fechado') html += `<div class="msg warn">🔒 ${nLote(loteNovo)} está fechado. Só é possível consultar.</div>`;
  else html += `<form class="card" id="fLeit"><h2>${e ? 'Editar medição' : 'Nova medição'} · ${nLote(loteNovo)}</h2>
    <label>O que vai medir?</label>
    <div class="chips" id="cLG">${(e ? grupos.filter(g => g.nome === st.g) : grupos).map(g => `<button type="button" class="chip ${g.nome === st.g ? 'on' : ''}" data-v="${esc(g.nome)}">${g.tipo === 'horimetro' ? '⏱️ ' : '⚡ '}${esc(g.nome)}</button>`).join('')}</div>
    <div id="campos"></div>
    <div class="row">
      <div><label>Data</label><input name="data" type="date" value="${e?.data || hoje()}" required></div>
      <div><label>Hora</label><input name="hora" type="time" value="${e?.hora ? e.hora.slice(0, 5) : (e ? '' : agoraHora())}"></div>
    </div>
    ${campoFoto('lf', 'Foto do visor (opcional)', e?.foto_path)}
    <label>Obs. (opcional)</label><input name="obs" value="${esc(e?.obs)}" maxlength="200">
    <div id="errLeit"></div>
    <button class="btn" type="submit">${e ? 'Salvar alterações' : 'Salvar medição'}</button>
    ${e ? `<button type="button" class="btn del" id="btDelL">Excluir medição</button><button type="button" class="btn sec" id="btCanL2">Cancelar</button>` : ''}
  </form>`;
  const hist = [...todas].reverse().filter(l => S.medidores.some(x => x.id === l.medidor_id)).slice(0, 40);
  html += `<div class="card"><h2>Últimas medições</h2>${hist.length ? '' : '<p class="muted">Nenhuma medição lançada ainda.</p>'}<ul class="list">${hist.map(l => {
    const x = S.medidores.find(y => y.id === l.medidor_id), a = anterior(l);
    const dif = a ? l.valor - a.valor : null, d = a ? diasEntre(a.data, l.data) : 0;
    const podeEd = isGestor() || l.criado_por === S.perfil.id;
    return `<li class="item" ${podeEd ? `data-lt="${l.id}"` : 'style="cursor:default"'}><div class="grow"><div class="t">${esc(rotMed(x))}${l.foto_path ? ' 📷' : ''}</div><div class="s">${dataBR(l.data)}${l.hora ? ' ' + l.hora.slice(0, 5) : ''} · ${esc(nLote(S.lotes.find(y => y.id === l.lote_id)))}${l.obs ? ' · ' + esc(l.obs) : ''}</div>${dif != null ? `<span class="tag ${dif < 0 ? 'bad' : ''}">${dif >= 0 ? '+' : ''}${fmtL(dif, x)} ${esc(x?.unidade)}${d > 0 ? ` em ${d} dia(s) · ${fmtL(dif / d, x)}/dia` : ''}</span>` : '<span class="tag">primeira medição</span>'}</div><div class="v">${fmtL(l.valor, x)}<div class="s">${esc(x?.unidade)}</div></div></li>`;
  }).join('')}</ul></div>`;
  m.innerHTML = html;
  $$('[data-lt]', m).forEach(li => li.onclick = () => { S.edit = { ...todas.find(l => l.id === Number(li.dataset.lt)), _leit: true }; telaLeituras().then(() => window.scrollTo(0, 0)); });
  const f = $('#fLeit'); if (!f) return;
  const momento = () => f.data.value + ' ' + (f.hora.value || '23:59');
  const ultDe = (id) => { const arr = (porMed[id] || []).filter(l => l.id !== e?.id && chaveL(l) <= momento()); return arr[arr.length - 1]; };
  const medsDoGrupo = () => e ? [medE] : (grupos.find(g => g.nome === st.g)?.meds || []);
  const montar = () => {
    $('#campos').innerHTML = medsDoGrupo().map(x => `<div style="margin-top:10px"><label>${x.tipo === 'horimetro' ? 'Horímetro (ex.: 62:28)' : x.codigo ? `Código ${esc(x.codigo)} (kWh)` : 'Leitura do relógio (kWh)'}</label>
      <input data-med="${x.id}" inputmode="${x.tipo === 'horimetro' ? 'text' : 'decimal'}" placeholder="0" value="${e ? (x.tipo === 'horimetro' ? hhmm(e.valor) : String(Number(e.valor)).replace('.', ',')) : ''}">
      <p class="muted" data-info="${x.id}" style="margin:6px 0 0"></p></div>`).join('');
    $$('#campos input[data-med]').forEach(i => i.oninput = info); info();
  };
  function info() {
    $$('#campos input[data-med]').forEach(i => {
      const x = S.medidores.find(y => y.id === Number(i.dataset.med)), u = ultDe(x.id), v = parseLeitura(i.value), c = $(`[data-info="${x.id}"]`);
      let t = u ? `Última: ${fmtL(u.valor, x)} ${x.unidade} em ${dataBR(u.data)}${u.hora ? ' ' + u.hora.slice(0, 5) : ''}` : 'Primeira medição.';
      if (u && i.value.trim() && v >= 0) { const dif = v - u.valor, d = diasEntre(u.data, f.data.value); t += ` · ${dif >= 0 ? (x.tipo === 'horimetro' ? 'funcionou' : 'consumo') : '⚠️ menor que a anterior:'} ${fmtL(dif, x)} ${x.unidade}${d > 0 ? ` em ${d} dia(s)` : ''}`; c.style.color = dif < 0 ? 'var(--bad)' : ''; } else c.style.color = '';
      c.textContent = t;
    });
  }
  $$('#cLG .chip').forEach(b => b.onclick = () => { $$('#cLG .chip').forEach(y => y.classList.remove('on')); b.classList.add('on'); st.g = b.dataset.v; montar(); });
  f.data.onchange = info; f.hora.onchange = info; montar();
  ligarFoto('lf', st.foto, e?.foto_path);
  if ($('#btCanL2')) $('#btCanL2').onclick = () => { S.edit = null; telaLeituras(); };
  if ($('#btDelL')) $('#btDelL').onclick = async () => {
    if (!(await pergunta('Excluir esta medição?', 'Excluir', true))) return;
    const { error } = await sb.from('leituras').delete().eq('id', e.id);
    if (error) return toast(erroMsg(error));
    if (e.foto_path) await sb.storage.from('comprovantes').remove([e.foto_path]);
    S.edit = null; toast('Medição excluída'); telaLeituras();
  };
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const err = $('#errLeit'), btn = $('button[type=submit]', f);
    const itens = $$('#campos input[data-med]').filter(i => i.value.trim()).map(i => ({ x: S.medidores.find(y => y.id === Number(i.dataset.med)), v: parseLeitura(i.value) }));
    if (!itens.length) { err.innerHTML = `<div class="msg bad" style="margin-top:12px">Digite a medição.</div>`; return; }
    if (itens.some(i => !(i.v >= 0))) { err.innerHTML = `<div class="msg bad" style="margin-top:12px">Confira o número digitado.</div>`; return; }
    for (const i of itens) {
      const u = ultDe(i.x.id);
      if (u && i.v < u.valor && !(await pergunta(`${rotMed(i.x)}: ${fmtL(i.v, i.x)} é menor que a anterior (${fmtL(u.valor, i.x)} em ${dataBR(u.data)}). O relógio foi trocado ou zerado?`, 'Sim, salvar assim'))) return;
    }
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const foto = await salvarFoto(st.foto, e?.foto_path, 'leituras');
      const base = { lote_id: loteNovo.id, data: f.data.value, hora: f.hora.value || null, obs: f.obs.value.trim() || null, foto_path: foto };
      if (e) { const r = await sb.from('leituras').update({ ...base, valor: Math.round(itens[0].v * 10000) / 10000 }).eq('id', e.id); if (r.error) throw r.error; }
      else for (const i of itens) { const r = await sb.from('leituras').insert({ ...base, medidor_id: i.x.id, valor: Math.round(i.v * 10000) / 10000 }); if (r.error) throw r.error; }
      if (e?.foto_path && e.foto_path !== foto) await sb.storage.from('comprovantes').remove([e.foto_path]);
      S.ultGrupo = st.g; S.edit = null; toast(itens.length > 1 ? `${itens.length} medições salvas ✔` : 'Medição salva ✔'); telaLeituras().then(() => window.scrollTo(0, 0));
    } catch (x) { btn.disabled = false; btn.textContent = e ? 'Salvar alterações' : 'Salvar medição'; err.innerHTML = `<div class="msg bad" style="margin-top:12px">${esc(erroMsg(x))}</div>`; }
  };
}

// ---------- Gráficos ----------
const COR = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
function consumoNoLote(arr, loteId) {
  const doLote = arr.filter(l => l.lote_id === loteId);
  if (!doLote.length) return null;
  const i0 = arr.indexOf(doLote[0]), base = i0 > 0 ? arr[i0 - 1] : doLote[0];
  if (base === doLote[doLote.length - 1]) return null; // só uma leitura: ainda sem consumo
  return doLote[doLote.length - 1].valor - base.valor;
}
// barras horizontais agrupadas: grupos [{rot, sub, barras:[{v, cor, nome, txt}]}]
function hbars(grupos, fmt = (v) => brl(v)) {
  const max = Math.max(1, ...grupos.flatMap(g => g.barras.map(b => Math.abs(b.v))));
  return `<div class="hb">${grupos.map(g => `<div class="hb-g"><div class="hb-rot">${esc(g.rot)}${g.sub ? ` <span class="muted">${esc(g.sub)}</span>` : ''}</div>
    ${g.barras.map(b => `<div class="hb-l" title="${esc(b.nome)}: ${esc(b.txt ?? fmt(b.v))}"><div class="hb-t"><div class="hb-b" style="width:${Math.max(0.5, Math.abs(b.v) / max * 100).toFixed(1)}%;background:${b.v < 0 ? '#ec4647' : b.cor}"></div></div><span class="hb-v">${esc(b.txt ?? fmt(b.v))}</span></div>`).join('')}</div>`).join('')}</div>`;
}
const legenda = (itens) => `<div class="lg">${itens.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;
const pct = (a, b) => b ? ((a - b) / Math.abs(b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1, signDisplay: 'always' }) + '%' : '—';
const brlK = (v) => Math.abs(v) >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : brl(v);

async function telaGraficos() {
  const m = $('#main');
  m.innerHTML = '<p class="muted center">Montando gráficos…</p>';
  const [dr, rr, lr] = await Promise.all([sb.from('despesas').select('*').order('data'), sb.from('recebimentos').select('*'), sb.from('leituras').select('*').order('data').order('id')]);
  for (const r of [dr, rr, lr]) if (r.error) throw r.error;
  const desp = dr.data, rec = rr.data, leit = [...lr.data].sort(ordL);
  const lotes = [...S.lotes].sort((a, b) => a.numero - b.numero).slice(-8);
  if (!lotes.length) { m.innerHTML = semLote(); return; }
  const corLote = (l) => COR[lotes.indexOf(l) % 8];
  const nome = (l) => nLote(l) + (l.status === 'aberto' ? ' (parcial)' : '');
  const R = lotes.map(l => {
    const d = desp.filter(x => x.lote_id === l.id), r = rec.filter(x => x.lote_id === l.id);
    const liq = r.reduce((a, x) => a + cents(x.valor_liquido), 0) / 100, gasto = d.reduce((a, x) => a + cents(x.valor), 0) / 100;
    return { l, d, r, liq, gasto, res: liq - gasto, bruto: r.reduce((a, x) => a + cents(x.valor_bruto), 0) / 100 };
  });
  const fech = R.filter(x => x.l.status === 'fechado');
  const ult = fech[fech.length - 1], pen = fech[fech.length - 2];
  const media = fech.length ? fech.reduce((a, x) => a + x.res, 0) / fech.length : 0;
  let html = `<style>
    .hb-g{margin:12px 0 4px}.hb-rot{font-size:14px;font-weight:600;margin-bottom:4px}
    .hb-l{display:flex;align-items:center;gap:8px;margin:2px 0}.hb-t{flex:1;min-width:0}
    .hb-b{height:14px;border-radius:0 4px 4px 0;min-width:2px}.hb-v{font-size:13px;white-space:nowrap;min-width:84px;text-align:right;font-variant-numeric:tabular-nums}
    .lg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--mut);margin:2px 0 4px}.lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
    .vb{display:flex;align-items:flex-end;gap:4px;height:150px;margin-top:8px;padding-top:22px;box-sizing:content-box;border-bottom:1px solid var(--ln)}
    .vb>div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;position:relative}
    .vb .c{width:100%;max-width:34px;background:#f47230;border-radius:4px 4px 0 0;min-height:2px}
    .vb .n{position:absolute;font-size:10px;color:var(--mut);white-space:nowrap;transform:translateY(-16px)}
    .vbx{display:flex;gap:4px}.vbx span{flex:1;min-width:0;text-align:center;font-size:11px;color:var(--mut);padding-top:4px}
    .tbsc{overflow-x:auto}
  </style>`;
  // KPIs
  html += `<div class="kpis">
    <div class="kpi"><small>Resultado ${ult ? nLote(ult.l) : ''}</small><b>${ult ? brlK(ult.res) : '—'}</b></div>
    <div class="kpi"><small>vs lote anterior</small><b style="color:${ult && pen ? (ult.res >= pen.res ? 'var(--ok)' : 'var(--bad)') : 'inherit'}">${ult && pen ? pct(ult.res, pen.res) : '—'}</b></div>
    <div class="kpi"><small>Média por lote</small><b>${fech.length ? brlK(media) : '—'}</b></div></div>`;
  // 1. Resultado por lote
  const cRec = COR[0], cDes = COR[1], cRes = COR[2];
  html += `<div class="card"><h2>Resultado por lote</h2>${legenda([['Recebido (líquido)', cRec], ['Despesas', cDes], ['Resultado', cRes]])}
    ${hbars(R.filter(x => x.liq || x.gasto).map(x => ({ rot: nome(x.l), sub: x.l.data_alojamento ? dataBR(x.l.data_alojamento) : '', barras: [
      { v: x.liq, cor: cRec, nome: 'Recebido' }, { v: x.gasto, cor: cDes, nome: 'Despesas' }, { v: x.res, cor: cRes, nome: 'Resultado' }] })))}
    ${R.filter(x => !x.liq && !x.gasto).map(x => `<p class="muted" style="margin:10px 0 0">${nome(x.l)}: ainda sem lançamentos.</p>`).join('')}
    <p class="muted" style="margin:10px 0 0">Margem: ${R.filter(x => x.liq).map(x => `${nLote(x.l)} ${Math.round(x.res / x.liq * 100)}%`).join(' · ') || '—'} do recebido.</p></div>`;
  // 2. Despesas por categoria x lote
  const catIds = [...new Set(desp.map(d => d.categoria_id))];
  const totCat = (cid, x) => x.d.filter(d => d.categoria_id === cid).reduce((a, d) => a + cents(d.valor), 0) / 100;
  const cats = catIds.map(cid => ({ cid, tot: R.reduce((a, x) => a + totCat(cid, x), 0) })).sort((a, b) => b.tot - a.tot);
  const sel = S.gCat ?? 'todos';
  const Rsel = sel === 'todos' ? R.filter(x => x.d.length) : R.filter(x => String(x.l.id) === sel);
  html += `<div class="card"><div class="split" style="align-items:center"><h2 style="margin:0">Despesas por categoria</h2>
    <select id="gSel" style="width:auto;padding:8px"><option value="todos">Comparar lotes</option>${R.map(x => `<option value="${x.l.id}" ${String(x.l.id) === sel ? 'selected' : ''}>${nLote(x.l)}</option>`).join('')}</select></div>
    ${Rsel.length > 1 ? legenda(Rsel.map(x => [nome(x.l), corLote(x.l)])) : ''}
    ${cats.length ? hbars(cats.filter(c => Rsel.some(x => totCat(c.cid, x))).map(c => ({ rot: cat(c.cid)?.nome || '—', barras: Rsel.map(x => ({ v: totCat(c.cid, x), cor: corLote(x.l), nome: nLote(x.l) })) }))) : '<p class="muted">Sem despesas.</p>'}</div>`;
  // 3. Por mês
  const meses = {};
  desp.forEach(d => { const k = d.data.slice(0, 7); meses[k] = (meses[k] || 0) + cents(d.valor) / 100; });
  const ks = Object.keys(meses).sort().slice(-12);
  if (ks.length) {
    const mx = Math.max(...ks.map(k => meses[k]));
    const nm = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    html += `<div class="card"><h2>Despesas por mês</h2><p class="muted" style="margin:0">Pela data de lançamento da despesa.</p>
      <div class="vb">${ks.map(k => `<div title="${k}: ${brl(meses[k])}"><span class="n" style="bottom:${(meses[k] / mx * 100).toFixed(1)}%">${brlK(meses[k]).replace('R$ ', '')}</span><div class="c" style="height:${(meses[k] / mx * 100).toFixed(1)}%"></div></div>`).join('')}</div>
      <div class="vbx">${ks.map(k => `<span>${nm[Number(k.slice(5)) - 1]}/${k.slice(2, 4)}</span>`).join('')}</div></div>`;
  }
  // 4. Acerto entre sócios
  html += `<div class="card"><h2>Acerto entre sócios</h2><div class="tbsc"><table class="tb"><tr><td class="muted">Lote</td>${S.socios.map(s => `<td class="muted" style="text-align:right">${esc(s.nome)}</td>`).join('')}</tr>
    ${R.map(x => { const A = calcAcerto(x.d, x.r); return `<tr><td>${nome(x.l)}</td>${S.socios.map(s => { const a = A.linhas.find(y => y.s.id === s.id)?.acerto || 0; return `<td style="text-align:right;color:${a > 0 ? 'var(--bad)' : a < 0 ? 'var(--ok)' : 'inherit'}">${a > 0 ? 'devolve ' + brl(a / 100) : a < 0 ? 'recebe ' + brl(-a / 100) : '—'}</td>`; }).join('')}</tr>`; }).join('')}
  </table></div></div>`;
  // 5. Energia e gerador
  const meds = S.medidores.filter(x => x.ativo);
  const temLeit = meds.some(x => R.some(r => consumoNoLote(leit.filter(l => l.medidor_id === x.id), r.l.id) != null));
  html += `<div class="card"><h2>Energia e gerador por lote</h2>`;
  if (!temLeit) html += `<p class="muted">Ainda não há leituras suficientes. Lance as medições dos padrões e horímetros na aba Medições: o consumo aparece aqui a partir da 2ª leitura.</p>`;
  else {
    const Rl = R.filter(r => meds.some(x => consumoNoLote(leit.filter(l => l.medidor_id === x.id), r.l.id) != null));
    html += Rl.length > 1 ? legenda(Rl.map(x => [nome(x.l), corLote(x.l)])) : '';
    for (const tipo of ['energia', 'horimetro']) {
      const ms = meds.filter(x => x.tipo === tipo); if (!ms.length) continue;
      html += hbars(ms.map(x => ({ rot: rotMed(x), barras: Rl.map(r => { const c = consumoNoLote(leit.filter(l => l.medidor_id === x.id), r.l.id) || 0; return { v: c, cor: corLote(r.l), nome: nLote(r.l), txt: `${fmtL(c, x)} ${x.unidade}` }; }) })));
    }
  }
  html += `</div>`;
  m.innerHTML = html;
  $('#gSel').onchange = (e) => { S.gCat = e.target.value; telaGraficos(); };
}

// ---------- Recebimentos (cooperativa) ----------
async function telaReceb() {
  const m = $('#main');
  if (!S.loteId) { m.innerHTML = semLote(); return; }
  const rec = await buscarReceb();
  const l = lote(), fechado = l.status === 'fechado';
  const r0 = S.edit && S.edit._receb ? S.edit : null;
  const so = fechado && !!r0; // lote fechado: só anexos
  let html = avisoFechado() + `<div class="card"><h2>Recebido da cooperativa · ${nLote(l)}</h2>`;
  if (!rec.length) html += `<p class="muted">Nenhum pagamento lançado ainda.</p>`;
  html += `<ul class="list">${rec.map(r => `<li class="item" data-id="${r.id}"><div class="grow"><div class="t">${esc(socio(r.socio_id)?.nome)}${r.fechamento_path ? ' 📄' : ''}${r.foto_path ? ' 🧾' : ''}</div><div class="s">${r.data ? dataBR(r.data) + ' · ' : ''}Bruto ${brl(r.valor_bruto)}${r.obs ? ' · ' + esc(r.obs) : ''}</div>${fechado ? '<span class="tag">toque para ver ou anexar documentos</span>' : ''}</div><div class="v">${brl(r.valor_liquido)}<div class="s">líquido</div></div></li>`).join('')}</ul>`;
  const tot = rec.reduce((a, r) => a + cents(r.valor_liquido), 0);
  if (rec.length) html += `<table class="tb" style="margin-top:6px"><tr class="sum"><td>Valor total recebido</td><td>${brl(tot / 100)}</td></tr></table>`;
  html += `</div>`;
  if (!fechado || so) {
    const dis = so ? 'disabled' : '';
    html += `<form class="card" id="fRec"><h2>${so ? 'Documentos · ' + esc(socio(r0.socio_id)?.nome) : r0 ? 'Editar pagamento' : 'Lançar pagamento'}</h2>
      ${so ? `<p class="muted" style="margin:0">Lote fechado: os valores não mudam, mas dá para anexar ou trocar os documentos.</p>` : `
      <label>Recebido em nome de</label>
      <select name="socio" required>${S.socios.filter(s => s.ativo || s.id === r0?.socio_id).map(s => `<option value="${s.id}" ${s.id === r0?.socio_id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
      <div class="row"><div><label>Valor bruto</label><input name="bruto" inputmode="decimal" placeholder="0,00" value="${fmtInput(r0?.valor_bruto)}" ${dis}></div>
      <div><label>Valor líquido</label><input name="liquido" inputmode="decimal" placeholder="0,00" value="${fmtInput(r0?.valor_liquido)}" required ${dis}></div></div>
      <p class="muted" style="margin:6px 0 0">Líquido = o que caiu na conta, já com os descontos da cooperativa (ração etc.).</p>
      <div class="row"><div><label>Data do crédito</label><input name="data" type="date" value="${r0?.data || hoje()}"></div><div><label>Obs.</label><input name="obs" value="${esc(r0?.obs)}"></div></div>`}
      ${campoFoto('fech', 'Fechamento do lote da cooperativa (PDF ou foto)', r0?.fechamento_path, true, true)}
      ${campoFoto('rec', 'Extrato / comprovante do crédito (PDF ou foto)', r0?.foto_path, true, true)}
      <div id="errRec"></div>
      <button class="btn" type="submit">${so ? 'Salvar documentos' : r0 ? 'Salvar alterações' : 'Salvar pagamento'}</button>
      ${r0 && !so ? `<button class="btn del" type="button" id="btDelR">Excluir</button>` : ''}
      ${r0 ? `<button class="btn sec" type="button" id="btCanR">Cancelar</button>` : ''}
    </form>`;
  }
  m.innerHTML = html;
  $$('.item[data-id]', m).forEach(li => li.onclick = () => { S.edit = { ...rec.find(r => r.id === Number(li.dataset.id)), _receb: true }; telaReceb().then(() => $('#fRec')?.scrollIntoView({ behavior: 'smooth' })); });
  if (!$('#fRec')) return;
  const stF = { blob: null, remover: false }, stR = { blob: null, remover: false };
  ligarFoto('fech', stF, r0?.fechamento_path); ligarFoto('rec', stR, r0?.foto_path);
  if ($('#btCanR')) $('#btCanR').onclick = () => { S.edit = null; telaReceb(); };
  if ($('#btDelR')) $('#btDelR').onclick = async () => {
    if (!(await pergunta('Excluir este pagamento?', 'Excluir', true))) return;
    const { error } = await sb.from('recebimentos').delete().eq('id', r0.id);
    if (error) return toast(erroMsg(error));
    const fs = [r0.foto_path, r0.fechamento_path].filter(Boolean); if (fs.length) await sb.storage.from('comprovantes').remove(fs);
    S.edit = null; toast('Pagamento excluído'); telaReceb();
  };
  $('#fRec').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target), btn = $('button[type=submit]', ev.target);
    let reg;
    if (!so) {
      const liq = parseValor(f.get('liquido')), bruto = f.get('bruto') ? parseValor(f.get('bruto')) : null;
      if (!(liq >= 0) || (bruto !== null && !(bruto >= 0))) { $('#errRec').innerHTML = `<div class="msg bad" style="margin-top:12px">Confira os valores.</div>`; return; }
      reg = { lote_id: S.loteId, socio_id: Number(f.get('socio')), valor_bruto: bruto, valor_liquido: liq, data: f.get('data') || null, obs: String(f.get('obs') || '').trim() || null };
    } else reg = {};
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      reg.fechamento_path = await salvarFoto(stF, r0?.fechamento_path, 'receb-' + S.loteId);
      reg.foto_path = await salvarFoto(stR, r0?.foto_path, 'receb-' + S.loteId);
      const r = r0 ? await sb.from('recebimentos').update(reg).eq('id', r0.id) : await sb.from('recebimentos').insert(reg);
      if (r.error) throw r.error;
      const velhas = [r0?.fechamento_path !== reg.fechamento_path && r0?.fechamento_path, r0?.foto_path !== reg.foto_path && r0?.foto_path].filter(Boolean);
      if (velhas.length) await sb.storage.from('comprovantes').remove(velhas);
      S.edit = null; toast(so ? 'Documentos salvos ✔' : 'Pagamento salvo ✔'); telaReceb();
    } catch (e) { btn.disabled = false; btn.textContent = 'Tentar de novo'; $('#errRec').innerHTML = `<div class="msg bad" style="margin-top:12px">${esc(erroMsg(e))}</div>`; }
  };
}

// ---------- Acerto ----------
function calcAcerto(desp, rec) {
  const socs = S.socios.filter(s => s.ativo || rec.some(r => r.socio_id === s.id) || desp.some(d => d.pago_por === s.id));
  const totLiq = rec.reduce((a, r) => a + cents(r.valor_liquido), 0);
  const pagas = desp.filter(d => d.status_pagamento !== 'a_pagar' && d.pago_por);
  const totDesp = pagas.reduce((a, d) => a + cents(d.valor), 0);
  const resultado = totLiq - totDesp;
  const somaPct = socs.reduce((a, s) => a + Number(s.percentual), 0);
  let usado = 0;
  const linhas = socs.map((s, i) => {
    const cota = i === socs.length - 1 ? resultado - usado : Math.round(resultado * Number(s.percentual) / 100);
    usado += cota;
    const rs = rec.filter(r => r.socio_id === s.id), ds = pagas.filter(d => d.pago_por === s.id);
    const bruto = rs.reduce((a, r) => a + cents(r.valor_bruto), 0), liq = rs.reduce((a, r) => a + cents(r.valor_liquido), 0);
    const totPagas = ds.reduce((a, d) => a + cents(d.valor), 0);
    const saldo = liq - totPagas;
    return { s, rs, ds, bruto, liq, pagas: totPagas, saldo, cota, acerto: saldo - cota };
  });
  return { linhas, totLiq, totDesp, resultado, somaPct, semPag: desp.filter(d => d.status_pagamento !== 'a_pagar' && !d.pago_por), aPagar: desp.filter(d => d.status_pagamento === 'a_pagar') };
}
async function telaAcerto() {
  const m = $('#main');
  if (!S.loteId) { m.innerHTML = semLote(); return; }
  const [desp, rec] = await Promise.all([buscarDespesas(), buscarReceb()]);
  const l = lote(), A = calcAcerto(desp, rec);
  const c = (v) => brl(v / 100);
  let html = avisoFechado();
  if (A.aPagar.length) html += `<div class="msg warn">⚠️ ${A.aPagar.length} conta(s) a prazo ainda a pagar (${c(A.aPagar.reduce((a, d) => a + cents(d.valor), 0))}). Elas entram no acerto quando o pagamento for registrado.</div>`;
  if (A.semPag.length) html += `<div class="msg warn">⚠️ ${A.semPag.length} despesa(s) sem "pago por" (${c(A.semPag.reduce((a, d) => a + cents(d.valor), 0))}). Elas ainda não entram no acerto.</div>`;
  if (Math.abs(A.somaPct - 100) > 0.001) html += `<div class="msg bad">Os percentuais dos sócios somam ${A.somaPct}%. Ajuste em Mais › Cadastros.</div>`;
  if (!rec.length) html += `<div class="msg warn">Lance o que a cooperativa pagou na aba Recebido.</div>`;
  html += `<div class="card"><h2>${nLote(l)} · Resumo</h2><table class="tb">
    <tr><td>Valor total recebido (líquido)</td><td>${c(A.totLiq)}</td></tr>
    <tr><td>Total de despesas</td><td>− ${c(A.totDesp)}</td></tr>
    <tr class="sum"><td>Resultado do lote</td><td>${c(A.resultado)}</td></tr>
    ${A.linhas.map(x => `<tr><td>Parte de ${esc(x.s.nome)} (${Number(x.s.percentual)}%)</td><td>${c(x.cota)}</td></tr>`).join('')}
  </table></div>`;
  for (const x of A.linhas) {
    const cls = x.acerto > 0 ? 'dev' : x.acerto < 0 ? 'rec' : 'zero';
    const txt = x.acerto > 0 ? 'DEVOLVE' : x.acerto < 0 ? 'RECEBE' : 'NADA A ACERTAR';
    html += `<div class="card"><h2>${esc(x.s.nome)}</h2><table class="tb">
      <tr><td>Total valor bruto</td><td>${c(x.bruto)}</td></tr>
      <tr><td>Total líquido</td><td>${c(x.liq)}</td></tr>
      ${x.ds.map(d => `<tr><td>${esc(cat(d.categoria_id)?.nome)}${d.descricao ? ' · ' + esc(d.descricao) : ''} <span class="muted">${dataBR(d.data).slice(0, 5)}</span></td><td>${brl(d.valor)}</td></tr>`).join('')}
      <tr class="sum"><td>Despesas pagas</td><td>${c(x.pagas)}</td></tr>
      <tr><td>Saldo entrada − saída</td><td>${c(x.saldo)}</td></tr>
      <tr class="res"><td>Resultado final individual</td><td>${c(x.cota)}</td></tr>
    </table><div class="acerto ${cls}"><span>${txt}</span><span>${x.acerto ? c(Math.abs(x.acerto)) : ''}</span></div></div>`;
  }
  html += `<div class="noprint"><button class="btn sec" id="btShare">📤 Enviar resumo (WhatsApp)</button>${window.COCO_DEMO ? '' : '<button class="btn sec" onclick="window.print()">🖨️ Imprimir / PDF</button>'}`;
  if (l.status === 'aberto') html += `<button class="btn" id="btFechar">🔒 Fechar ${nLote(l)}</button>`;
  html += `</div>`;
  m.innerHTML = html;
  $('#btShare').onclick = async () => {
    const t = [`🐓 Cocoricó · ${nLote(l)} · Acerto`, '', `Recebido (líquido): ${c(A.totLiq)}`, `Despesas: ${c(A.totDesp)}`, `Resultado: ${c(A.resultado)}`, '',
      ...A.linhas.flatMap(x => [`*${x.s.nome}*`, `Líquido: ${c(x.liq)}`, `Despesas pagas: ${c(x.pagas)}`, `Saldo: ${c(x.saldo)}`, `Resultado individual: ${c(x.cota)}`, x.acerto > 0 ? `➡️ DEVOLVE ${c(x.acerto)}` : x.acerto < 0 ? `⬅️ RECEBE ${c(-x.acerto)}` : 'Nada a acertar', '']),
      ...(A.semPag.length ? [`⚠️ ${A.semPag.length} despesa(s) sem pagador definido`] : []), ...(A.aPagar.length ? [`⚠️ ${A.aPagar.length} conta(s) a pagar ainda fora do acerto`] : [])].join('\n');
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Resumo copiado'); } } catch (_) { }
  };
  const bf = $('#btFechar');
  if (bf) bf.onclick = async () => {
    if (A.aPagar.length) return toast('Ainda há contas a pagar neste lote. Registre os pagamentos antes de fechar.');
    if (A.semPag.length) return toast('Defina quem pagou todas as despesas antes de fechar.');
    if (!(await pergunta(`Fechar ${nLote(l)}? Depois disso ninguém consegue alterar despesas ou recebimentos (dá para reabrir em Mais › Lotes).`, 'Fechar lote'))) return;
    const { error } = await sb.from('lotes').update({ status: 'fechado', fechado_em: new Date().toISOString(), data_retirada: l.data_retirada || hoje() }).eq('id', l.id);
    if (error) return toast(erroMsg(error));
    await carregarBase(); toast('Lote fechado'); render();
  };
}

// ---------- Mais ----------
async function telaMais() {
  const m = $('#main');
  const p = S.perfil;
  const papel = { admin: 'Administrador', socio: 'Sócio', caseiro: 'Caseiro' }[p.papel];
  m.innerHTML = `
  <div class="card"><div class="t" style="font-weight:600">${esc(p.nome)}</div><div class="muted">${esc(p.login)} · ${papel}</div></div>
  <div class="card"><ul class="list">
    ${isGestor() ? `<li class="item" data-go="lotes"><div class="grow"><div class="t">📦 Lotes</div><div class="s">Abrir, editar datas, fechar e reabrir</div></div></li>
    <li class="item" data-go="cad"><div class="grow"><div class="t">🗂️ Cadastros</div><div class="s">Sócios e %, categorias, aviários e medidores</div></div></li>` : ''}
    ${isAdmin() ? `<li class="item" data-go="usuarios"><div class="grow"><div class="t">👥 Usuários</div><div class="s">Logins e permissões</div></div></li>` : ''}
    <li class="item" data-go="senha"><div class="grow"><div class="t">🔑 Trocar minha senha</div></div></li>
    <li class="item" id="sair"><div class="grow"><div class="t" style="color:var(--bad)">Sair</div></div></li>
  </ul></div>
  ${window.COCO_DEMO ? `<button class="btn sec" onclick="window.COCO_RESET()">↺ Restaurar dados de exemplo</button>` : `<p class="muted center">Dica: no celular, use "Adicionar à tela de início" para abrir como app.</p>`}`;
  $$('[data-go]', m).forEach(li => li.onclick = () => { S.tab = li.dataset.go; S.edit = null; render(); });
  $('#sair').onclick = async () => { await sb.auth.signOut(); S.perfil = null; telaLogin(); };
}
function voltarMais() { return `<button class="btn sec sm noprint" style="margin-bottom:12px" onclick="S.tab='mais';S.edit=null;render()">‹ Voltar</button>`; }

async function telaLotes() {
  const m = $('#main');
  const prox = (S.lotes[0]?.numero || 0) + 1;
  const e = S.edit && S.edit._lote ? S.edit : null;
  m.innerHTML = voltarMais() + `
  <form class="card" id="fLote"><h2>${e ? 'Editar ' + nLote(e) : 'Abrir novo lote'}</h2>
    <div class="row"><div><label>Número</label><input name="numero" type="number" min="1" value="${e?.numero || prox}" required></div>
    <div><label>Alojamento</label><input name="aloj" type="date" value="${e?.data_alojamento || (e ? '' : hoje())}"></div></div>
    <label>Retirada pela cooperativa</label><input name="ret" type="date" value="${e?.data_retirada || ''}">
    <label>Obs.</label><input name="obs" value="${esc(e?.obs)}">
    <button class="btn">${e ? 'Salvar' : 'Abrir lote'}</button>
    ${e ? `<button type="button" class="btn sec" id="btCanL">Cancelar</button>` : ''}
  </form>
  <div class="card"><h2>Lotes</h2><ul class="list">${S.lotes.map(l => `<li class="item" style="cursor:default"><div class="grow"><div class="t">${nLote(l)} <span class="tag ${l.status === 'aberto' ? 'ok' : ''}">${l.status}</span></div><div class="s">Alojamento ${dataBR(l.data_alojamento) || '—'} · Retirada ${dataBR(l.data_retirada) || '—'}</div></div>
    <div><button class="btn sec sm" data-ed="${l.id}">Editar</button> ${l.status === 'fechado' ? `<button class="btn sec sm" data-reab="${l.id}">Reabrir</button>` : ''}</div></li>`).join('') || '<p class="muted">Nenhum lote ainda.</p>'}</ul></div>`;
  $$('[data-ed]', m).forEach(b => b.onclick = () => { S.edit = { ...S.lotes.find(l => l.id === Number(b.dataset.ed)), _lote: true }; telaLotes(); window.scrollTo(0, 0); });
  $$('[data-reab]', m).forEach(b => b.onclick = async () => {
    if (!(await pergunta('Reabrir este lote para correções?', 'Reabrir'))) return;
    const { error } = await sb.from('lotes').update({ status: 'aberto', fechado_em: null }).eq('id', Number(b.dataset.reab));
    if (error) return toast(erroMsg(error));
    await carregarBase(); toast('Lote reaberto'); render();
  });
  if ($('#btCanL')) $('#btCanL').onclick = () => { S.edit = null; telaLotes(); };
  $('#fLote').onsubmit = async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.target);
    const reg = { numero: Number(f.get('numero')), data_alojamento: f.get('aloj') || null, data_retirada: f.get('ret') || null, obs: String(f.get('obs') || '').trim() || null };
    const r = e ? await sb.from('lotes').update(reg).eq('id', e.id).select().single() : await sb.from('lotes').insert(reg).select().single();
    if (r.error) return toast(/duplicate/.test(r.error.message) ? 'Já existe um lote com esse número' : erroMsg(r.error));
    S.edit = null; if (!e) S.loteId = r.data.id;
    await carregarBase(); toast(e ? 'Lote salvo' : 'Lote aberto ✔'); render();
  };
}

async function telaCadastros() {
  const m = $('#main');
  const linha = (tipo, x, extra = '') => `<li class="item" style="cursor:default;align-items:center"><div class="grow"><input data-t="${tipo}" data-id="${x.id ?? x.numero}" data-f="nome" value="${esc(x.nome)}"></div>${extra}</li>`;
  m.innerHTML = voltarMais() + `
  <div class="card"><h2>Sócios e divisão do resultado</h2><ul class="list">${S.socios.map(s => linha('socios', s, `<div style="width:92px"><input data-t="socios" data-id="${s.id}" data-f="percentual" inputmode="decimal" value="${Number(s.percentual)}" aria-label="%"></div><span>%</span>`)).join('')}</ul>
    <p class="muted">A soma precisa dar 100%.</p></div>
  <div class="card"><h2>Padrões de energia e horímetros</h2><ul class="list">${S.medidores.map(x => linha('medidores', x, `<span class="muted" style="flex:0 0 auto">${esc(x.unidade)}</span><button type="button" class="chip ${x.ativo ? 'on' : ''}" data-mtg="${x.id}" style="flex:0 0 auto">${x.ativo ? 'Ativo' : 'Inativo'}</button>`)).join('')}</ul>
    <form id="fMed" class="row" style="margin-top:10px;flex-wrap:wrap"><input name="nome" placeholder="Novo medidor" required style="flex:2 1 160px"><select name="tipo" style="flex:1 1 110px"><option value="energia">Energia (kWh)</option><option value="horimetro">Horímetro (h)</option></select><button class="btn sm" style="flex:0 0 auto">Adicionar</button></form></div>
  <div class="card"><h2>Aviários</h2><ul class="list">${S.aviarios.map(x => linha('aviarios', x)).join('')}</ul></div>
  <div class="card"><h2>Categorias de despesa</h2><ul class="list">${S.cats.map(c => `<li class="item" style="cursor:default;display:block">
      <input data-t="categorias" data-id="${c.id}" data-f="nome" value="${esc(c.nome)}">
      <div class="chips" style="margin-top:8px">
        <button type="button" class="chip ${c.pede_aviario ? 'on' : ''}" data-tg="pede_aviario" data-id="${c.id}">Pede aviário</button>
        <button type="button" class="chip ${c.pede_medidor ? 'on' : ''}" data-tg="pede_medidor" data-id="${c.id}">Pede medidor</button>
        <button type="button" class="chip ${c.ativo ? 'on' : ''}" data-tg="ativo" data-id="${c.id}">${c.ativo ? 'Ativa' : 'Inativa'}</button>
      </div></li>`).join('')}</ul>
    <form id="fCat" class="row" style="margin-top:10px"><input name="nome" placeholder="Nova categoria" required><button class="btn sm" style="flex:0 0 auto">Adicionar</button></form></div>`;
  $$('input[data-t]', m).forEach(inp => inp.onchange = async () => {
    const t = inp.dataset.t, k = t === 'aviarios' ? 'numero' : 'id';
    let v = inp.value.trim();
    if (inp.dataset.f === 'percentual') { v = parseValor(v); if (!(v >= 0 && v <= 100)) return toast('Percentual inválido'); }
    if (inp.dataset.f === 'nome' && !v) return toast('O nome não pode ficar vazio');
    const upd = { [inp.dataset.f]: v };
    if (t === 'medidores' && inp.dataset.f === 'nome' && !S.medidores.find(x => x.id === Number(inp.dataset.id))?.codigo) upd.grupo = v;
    const { error } = await sb.from(t).update(upd).eq(k, Number(inp.dataset.id));
    if (error) return toast(erroMsg(error));
    await carregarBase(); toast('Salvo');
  });
  $$('[data-tg]', m).forEach(b => b.onclick = async () => {
    const c = cat(Number(b.dataset.id)), f = b.dataset.tg;
    const { error } = await sb.from('categorias').update({ [f]: !c[f] }).eq('id', c.id);
    if (error) return toast(erroMsg(error));
    await carregarBase(); telaCadastros();
  });
  $$('[data-mtg]', m).forEach(b => b.onclick = async () => {
    const x = S.medidores.find(y => y.id === Number(b.dataset.mtg));
    const { error } = await sb.from('medidores').update({ ativo: !x.ativo }).eq('id', x.id);
    if (error) return toast(erroMsg(error));
    await carregarBase(); telaCadastros();
  });
  $('#fMed').onsubmit = async (ev) => {
    ev.preventDefault(); const fd = new FormData(ev.target), tipo = fd.get('tipo');
    const { error } = await sb.from('medidores').insert({ nome: fd.get('nome').trim(), grupo: fd.get('nome').trim(), tipo, unidade: tipo === 'horimetro' ? 'h' : 'kWh', ordem: 50 });
    if (error) return toast(erroMsg(error));
    await carregarBase(); telaCadastros(); toast('Medidor criado');
  };
  $('#fCat').onsubmit = async (ev) => {
    ev.preventDefault(); const nome = new FormData(ev.target).get('nome').trim();
    const { error } = await sb.from('categorias').insert({ nome, ordem: 50 });
    if (error) return toast(/duplicate/.test(error.message) ? 'Essa categoria já existe' : erroMsg(error));
    await carregarBase(); telaCadastros(); toast('Categoria criada');
  };
}

async function telaUsuarios() {
  const m = $('#main');
  const { data: perfis } = await sb.from('perfis').select('*').order('nome');
  const e = S.edit && S.edit._user ? S.edit : null;
  const papelTxt = { admin: 'Administrador', socio: 'Sócio', caseiro: 'Caseiro' };
  m.innerHTML = voltarMais() + `
  <form class="card" id="fUser"><h2>${e ? 'Editar ' + esc(e.login) : 'Novo usuário'}</h2>
    <label>Usuário (login)</label><input name="login" autocapitalize="none" autocorrect="off" value="${esc(e?.login)}" ${e ? 'readonly' : ''} placeholder="ex.: marlon" required>
    <label>Nome</label><input name="nome" value="${esc(e?.nome)}" required>
    <label>Perfil</label>
    <select name="papel">${['caseiro', 'socio', 'admin'].map(p => `<option value="${p}" ${e?.papel === p ? 'selected' : ''}>${papelTxt[p]}</option>`).join('')}</select>
    <p class="muted" style="margin:6px 0 0">Caseiro: só lança despesas e vê as que ele lançou. Sócio: vê e edita tudo do lote. Administrador: tudo + usuários.</p>
    <label>É qual sócio? (preenche o "pago por" automaticamente)</label>
    <select name="socio"><option value="">Nenhum</option>${S.socios.map(s => `<option value="${s.id}" ${e?.socio_id === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
    <label>${e ? 'Nova senha (deixe em branco para manter)' : 'Senha'}</label><input name="senha" type="text" autocomplete="off" minlength="6" ${e ? '' : 'required'}>
    ${e ? `<label><input type="checkbox" name="ativo" ${e.ativo ? 'checked' : ''} style="width:auto"> Usuário ativo</label>` : ''}
    <div id="errU"></div>
    <button class="btn">${e ? 'Salvar' : 'Criar usuário'}</button>
    ${e ? `<button type="button" class="btn del" id="btDelU">Excluir usuário</button><button type="button" class="btn sec" id="btCanU">Cancelar</button>` : ''}
  </form>
  <div class="card"><h2>Usuários</h2><ul class="list">${(perfis || []).map(p => `<li class="item" data-id="${p.id}"><div class="grow"><div class="t">${esc(p.nome)}</div><div class="s">${esc(p.login)} · ${papelTxt[p.papel]}${p.socio_id ? ' · ' + esc(socio(p.socio_id)?.nome) : ''}</div>${p.ativo ? '' : '<span class="tag warn">inativo</span>'}</div></li>`).join('')}</ul></div>`;
  $$('.item[data-id]', m).forEach(li => li.onclick = () => { S.edit = { ...perfis.find(p => p.id === li.dataset.id), _user: true }; telaUsuarios(); window.scrollTo(0, 0); });
  const chamar = async (body) => {
    const { data, error } = await sb.functions.invoke('usuarios', { body });
    if (data?.erro) throw new Error(data.erro);
    if (error) { let msg = error.message; try { msg = (await error.context.json()).erro || msg; } catch (_) { } throw new Error(msg); }
    return data;
  };
  if ($('#btCanU')) $('#btCanU').onclick = () => { S.edit = null; telaUsuarios(); };
  if ($('#btDelU')) $('#btDelU').onclick = async () => {
    if (!(await pergunta(`Excluir o usuário ${e.login}? As despesas que ele lançou continuam no sistema.`, 'Excluir', true))) return;
    try { await chamar({ acao: 'excluir', login: e.login }); S.edit = null; toast('Usuário excluído'); telaUsuarios(); } catch (x) { toast(x.message); }
  };
  $('#fUser').onsubmit = async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.target), btn = $('button:not([type])', ev.target) || $('button', ev.target);
    btn.disabled = true;
    try {
      await chamar({ login: f.get('login'), nome: f.get('nome'), papel: f.get('papel'), socio_id: f.get('socio') || null, senha: f.get('senha') || '', ativo: e ? f.get('ativo') === 'on' : true });
      S.edit = null; await carregarBase(); toast('Usuário salvo ✔'); telaUsuarios();
    } catch (x) { btn.disabled = false; $('#errU').innerHTML = `<div class="msg bad" style="margin-top:12px">${esc(x.message)}</div>`; }
  };
}

sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && S.perfil) { S.perfil = null; telaLogin(); } });
iniciar().catch(e => telaLogin(erroMsg(e)));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
