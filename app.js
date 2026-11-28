// Cota — app. Lê e grava no Supabase via CotaAPI.
{
const API = window.CotaAPI;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const brl0 = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL', maximumFractionDigits:0});
const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESES_L = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

// ---------- categorias, ícones e reconhecimento ----------
const IC = {
  mercado:'<path d="M3 4h2l2.4 11h10.8l2-8H6.3"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  delivery:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  alimentacao:'<path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M17 21V3c-2.2 1.4-3 4-3 7h3"/>',
  lanches:'<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2 2 0 0 1 0 4H16M8 3v2.5M11.5 3v2.5"/>',
  transporte:'<path d="M4 16v-4l2-5h12l2 5v4z"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/>',
  compras:'<path d="M3.5 12.5 12 4h7v7l-8.5 8.5z"/><circle cx="15.5" cy="7.5" r="1.3"/>',
  lazer:'<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10"/>',
  saude:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  assinaturas:'<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M20 4v4.5h-4.5M4 20v-4.5h4.5"/>',
  estudos:'<path d="M4 18V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0 0 4h14"/>',
  outros:'<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  pendente:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8v.1"/>'
};
const icon = id => `<svg viewBox="0 0 24 24">${IC[id] || IC.outros}</svg>`;
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CATS = [
  {id:'mercado', nome:'Mercado', meta:900, c:'#0d7680', ess:1},
  {id:'alimentacao', nome:'Alimentação', meta:700, c:'#d0631a', ess:1},
  {id:'lanches', nome:'Lanches e bomboniere', meta:250, c:'#8d5a2b'},
  {id:'delivery', nome:'Delivery', meta:400, c:'#c0163f'},
  {id:'transporte', nome:'Transporte', meta:500, c:'#2f62c4', ess:1},
  {id:'compras', nome:'Compras', meta:600, c:'#7c4fc0'},
  {id:'lazer', nome:'Lazer', meta:300, c:'#c99410'},
  {id:'saude', nome:'Saúde', meta:300, c:'#2e9a5e', ess:1},
  {id:'assinaturas', nome:'Assinaturas', meta:150, c:'#5f6b69', ess:1},
  {id:'estudos', nome:'Estudos', meta:300, c:'#a03f7c', ess:1},
  {id:'outros', nome:'Outros', meta:200, c:'#7d7461'}
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
CAT.pendente = {id:'pendente', nome:'A classificar', c:'#8a9694', meta:0};
// palavras-chave (a ordem importa: a primeira que bater vale)
const AUTO = [
  [/AMAZON|MERCADOLIVRE|MERCADO LIVRE|MAGALU|MAGAZINE|SHOPEE|SHEIN|RENNER|RIACHUELO|C&A|ZARA|NETSHOES|CENTAURO|DECATHLON|KABUM|VIVARA|SEPHORA|CASIO|PANDORA|O BOTICARIO|BOTICARIO|NATURA/, 'compras'],
  [/IFOOD|IFD\*|RAPPI|ZE DELIVERY|AIQFOME/, 'delivery'],
  [/UBER|^99 |99APP|99 TECNOLOGIA|POSTO|SHELL|IPIRANGA|PETROBRAS|ESTAPAR|ESTACIONA|PARKING|\bPARK\b|METRO|SPTRANS|BILHETE|SEM PARAR|CONECTCAR|VELOE/, 'transporte'],
  [/DROGA|RAIA|FARMA|PANVEL|PACHECO|PAGUE MENOS|SMART ?FIT|ACADEMIA|BODYTECH|LABORAT|CLINICA/, 'saude'],
  [/NETFLIX|SPOTIFY|APPLE\.COM|ICLOUD|DISNEY|PRIME VIDEO|MAX\.COM|HBO|YOUTUBE|DEEZER|GLOBOPLAY|CHATGPT|OPENAI|CLAUDE|ANTHROPIC|GOOGLE.*ONE|GOOGLE \*YOUTUBE|AMAZON PRIME|PRIMEVIDEO/, 'assinaturas'],
  [/CANTINA|BOMBON|DOCE|PADARIA|PANIF|LANCH|CAFE|CAFÉ|STARBUCKS|SORVET|ACAI|AÇAI|CHOCOLAT|CACAU SHOW|KOPENHAGEN/, 'lanches'],
  [/MERCAD|CARREFOUR|PAO DE ACUCAR|PÃO DE AÇÚCAR|HORTI|ATACAD|ASSAI|OXXO|MINUTO|EXTRA|DIA BRASIL|SONDA|ST MARCHE|EMPORIO|HIROTA/, 'mercado'],
  [/REST|GRILL|BURGER|BURGUER|PIZZ|SUSHI|\bBAR\b|CHOPP|CHURRASC|COZINHA|BISTRO|OUTBACK|MADERO|MCDONALD|MC DONALD|BK |BURGER KING|SUBWAY|HABIB|SPOLETO|COCO BAMBU/, 'alimentacao'],
  [/CINE|SYMPLA|INGRESSO|TEATRO|EVENTIM|SHOW|PARQUE|AIRBNB|DECOLAR|BOOKING|HOTEL|POUSADA|STEAM|PLAYSTATION|XBOX|NINTENDO|GAMES/, 'lazer'],
  [/LIVRARIA|PAPELARIA|KALUNGA|EDUCACAO|EDUCAÇÃO|CURSO|SANAR|MEDCEL|MEDWAY|ESTRATEGIA|AFYA/, 'estudos']
];
const autoCat = raw => { const u = String(raw || '').toUpperCase(); for (const [re, c] of AUTO) if (re.test(u)) return c; return null; };
const pretty = r => String(r).replace(/^(SUMUP|STONE|PAG|PAGSEGURO|MP|EC|PICPAY|IZ)\s*\*\s*/i, '').replace(/[\s-]*\d{3,}$/, '').replace(/\*/g, ' ')
  .toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase()).trim() || r;

// ---------- configuração padrão: vazia (cada pessoa cadastra a sua em Metas → Seu dinheiro) ----------
const CFG0 = {nome:'', entradas:[], contas:[], cartoes:{}, guardar:0};
const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const LOOKS = [[/^nu/, '#7a1fc7', 'Nu'], [/^c6/, 'light-dark(#222222,#7A7A7A)', 'C6'], [/^inter/, '#ff7a00', 'In'], [/^itau/, '#ec7000', 'It'],
  [/^bradesco/, '#cc092f', 'Br'], [/^santander/, '#ec0000', 'Sa'], [/^(bb|bancodobrasil)/, '#f5c400', 'BB'], [/^caixa/, '#005ca9', 'Cx'],
  [/^(xp|rico)/, '#111111', 'XP'], [/^picpay/, '#21c25e', 'PP'], [/^mercadopago/, '#00a6e8', 'MP'], [/^pix/, 'var(--warn)', 'Px']];
const CORES = ['#2f62c4', '#2e9a5e', '#a03f7c', '#7d7461', '#0d7680'];
const cardLook = k => { const n = sem(k); for (const [re, c, sig] of LOOKS) if (re.test(n)) return {c, sig};
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return {c: CORES[h % CORES.length], sig: String(k).slice(0, 2)}; };
// liga o nome que vem do Apple Pay ("Nubank Ultravioleta", "Itaú Personnalité") ao cartão cadastrado ("Nubank", "Itaú")
const cartaoCfg = nm => { const cs = (D.perfil && D.perfil.config.cartoes) || {}; if (cs[nm]) return nm;
  const n = sem(nm); for (const k of Object.keys(cs)) { const kk = sem(k); if (kk && (n.includes(kk) || kk.includes(n))) return k; } return nm; };

// ---------- datas ----------
const hoje = () => new Date();
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const mi = (y, m) => y * 12 + m, ym = i => [Math.floor(i / 12), ((i % 12) + 12) % 12];
const key = (y, m) => y + '-' + String(m + 1).padStart(2, '0');
const iso = (y, m, d) => key(y, m) + '-' + String(d).padStart(2, '0');
const ddmm = (i, d) => String(d).padStart(2, '0') + '/' + MESES[ym(i)[1]];
let T = hoje(), NOWI = mi(T.getFullYear(), T.getMonth()), NOWD = T.getDate();
const atualizarHoje = () => { T = hoje(); NOWI = mi(T.getFullYear(), T.getMonth()); NOWD = T.getDate(); };
const isNow = (y, m) => mi(y, m) === NOWI;

// ---------- estado ----------
const CACHE = 'cota-cache-v1';
let D = {perfil:null, tx:[], regras:{}, pagos:{}, recs:[], token:null};
let oculto = false; try { oculto = localStorage.getItem('cota-oculto') === '1'; } catch (e) {}
const cfg = () => D.perfil.config;
const metasU = () => D.perfil.metas || {};
const meta = id => metasU()[id] ?? CAT[id].meta;
const metaTotal = () => CATS.reduce((a, c) => a + (+meta(c.id) || 0), 0);
const tot = (a, k = 'valor') => a.reduce((s, o) => s + (+o[k] || 0), 0);
const sum = a => a.reduce((s, t) => s + t.v, 0);
const V = s => `<span class="num v">${s}</span>`;
const pctColor = p => p >= 1 ? 'var(--over)' : p >= .8 ? 'var(--warn)' : 'var(--ok)';
const salvarCache = () => { try { localStorage.setItem(CACHE, JSON.stringify(D)); } catch (e) {} };

function meses() { const out = []; for (let i = NOWI - 5; i <= NOWI; i++) out.push(ym(i)); return out; }
let MONTHS = meses(), sel = MONTHS.length - 1;
const cur = () => MONTHS[sel];

function txBase(t) {
  const [y, m, d] = t.data.split('-').map(Number);
  return {id:t.id, y, m:m - 1, d, v:+t.valor, loja:t.loja, categoria:t.categoria, cartao:cartaoCfg(t.cartao), fonte:t.fonte, parcela:t.parcela};
}
// nomes parecidos: "STONE*SAVE MERCADO" ~ "Save", "Netflix" ~ "NETFLIX.COM"
const parecido = (a, b) => { a = sem(pretty(a)); b = sem(pretty(b)); if (a.length < 3 || b.length < 3) return false; return a.includes(b) || b.includes(a) || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5)); };
const diasEntre = (a, b) => Math.round(Math.abs(new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
function recVirtuais() {
  const out = [], hojeISO = iso(T.getFullYear(), T.getMonth(), NOWD);
  for (const r of D.recs) {
    if (!r.ativo && !r.fim) continue;               // removido antes de existir "fim": some de vez
    const [iy, im] = r.inicio.split('-').map(Number), fimI = r.fim ? mi(...r.fim.split('-').map(Number).slice(0, 2).map((x, k) => k ? x - 1 : x)) : NOWI;
    for (let i = Math.max(mi(iy, im - 1), NOWI - 13); i <= Math.min(NOWI, fimI); i++) {
      const [y, m] = ym(i), d = Math.min(r.dia, dim(y, m)), quando = iso(y, m, d);
      if (i === NOWI && d > NOWD) continue;
      if (r.fim && quando > r.fim) continue;
      // a cobrança de verdade (fatura ou Apple Pay) substitui a recorrente "esperada" daquele mês
      const real = D.tx.some(t => t.fonte !== 'recorrente' && t.data.slice(0, 7) === key(y, m) && cartaoCfg(t.cartao) === cartaoCfg(r.cartao) &&
        (parecido(t.loja, r.nome) || (Math.abs(+t.valor - +r.valor) < 0.005 && diasEntre(t.data, quando) <= 3)));
      if (real) continue;
      out.push({id:'rec-' + r.id + '-' + i, rec:r.id, y, m, d, v:+r.valor, loja:r.nome, categoria:r.categoria, cartao:cartaoCfg(r.cartao), fonte:'recorrente'});
    }
  }
  return out;
}
const regra = loja => D.regras[loja];
const catDe = t => t.categoria || (regra(t.loja) && regra(t.loja).categoria) || autoCat(t.loja) || 'pendente';
const nome = t => (regra(t.loja) && regra(t.loja).apelido) || ((t.fonte === 'aprox' || t.fonte === 'banco') ? pretty(t.loja) : t.loja);
let ALL = [];
function recomputar() { ALL = D.tx.map(txBase).concat(recVirtuais()).map(t => ({...t, cat: catDe(t)})); }
const txOf = (y, m) => ALL.filter(t => t.y === y && t.m === m);

// ---------- faturas e vencimentos ----------
const fechaDia = (c, y, m) => Math.min(+c.fecha || 1, dim(y, m));
const vencIdx = t => {
  const c = cfg().cartoes[t.cartao]; if (!c) return mi(t.y, t.m);
  const close = t.d < fechaDia(c, t.y, t.m) ? mi(t.y, t.m) : mi(t.y, t.m) + 1;
  return close + (+c.vence > +c.fecha ? 0 : 1);
};
const fechaDe = (k, vi) => { const c = cfg().cartoes[k], i = +c.vence > +c.fecha ? vi : vi - 1; return {i, d:fechaDia(c, ...ym(i))}; };
const passou = (i, d) => i < NOWI || (i === NOWI && d <= NOWD);
const fatura = (k, vi) => sum(ALL.filter(t => t.cartao === k && vencIdx(t) === vi));
function eventos(vi) {
  const [y, m] = ym(vi), ev = [];
  cfg().contas.forEach(c => ev.push({k:key(y, m) + '|conta|' + c.nome, tipo:'conta', nome:c.nome, v:+c.valor || 0, i:vi, d:Math.min(+c.dia || 1, dim(y, m))}));
  Object.keys(cfg().cartoes).forEach(k => {
    const c = cfg().cartoes[k], f = fechaDe(k, vi);
    ev.push({k:key(y, m) + '|fatura|' + k, tipo:'fatura', cartao:k, nome:'Fatura ' + k, v:fatura(k, vi), i:vi, d:Math.min(+c.vence || 1, dim(y, m)), fechada:passou(f.i, f.d), fecha:f});
  });
  return ev.sort((a, b) => a.d - b.d);
}
const pago = e => D.pagos[e.k] ?? (e.i < NOWI || (e.i === NOWI && e.d < NOWD));

// ---------- UI util ----------
let toastT;
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, err ? 5000 : 2600); }
function sync(txt) { $('#sync').textContent = txt || ''; }
async function acao(fn, okMsg) {
  try { sync('salvando…'); await fn(); sync(''); if (okMsg) toast(okMsg); salvarCache(); }
  catch (e) { sync(''); toast(e.message || 'Não deu para salvar.', true); if (e.status === 401) mostrarLogin(); else carregar(); }
}
const editing = s => document.activeElement && document.activeElement.closest(s);

// ---------- render ----------
function renderHeader() {
  const h = T.getHours();
  $('#greet').textContent = h < 12 ? 'Bom dia,' : h < 18 ? 'Boa tarde,' : 'Boa noite,';
  $('#nome').textContent = cfg().nome || 'tudo bem?';
  $('#months').innerHTML = MONTHS.map(([y, m], i) => `<button type="button" aria-pressed="${i === sel}" data-i="${i}">${MESES[m]}${i === MONTHS.length - 1 ? ' · atual' : ''}</button>`).join('');
  $('#months').scrollLeft = $('#months').scrollWidth;
  document.body.classList.toggle('oculto', oculto); $('#eye').setAttribute('aria-pressed', oculto); $('#eyeSlash').toggleAttribute('hidden', !oculto);
}
function renderHero() {
  const [y, m] = cur(), tx = txOf(y, m), g = sum(tx), M = metaTotal(), days = dim(y, m);
  $('#heroL').textContent = 'Gasto em ' + MESES_L[m];
  $('#heroV').textContent = brl.format(g);
  $('#heroS').innerHTML = 'de ' + V(brl0.format(M)) + ' de orçamento · ' + Math.round(g / M * 100) + '% usado';
  const bar = $('#heroBar'); bar.style.width = Math.min(100, g / M * 100) + '%'; bar.style.background = pctColor(g / M);
  if (!ALL.length) {
    $('#finding').innerHTML = 'Nenhum gasto ainda. Lance um no <b>+</b> ou configure o Atalho do Apple Pay em Metas.';
    $('#stats').innerHTML = ''; return;
  }
  if (isNow(y, m)) {
    const dif = g - M * NOWD / days, rest = Math.max(0, M - g), left = days - NOWD + 1;
    $('#finding').innerHTML = g > M ? 'O orçamento do mês estourou em ' + V(brl0.format(g - M)) + '.' :
      dif > 0 ? 'Você está ' + V(brl0.format(dif)) + ' acima do ritmo do orçamento.' : 'Você está ' + V(brl0.format(-dif)) + ' abaixo do ritmo do orçamento.';
    $('#stats').innerHTML = `<div><small>Pode gastar/dia</small><b>${V(brl0.format(rest / left))}</b></div><div><small>Ainda livre</small><b>${V(brl0.format(rest))}</b></div><div><small>Dias restantes</small><b class="num">${left}</b></div>`;
  } else {
    const dif = g - M, pv = sel > 0 ? sum(txOf(...MONTHS[sel - 1])) : 0;
    $('#finding').innerHTML = 'Mês fechado ' + V(brl0.format(Math.abs(dif))) + (dif > 0 ? ' acima' : ' abaixo') + ' do orçamento.';
    $('#stats').innerHTML = `<div><small>Gastos</small><b class="num">${tx.length}</b></div><div><small>Média/dia</small><b>${V(brl0.format(g / days))}</b></div><div><small>vs. mês anterior</small><b class="num">${pv ? (g > pv ? '+' : '') + Math.round((g / pv - 1) * 100) + '%' : '—'}</b></div>`;
  }
}
function drawChart() {
  const s = $('#chart'), W = s.clientWidth, H = s.clientHeight; if (!W || !H || !D.perfil) return;
  const [y, m] = cur(), days = dim(y, m), upto = isNow(y, m) ? NOWD : days, M = metaTotal();
  const cum = (tx, n) => { const a = Array(n).fill(0); tx.forEach(t => { if (t.d <= n) a[t.d - 1] += t.v; }); for (let i = 1; i < n; i++) a[i] += a[i - 1]; return a; };
  const now = cum(txOf(y, m), days).slice(0, upto);
  const p = ym(mi(y, m) - 1), pd = dim(...p), prev = cum(txOf(...p), pd);
  const maxY = Math.max(M, ...now, ...prev, 1) * 1.12, pl = 4, pr = 8, pt = 24, pb = 24, narrow = W < 420;
  const x = d => pl + (d - 1) / (days - 1) * (W - pl - pr), yy = v => pt + (1 - v / maxY) * (H - pt - pb);
  const line = (a, sc = 1) => a.map((v, i) => (i ? 'L' : 'M') + x(1 + i * sc).toFixed(1) + ',' + yy(v).toFixed(1)).join('');
  const last = now[now.length - 1] || 0, lx = x(now.length), ly = yy(last);
  const ticks = [1, 10, 20, days].map(d => `<text x="${x(d)}" y="${H - 4}" font-size="12" fill="var(--mute)" text-anchor="${d === 1 ? 'start' : d === days ? 'end' : 'middle'}">${d}${narrow && d !== 1 ? '' : ' ' + MESES[m]}</text>`).join('');
  const hide = oculto ? ' style="filter:blur(6px)"' : '';
  s.innerHTML = `<line x1="${pl}" x2="${W - pr}" y1="${yy(M)}" y2="${yy(M)}" stroke="var(--line)" stroke-width="1.5"/>
  <text x="${pl}" y="${yy(M) - 7}" font-size="12" fill="var(--mute)"${hide}>Orçamento ${brl0.format(M)}</text>
  <line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" stroke="var(--line)"/>${ticks}
  ${prev.some(v => v) ? `<path d="${line(prev, (days - 1) / Math.max(1, pd - 1))}" fill="none" stroke="var(--ghost)" stroke-width="2"/>` : ''}
  <path d="M${x(1)},${yy(M / days)}L${x(days)},${yy(M)}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 5" opacity=".6"/>
  <path d="${line(now)}L${lx},${H - pb}L${x(1)},${H - pb}Z" fill="var(--sol)" opacity=".3"/>
  <path d="${line(now)}" fill="none" stroke="var(--mel)" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="${lx}" cy="${ly}" r="6" fill="var(--sol)" stroke="var(--mel)" stroke-width="3"/>
  <text x="${lx}" y="${ly - 12}" font-size="13" font-weight="700" fill="var(--ink)" text-anchor="${lx > W * .72 ? 'end' : lx < W * .2 ? 'start' : 'middle'}"${hide}>${brl0.format(last)}</text>`;
}
function byCat(tx) { return CATS.map(c => { const v = sum(tx.filter(t => t.cat === c.id)); return {...c, v, p: v / (meta(c.id) || 1)}; }).sort((a, b) => b.v - a.v); }
function quando(e) { const n = Math.round((new Date(...ym(e.i), e.d) - new Date(T.getFullYear(), T.getMonth(), NOWD)) / 864e5); return n === 0 ? '<span class="soon">vence hoje</span>' : n === 1 ? '<span class="soon">vence amanhã</span>' : n < 0 ? '<span class="soon">venceu</span>' : n <= 3 ? `<span class="soon">em ${n} dias</span>` : `em ${n} dias`; }
function renderNovos() {
  const pend = {}; ALL.forEach(t => { if (t.cat === 'pendente') { const o = pend[t.loja] = pend[t.loja] || {n:0, v:0}; o.n++; o.v += t.v; } });
  const ks = Object.keys(pend).sort((a, b) => pend[b].n - pend[a].n);
  $('#novosS').hidden = !ks.length;
  if (editing('#novos')) return;
  $('#novos').innerHTML = ks.map(k => `<div class="novo"><p class="raw">${esc(pretty(k))}<small>Chegou como “${esc(k)}” · ${pend[k].n} ${pend[k].n > 1 ? 'compras' : 'compra'} · ${V(brl.format(pend[k].v))}</small></p><div class="novo-f"><input type="text" placeholder="Apelido" aria-label="Apelido para ${esc(k)}" maxlength="40"><select aria-label="Categoria de ${esc(k)}"><option value="">Categoria…</option>${CATS.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select><button class="btn" type="button" data-raw="${esc(k)}">Salvar</button></div></div>`).join('');
}
function renderVenc() {
  const ev = eventos(NOWI).concat(eventos(NOWI + 1)).filter(e => !(e.i === NOWI && e.d < NOWD) || !pago(e)).filter(e => e.v > 0).slice(0, 6);
  $('#venc').innerHTML = ev.length ? ev.map(e => {
    const pg = pago(e), cl = e.tipo === 'fatura' ? cardLook(e.cartao).c : 'var(--mute)';
    const det = e.tipo === 'fatura' ? (e.fechada ? 'fechada' : 'aberta, fecha ' + ddmm(e.fecha.i, e.fecha.d)) : 'conta fixa';
    return `<li class="ev${pg ? ' pago' : ''}"><span class="date"><b style="color:${cl}">${e.d}</b><small>${MESES[ym(e.i)[1]]}</small></span><span class="grow">${esc(e.nome)}<small>${pg ? 'pago' : quando(e)} · ${det}</small></span><span class="amt">${V(brl.format(e.v))}${e.tipo === 'fatura' && !e.fechada ? '<small>até agora</small>' : ''}</span><button class="chk" type="button" data-k="${esc(e.k)}" aria-pressed="${pg}" aria-label="Marcar ${esc(e.nome)} como pago">${CHECK}</button></li>`;
  }).join('') : '<li class="empty">Nada a vencer.</li>';
}
function renderCash() {
  const [y, m] = cur(), vi = mi(y, m), ev = eventos(vi);
  const ent = tot(cfg().entradas), contas = ev.filter(e => e.tipo === 'conta'), fat = ev.filter(e => e.tipo === 'fatura');
  const pix = sum(ALL.filter(t => !cfg().cartoes[t.cartao] && t.y === y && t.m === m));
  const saida = tot(contas, 'v') + tot(fat, 'v') + pix, sobra = ent - saida, g = +cfg().guardar || 0;
  $('#cashT').textContent = 'Dinheiro de ' + MESES_L[m];
  const seg = [[tot(contas, 'v'), 'var(--ghost)'], ...fat.map(f => [f.v, cardLook(f.cartao).c]), [pix, 'var(--warn)'], [Math.max(0, sobra), 'var(--ok)']];
  const base = Math.max(ent, saida, 1), st_ = e => pago(e) ? 'pago' : 'a pagar · dia ' + e.d;
  $('#cash').innerHTML = `<div class="split" style="height:18px">${seg.map(([v, c]) => `<i style="width:${v / base * 100}%;--c:${c}"></i>`).join('')}</div>
  <div class="cl"><span>Entradas <small>${cfg().entradas.length ? cfg().entradas.map(e => esc(e.nome)).join(' + ') : 'cadastre em Metas'}</small></span><b style="color:var(--ok)">${V('+ ' + brl.format(ent))}</b></div>
  <div class="cl"><span>Contas fixas <small>${contas.filter(pago).length} de ${contas.length} pagas</small></span>${V('− ' + brl.format(tot(contas, 'v')))}</div>
  ${fat.map(f => `<div class="cl"><span>Fatura ${esc(f.cartao)} <small>${st_(f)}${f.fechada ? '' : ' · ainda aberta'}</small></span>${V('− ' + brl.format(f.v))}</div>`).join('')}
  <div class="cl"><span>Pix e avulsos</span>${V('− ' + brl.format(pix))}</div>
  <div class="cl tot"><span>${sobra >= 0 ? 'Sobra' : 'Faltou'}</span><span style="color:${sobra < 0 ? 'var(--over)' : sobra >= g ? 'var(--ok)' : 'var(--warn)'}">${V(brl.format(sobra))}</span></div>
  <p class="sub" style="margin:4px 0 0">${sobra < 0 ? 'As saídas passaram das entradas: o mês fechou no vermelho.' : g > 0 ? (sobra >= g ? 'Dá para guardar a meta de ' + V(brl0.format(g)) + ' e ainda sobram ' + V(brl0.format(sobra - g)) + '.' : 'Faltam ' + V(brl0.format(g - sobra)) + ' para guardar a meta de ' + V(brl0.format(g)) + '.') : 'Dentro do orçamento: as entradas cobrem tudo.'}${fat.some(f => !f.fechada) ? ' A fatura aberta ainda pode crescer.' : ''}</p>`;
}
function renderCards() {
  $('#cardsSub').textContent = 'Situação hoje, ' + NOWD + '/' + MESES[T.getMonth()] + '.';
  if (!Object.keys(cfg().cartoes).length) { $('#cards').innerHTML = '<p class="empty" style="padding:0">Cadastre seus cartões em <a href="#metas">Metas → Seu dinheiro</a> para ver faturas e limites.</p>'; return; }
  $('#cards').innerHTML = Object.entries(cfg().cartoes).map(([k, C]) => {
    const L = cardLook(k), openI = vencIdx({cartao:k, y:T.getFullYear(), m:T.getMonth(), d:NOWD}), fo = fechaDe(k, openI);
    const aberta = fatura(k, openI), fe = {k:key(...ym(openI - 1)) + '|fatura|' + k, i:openI - 1, d:+C.vence};
    const fechada = pago(fe) ? 0 : fatura(k, openI - 1), usado = aberta + fechada, lim = +C.lim || 0, pu = lim ? usado / lim : 0;
    return `<div class="kcard"><div class="crow"><span class="av" style="--c:${L.c}">${esc(L.sig)}</span><div class="grow">${esc(k)} Crédito<small>Fecha dia ${C.fecha} · vence dia ${C.vence}</small></div><span class="tag"${pu >= .9 ? ' style="color:var(--over)"' : ''}>${lim ? Math.round(pu * 100) + '% do limite' : 'limite a definir'}</span></div>
    <div class="kgrid">${fechada ? `<span>Fechada · vence ${ddmm(openI - 1, C.vence)}<b class="red">${V(brl.format(fechada))}</b></span>` : ''}<span>Aberta · fecha ${ddmm(fo.i, fo.d)}<b>${V(brl.format(aberta))}</b></span>${lim ? `<span>Disponível de ${V(brl0.format(lim))}<b${pu >= .9 ? ' class="red"' : ''}>${V(brl.format(lim - usado))}</b></span>` : ''}</div>${lim ? `<div class="track"><i style="width:${Math.min(100, pu * 100)}%;background:${pu >= .9 ? 'var(--over)' : L.c}"></i></div>` : ''}</div>`;
  }).join('');
}
function renderInicio() {
  const [y, m] = cur(), tx = txOf(y, m), g = sum(tx) || 1, bc = byCat(tx);
  const al = bc.filter(c => c.p >= .9).sort((a, b) => b.p - a.p);
  $('#alertsS').hidden = !al.length;
  $('#alerts').innerHTML = al.map(c => `<div class="alert" style="--c:${pctColor(c.p)}"><span class="pill num">${Math.round(c.p * 100)}%</span><span>${esc(c.nome)}: ${V(brl0.format(c.v))} de ${V(brl0.format(meta(c.id)))}${c.p >= 1 ? ' — passou ' + V(brl0.format(c.v - meta(c.id))) : ' — restam ' + V(brl0.format(meta(c.id) - c.v))}</span></div>`).join('');
  $('#cats').innerHTML = bc.map(c => `<div class="crow"><span class="av" style="--c:${c.c}">${icon(c.id)}</span><div class="grow"><div class="row-h"><span>${esc(c.nome)} <small>${Math.round(c.v / g * 100)}%</small></span><span><b>${V(brl0.format(c.v))}</b> <small>/ ${V(brl0.format(meta(c.id)))}</small></span></div><div class="track"><i style="width:${Math.min(100, c.p * 100)}%;background:${pctColor(c.p)}"></i></div></div></div>`).join('');
  renderNovos(); renderVenc(); renderCash(); renderCards(); drawChart();
}
function renderRel() {
  const [y, m] = cur(), tx = txOf(y, m), g = sum(tx) || 1;
  const lojas = {}; tx.forEach(t => { const k = nome(t); (lojas[k] = lojas[k] || {v:0, n:0, cat:t.cat}).v += t.v; lojas[k].n++; });
  const top = Object.entries(lojas).sort((a, b) => b[1].v - a[1].v).slice(0, 6);
  $('#top').innerHTML = top.length ? top.map(([k, o]) => `<li><span class="av" style="--c:${CAT[o.cat].c}">${icon(o.cat)}</span><span class="grow">${esc(k)}<small>${o.n} ${o.n > 1 ? 'compras' : 'compra'} · ${esc(CAT[o.cat].nome)}</small></span><span class="amt">${V(brl.format(o.v))}</span></li>`).join('') : '<li class="empty">Sem gastos neste mês.</li>';
  const M = metaTotal(), tots = MONTHS.map(([a, b]) => sum(txOf(a, b))), mx = Math.max(M, ...tots, 1);
  $('#hist').innerHTML = MONTHS.map(([a, b], i) => `<div class="col"><span>${V((tots[i] / 1000).toFixed(1).replace('.', ',') + ' mil')}</span><div class="bar" style="height:${Math.max(1, tots[i] / mx * 78)}%;--c:${tots[i] > M ? 'var(--over)' : i === sel ? 'var(--sol-deep)' : 'var(--ghost)'}"></div><span${i === sel ? ' style="color:var(--ink);font-weight:700"' : ''}>${MESES[b]}</span></div>`).join('');
  const ess = sum(tx.filter(t => CAT[t.cat].ess)), non = sum(tx) - ess;
  $('#equil').innerHTML = `<div class="split"><i style="width:${ess / g * 100}%;--c:var(--ok)"></i><i style="width:${non / g * 100}%;--c:var(--warn)"></i></div>
  <div class="row-h"><span><b style="color:var(--ok)">Essenciais</b> <small>${Math.round(ess / g * 100)}%</small></span><b>${V(brl.format(ess))}</b></div>
  <div class="row-h"><span><b style="color:var(--warn)">Não essenciais</b> <small>${Math.round(non / g * 100)}%</small></span><b>${V(brl.format(non))}</b></div>`;
  const F = [['aprox', 'Apple Pay (automático)', 'var(--mel)'], ['banco', 'Sincronizado do banco', 'var(--ghost)'], ['recorrente', 'Recorrentes', '#7c4fc0'], ['pix', 'Pix', 'var(--warn)'], ['manual', 'Lançado à mão', 'var(--over)']];
  $('#fontes').innerHTML = `<div class="split">${F.map(([k, , c]) => `<i style="width:${sum(tx.filter(t => t.fonte === k)) / g * 100}%;--c:${c}"></i>`).join('')}</div>` + F.map(([k, n, c]) => { const t = tx.filter(u => u.fonte === k); return `<div class="row-h"><span><b style="color:${c === 'var(--ghost)' ? 'var(--mute)' : c}">${n}</b> <small>${t.length} ${t.length === 1 ? 'gasto' : 'gastos'}</small></span><b>${V(brl.format(sum(t)))}</b></div>`; }).join('');
}
function catOpts(v) { return (v === 'pendente' ? '<option value="" selected>A classificar</option>' : '') + CATS.map(c => `<option value="${c.id}"${c.id === v ? ' selected' : ''}>${esc(c.nome)}</option>`).join(''); }
const cartao1 = () => Object.keys(cfg().cartoes)[0] || 'Pix';
function cardOpts(v) { const ks = Object.keys(cfg().cartoes).concat(['Pix']); if (v && !ks.includes(v)) ks.unshift(v); return ks.map(k => `<option${k === v ? ' selected' : ''}>${esc(k)}</option>`).join(''); }
const FONTE = {aprox:['Apple Pay', 'ap'], banco:['Banco', ''], recorrente:['Recorrente', ''], manual:['Manual', ''], pix:['Pix', '']};
function renderTx() {
  const [y, m] = cur(), q = $('#q').value.trim().toLowerCase(), fc = $('#fcat').value;
  const tx = txOf(y, m).filter(t => (!q || nome(t).toLowerCase().includes(q) || t.loja.toLowerCase().includes(q)) && (!fc || t.cat === fc)).sort((a, b) => b.d - a.d || b.v - a.v);
  if (!tx.length) { $('#txs').innerHTML = '<p class="empty">Nenhum gasto encontrado neste mês.</p>'; return; }
  let h = '', lastD = 0;
  for (const t of tx) {
    if (t.d !== lastD) { h += (lastD ? '</ul>' : '') + `<p class="day"><span>${new Date(y, m, t.d).toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'})}</span>${V(brl.format(sum(tx.filter(u => u.d === t.d))))}</p><ul class="list">`; lastD = t.d; }
    const f = FONTE[t.fonte] || FONTE.manual;
    h += `<li class="tx" data-id="${esc(t.id)}"><span class="av" style="--c:${CAT[t.cat].c}">${icon(t.cat)}</span><span class="grow">${esc(nome(t))}${t.parcela ? ' <small style="display:inline">' + esc(t.parcela) + '</small>' : ''}<small><span class="tag ${f[1]}" style="margin:0 6px 0 0">${f[0]}</span>${esc(CAT[t.cat].nome)} · ${esc(t.cartao)}</small></span><span class="amt">${V(brl.format(t.v))}</span></li>`;
  }
  $('#txs').innerHTML = h + '</ul>';
}
function renderMetas() {
  const [y, m] = cur(), bc = byCat(txOf(y, m)), C = 2 * Math.PI * 21;
  $('#ringsT').textContent = 'Cotas de ' + MESES_L[m];
  $('#rings').innerHTML = bc.map(c => `<div class="ring"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="21" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="26" cy="26" r="21" fill="none" stroke="${pctColor(c.p)}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${Math.min(1, c.p) * C} ${C}"/></svg><p>${esc(c.nome)}<small>${Math.round(c.p * 100)}% · ${V(brl0.format(c.v))} de ${V(brl0.format(meta(c.id)))}</small></p></div>`).join('');
  if (!editing('#metas')) $('#metas').innerHTML = CATS.map(c => `<div class="meta-row"><label for="m-${c.id}"><span class="av" style="--c:${c.c}">${icon(c.id)}</span>${esc(c.nome)}</label><input id="m-${c.id}" data-id="${c.id}" type="number" inputmode="decimal" min="0" step="10" value="${meta(c.id)}"></div>`).join('');
  if (!editing('#cfg')) {
    const inp = (path, v, type, lab, ph) => `<input type="${type}" data-p="${esc(path)}" value="${esc(v ?? '')}" aria-label="${esc(lab)}"${type === 'number' ? ' inputmode="decimal" min="0"' : ''}${ph ? ` placeholder="${ph}"` : ''}>`;
    const x = (what, i, lab) => `<button class="x" type="button" data-rm="${what}" data-i="${esc(i)}" aria-label="Remover ${esc(lab)}">×</button>`;
    const add = (what, txt) => `<button class="linkbtn" type="button" data-add="${what}">+ ${txt}</button>`;
    $('#cfg').innerHTML = `<p class="cfg-h">Seu nome</p><div class="cfg-row one">${inp('nome', cfg().nome, 'text', 'Seu nome', 'Como quer ser chamado')}</div>` +
      `<p class="cfg-h">Entradas do mês</p>` + (cfg().entradas.length ? `<div class="cfg-lab"><span>De onde vem</span><span>Valor</span><span>Dia</span><span></span></div>` : '') +
      cfg().entradas.map((e, i) => `<div class="cfg-row">${inp('entradas.' + i + '.nome', e.nome, 'text', 'Nome da entrada')}${inp('entradas.' + i + '.valor', e.valor, 'number', 'Valor de ' + e.nome)}${inp('entradas.' + i + '.dia', e.dia, 'number', 'Dia de ' + e.nome)}${x('entradas', i, e.nome)}</div>`).join('') + add('entradas', 'Adicionar entrada') +
      `<p class="cfg-h">Contas fixas (boletos)</p>` + (cfg().contas.length ? `<div class="cfg-lab"><span>Conta</span><span>Valor</span><span>Vence</span><span></span></div>` : '') +
      cfg().contas.map((e, i) => `<div class="cfg-row">${inp('contas.' + i + '.nome', e.nome, 'text', 'Nome da conta')}${inp('contas.' + i + '.valor', e.valor, 'number', 'Valor de ' + e.nome)}${inp('contas.' + i + '.dia', e.dia, 'number', 'Vencimento de ' + e.nome)}${x('contas', i, e.nome)}</div>`).join('') + add('contas', 'Adicionar conta') +
      `<p class="cfg-h">Cartões de crédito</p>` +
      Object.entries(cfg().cartoes).map(([k, c]) => `<div class="cfg-kh"><p class="cfg-k">${esc(k)}</p>${x('cartoes', k, k)}</div><div class="cfg-lab"><span>Limite</span><span>Fecha dia</span><span>Vence</span><span></span></div><div class="cfg-row">${inp('cartoes.' + k + '.lim', c.lim, 'number', 'Limite ' + k, 'a definir')}${inp('cartoes.' + k + '.fecha', c.fecha, 'number', 'Fechamento ' + k)}${inp('cartoes.' + k + '.vence', c.vence, 'number', 'Vencimento ' + k)}<span></span></div>`).join('') +
      `<div class="cfg-row one addcard"><input id="novoCartao" type="text" maxlength="30" placeholder="Nome do cartão (ex.: Nubank, Itaú)" aria-label="Nome do novo cartão"><button class="btn sec" type="button" data-add="cartoes">Adicionar</button></div>` +
      `<p class="sub" style="margin-top:8px">Use o nome do banco no cartão: o app liga os pagamentos do Apple Pay pelo nome. Fecha dia 31 = último dia do mês.</p>`;
  }
  if (!editing('#guardar')) $('#guardar').value = cfg().guardar || 0;
  const ativos = D.recs.filter(r => r.ativo);
  $('#recs').innerHTML = ativos.length ? ativos.map(r => `<div class="rec-row"><span class="av" style="--c:${CAT[r.categoria] ? CAT[r.categoria].c : '#888'}">${icon(r.categoria)}</span><span class="grow">${esc(r.nome)}<small>dia ${r.dia} · ${esc(r.cartao)} · ${esc((CAT[r.categoria] || CAT.outros).nome)}</small></span><span class="amt">${V(brl.format(+r.valor))}</span><button class="x" type="button" data-rec="${esc(r.id)}" aria-label="Remover ${esc(r.nome)}">×</button></div>`).join('') : '<p class="empty" style="padding:4px 0">Nenhum recorrente ainda.</p>';
  if (!editing('#recF')) { $('#rc').innerHTML = catOpts('assinaturas'); $('#rk').innerHTML = cardOpts(cartao1()); }
  renderAtalho(); renderPush();
  $('#conta').textContent = 'Conectado como ' + ((API.sessao() && API.sessao().user && API.sessao().user.email) || '—') + '.';
  renderEcon();
}
function renderAtalho() {
  const u = API.url + '/functions/v1/gasto';
  $('#atalho').innerHTML = D.token ? `<p class="cfg-h">Endereço (URL)</p><div class="code"><span>${esc(u)}</span><button type="button" data-copy="${esc(u)}">Copiar</button></div>
    <p class="cfg-h">Chave do app (apikey)</p><div class="code"><span>${esc(API.chave)}</span><button type="button" data-copy="${esc(API.chave)}">Copiar</button></div>
    <p class="cfg-h">Sua chave secreta (p_token)</p><div class="code"><span>${esc(D.token)}</span><button type="button" data-copy="${esc(D.token)}">Copiar</button></div>
    <p class="sub" style="margin-top:8px">No Atalho: ação "Obter Conteúdo do URL" com este endereço, método POST, cabeçalho apikey e corpo JSON com p_token, p_valor, p_loja e p_cartao. Gerar de novo invalida a chave anterior.</p>
    <button class="btn sec" type="button" id="gerarTok">Gerar nova chave</button>`
    : `<p class="sub">Ainda não há chave. Gere quando for montar o Atalho.</p><button class="btn" type="button" id="gerarTok">Gerar chave do Atalho</button>`;
}
// ---------- notificações (Web Push) ----------
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const instalado = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
async function pushEstado() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return instalado() ? 'sem-suporte' : 'instalar';
  if (Notification.permission === 'denied') return 'negado';
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'ativo' : 'inativo'; }
  catch (e) { return 'inativo'; }
}
async function renderPush() {
  const st = await pushEstado(), el = $('#push');
  const T = {
    instalar: '<p class="sub">Para receber notificações no iPhone, abra o Cota pelo <b>ícone na tela de início</b> (Safari → Compartilhar → Adicionar à Tela de Início) e volte aqui.</p>',
    'sem-suporte': '<p class="sub">Este aparelho não aceita notificações de apps da web. No iPhone, é preciso iOS 16.4 ou mais novo.</p>',
    negado: '<p class="sub">As notificações foram bloqueadas. Libere em Ajustes → Notificações → Cota e volte aqui.</p>',
    inativo: '<button class="btn" type="button" id="pushOn">Ativar notificações</button>',
    ativo: '<p class="sub" style="color:var(--ok);font-weight:700">Ativadas neste aparelho.</p><div class="acts" style="justify-content:flex-start"><button class="btn" type="button" id="pushTest">Enviar teste</button><button class="btn sec" type="button" id="pushOff">Desativar</button></div>'
  };
  el.innerHTML = T[st] || T.inativo;
}
async function ativarPush() {
  const key = (window.COTA_CONFIG || {}).VAPID_PUBLIC_KEY; if (!key) throw new Error('Falta a chave de notificações no config.js.');
  const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('Permissão negada. Libere em Ajustes → Notificações → Cota.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u(key)});
  const k = sub.toJSON();
  await API.gravar('push_destinos', {endpoint: k.endpoint, p256dh: k.keys.p256dh, auth: k.keys.auth}, 'endpoint');
}
async function desativarPush() {
  const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await API.apagar('push_destinos', 'endpoint=eq.' + encodeURIComponent(sub.endpoint)).catch(() => {}); await sub.unsubscribe(); }
}
$('#push').addEventListener('click', e => {
  if (e.target.closest('#pushOn')) acao(async () => { await ativarPush(); await renderPush(); }, 'Notificações ativadas. Toque em "Enviar teste".');
  if (e.target.closest('#pushOff')) acao(async () => { await desativarPush(); await renderPush(); }, 'Notificações desativadas neste aparelho.');
  if (e.target.closest('#pushTest')) acao(async () => {
    const s = API.sessao(); const r = await fetch(API.url + '/functions/v1/gasto', {method: 'POST', headers: {apikey: API.chave, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json'}, body: '{"teste":true}'});
    const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error('Teste falhou: ' + (j.erro || j.message || ('erro ' + r.status)));
  }, 'Teste enviado. A notificação deve chegar em segundos.');
});

function renderEcon() {
  $('#metaTot').textContent = brl0.format(metaTotal());
  const ent = tot(cfg().entradas), contas = tot(cfg().contas), g = +cfg().guardar || 0, teto = ent - contas - g, L = metaTotal();
  $('#econ').innerHTML = 'Entram ' + V(brl0.format(ent)) + '; tirando as contas fixas (' + V(brl0.format(contas)) + ')' + (g ? ' e o que quer guardar (' + V(brl0.format(g)) + ')' : '') + ', sobram ' + V(brl0.format(teto)) + ' por mês para os cartões. ' +
    (L <= teto ? 'A soma das suas cotas (' + V(brl0.format(L)) + ') cabe, com folga de ' + V(brl0.format(teto - L)) + '.' : 'A soma das suas cotas (' + V(brl0.format(L)) + ') passa desse teto em ' + V(brl0.format(L - teto)) + ': reduza alguma.');
}
let view = 'inicio';
const VIEWS = ['inicio', 'transacoes', 'relatorios', 'metas'];
function renderView() { if (!D.perfil) return; if (view === 'inicio') renderInicio(); if (view === 'transacoes') renderTx(); if (view === 'relatorios') renderRel(); if (view === 'metas') renderMetas(); }
function renderAll() { if (!D.perfil) return; recomputar(); renderHeader(); renderHero(); renderView(); }
function route() {
  view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
  VIEWS.forEach(n => $('#v-' + n).hidden = n !== view);
  document.querySelectorAll('nav.tabs a').forEach(a => a.dataset.v === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  renderView(); window.scrollTo(0, 0);
}

// ---------- dados ----------
async function carregar() {
  atualizarHoje(); MONTHS = meses(); if (sel > MONTHS.length - 1) sel = MONTHS.length - 1;
  sync('atualizando…');
  try {
    const [y0, m0] = ym(NOWI - 14);
    const [perfis, tx, regras, pagos, recs] = await Promise.all([
      API.ler('perfil', 'select=*'),
      API.ler('transacoes', 'select=id,data,valor,loja,categoria,cartao,fonte,parcela&data=gte.' + iso(y0, m0, 1) + '&order=data.desc&limit=5000'),
      API.ler('regras', 'select=loja,categoria,apelido'),
      API.ler('pagamentos', 'select=chave,pago'),
      API.ler('recorrentes', 'select=*&order=dia.asc')
    ]);
    let perfil = perfis[0];
    if (!perfil) { const em = ((API.sessao() || {}).user || {}).email || ''; const nm = em.split('@')[0].split(/[._-]/)[0]; perfil = (await API.inserir('perfil', {config:{...CFG0, nome: nm ? nm[0].toUpperCase() + nm.slice(1) : ''}, metas:{}}))[0]; }
    perfil.config = Object.assign({}, CFG0, perfil.config || {});
    D = {perfil, tx, regras:Object.fromEntries(regras.map(r => [r.loja, r])), pagos:Object.fromEntries(pagos.map(p => [p.chave, p.pago])), recs, token:D.token};
    salvarCache(); sync(''); renderAll(); if (view === 'metas') renderMetas();
    if (perfil.config.orcamento !== metaTotal() || !perfil.config.cotas || CATS.some(c => perfil.config.cotas[c.id] !== (+meta(c.id) || 0))) salvarPerfil();
  } catch (e) {
    sync(D.perfil ? 'offline' : '');
    if (e.status === 401) return mostrarLogin();
    toast(e.message || 'Não deu para carregar.', true);
  }
}
let salvarCfgT;
function salvarPerfil() {
  clearTimeout(salvarCfgT);
  if (D.perfil) { D.perfil.config.orcamento = metaTotal(); D.perfil.config.cotas = Object.fromEntries(CATS.map(c => [c.id, +meta(c.id) || 0])); } // usados nas notificações
  salvarCfgT = setTimeout(() => acao(() => API.alterar('perfil', 'user_id=eq.' + D.perfil.user_id, {config:D.perfil.config, metas:D.perfil.metas, atualizado:new Date().toISOString()})), 700);
}

// ---------- login ----------
let modo = 'entrar'; // entrar | cadastro | esqueci | nova
const TXT = {
  entrar: ['Entrar', 'Use o e-mail e a senha da sua conta Cota.', 'Entrar', 'Ainda não tenho conta'],
  cadastro: ['Criar conta', 'Crie sua conta com e-mail e uma senha de pelo menos 6 caracteres.', 'Criar conta', 'Já tenho conta'],
  esqueci: ['Recuperar senha', 'Digite seu e-mail: vamos mandar um link para você criar uma senha nova.', 'Enviar link', 'Voltar para entrar'],
  nova: ['Nova senha', 'Escolha a senha que você vai usar para entrar no Cota.', 'Salvar senha', '']
};
function modoLogin(m, msg, err) {
  modo = m; const t = TXT[m];
  $('#loginT').textContent = t[0]; $('#loginS').textContent = t[1]; $('#loginB').textContent = t[2];
  $('#loginToggle').textContent = t[3]; $('#loginToggle').hidden = !t[3];
  $('#esqueci').hidden = m !== 'entrar';
  $('#le').closest('label').hidden = m === 'nova'; $('#le').required = m !== 'nova';
  $('#lpF').hidden = m === 'esqueci'; $('#lp').required = m !== 'esqueci';
  $('#lp').autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
  const box = $('#loginMsg'); box.hidden = !msg; box.textContent = msg || ''; box.className = 'msg' + (err ? ' err' : '');
}
function mostrarLogin(msg, err) { $('#app').hidden = true; $('#login').hidden = false; if (msg) modoLogin(modo === 'nova' ? 'nova' : 'entrar', msg, err); }
function mostrarApp() { $('#login').hidden = true; $('#app').hidden = false; }
$('#loginToggle').addEventListener('click', () => modoLogin(modo === 'entrar' ? 'cadastro' : 'entrar'));
$('#esqueci').addEventListener('click', () => modoLogin('esqueci'));
$('#loginF').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#le').value.trim(), senha = $('#lp').value, b = $('#loginB');
  if (!API.configurado) return modoLogin(modo, 'O app ainda não foi ligado ao Supabase (config.js).', true);
  b.disabled = true;
  try {
    if (modo === 'cadastro') {
      const r = await API.cadastrar(email, senha);
      if (r && r.access_token) { await API.entrar(email, senha); iniciar(); }
      else modoLogin('entrar', 'Conta criada! Abra o e-mail de confirmação, toque no link e você volta para cá já com a conta ativa.');
    } else if (modo === 'esqueci') {
      await API.recuperar(email);
      modoLogin('entrar', 'Se esse e-mail tiver conta, chegou um link para criar uma senha nova. Abra no iPhone.');
    } else if (modo === 'nova') {
      await API.novaSenha(senha); $('#lp').value = ''; modo = 'entrar'; toast('Senha salva.'); iniciar();
    } else { await API.entrar(email, senha); $('#lp').value = ''; iniciar(); }
  } catch (err) { modoLogin(modo, err.message, true); }
  finally { b.disabled = false; }
});
$('#sair').addEventListener('click', async () => {
  await API.sair(); try { localStorage.removeItem(CACHE); } catch (e) {}
  D = {perfil:null, tx:[], regras:{}, pagos:{}, recs:[], token:null}; modoLogin('entrar'); mostrarLogin();
});

// ---------- eventos do app ----------
$('#fcat').innerHTML = '<option value="">Todas as categorias</option>' + catOpts('');
$('#months').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.i; renderAll(); } });
$('#eye').addEventListener('click', () => { oculto = !oculto; try { localStorage.setItem('cota-oculto', oculto ? '1' : '0'); } catch (e) {} renderHeader(); drawChart(); });
$('#venc').addEventListener('click', e => {
  const b = e.target.closest('.chk'); if (!b) return;
  const k = b.dataset.k, v = b.getAttribute('aria-pressed') !== 'true';
  D.pagos[k] = v; renderInicio();
  acao(() => API.gravar('pagamentos', {chave:k, pago:v}, 'user_id,chave'));
});
$('#novos').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const row = b.closest('.novo'), sl = row.querySelector('select'), ap = row.querySelector('input').value.trim().slice(0, 40);
  if (!sl.value) { sl.focus(); return; }
  const r = {loja:b.dataset.raw, categoria:sl.value, apelido:ap || null};
  D.regras[r.loja] = r; b.blur(); renderAll();
  acao(() => API.gravar('regras', r, 'user_id,loja'), 'Pronto: ' + (ap || pretty(r.loja)) + ' agora é ' + CAT[r.categoria].nome + '.');
});
$('#q').addEventListener('input', renderTx); $('#fcat').addEventListener('change', renderTx);
$('#metas').addEventListener('input', e => { const i = e.target.closest('input'); if (!i) return; const v = parseFloat(i.value); if (v >= 0) { D.perfil.metas = {...metasU(), [i.dataset.id]:v}; renderHero(); renderMetas(); salvarPerfil(); } });
$('#cfg').addEventListener('input', e => {
  const i = e.target.closest('input[data-p]'); if (!i) return;
  const p = i.dataset.p.split('.'), k = p.pop(); let o = cfg(); p.forEach(s => o = o[s]);
  if (i.type === 'number') {
    if (k === 'lim' && i.value === '') o[k] = null;
    else { const v = parseFloat(i.value); if (!(v >= 0)) return; o[k] = (k === 'dia' || k === 'fecha' || k === 'vence') ? Math.min(31, Math.max(1, Math.round(v))) : v; }
  } else o[k] = i.value.slice(0, 40);
  recomputar(); renderEcon(); salvarPerfil();
});
$('#cfg').addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]'), ad = e.target.closest('[data-add]'); if (!rm && !ad) return;
  const c = cfg();
  if (rm) {
    if (rm.dataset.confirm !== '1') { rm.dataset.confirm = '1'; rm.textContent = '?'; rm.classList.add('danger'); toast('Toque de novo para remover.'); setTimeout(() => { if (rm.isConnected) { rm.dataset.confirm = ''; rm.textContent = '×'; rm.classList.remove('danger'); } }, 3000); return; }
    const w = rm.dataset.rm, i = rm.dataset.i;
    if (w === 'cartoes') delete c.cartoes[i]; else c[w].splice(+i, 1);
  } else {
    const w = ad.dataset.add;
    if (w === 'entradas') c.entradas.push({nome:'', valor:0, dia:1});
    if (w === 'contas') c.contas.push({nome:'', valor:0, dia:10});
    if (w === 'cartoes') { const n = $('#novoCartao').value.replace(/[.]/g, ' ').trim().slice(0, 30); if (!n) { $('#novoCartao').focus(); return; } if (c.cartoes[n]) { toast('Esse cartão já existe.'); return; } c.cartoes[n] = {lim:null, fecha:1, vence:10}; }
  }
  document.activeElement && document.activeElement.blur(); recomputar(); renderMetas(); salvarPerfil();
  if (ad && ad.dataset.add !== 'cartoes') { const ins = $('#cfg').querySelectorAll(`[data-p^="${ad.dataset.add}."]`); const last = ins[ins.length - 3]; if (last) last.focus(); }
});
$('#guardar').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v >= 0) { cfg().guardar = v; renderEcon(); salvarPerfil(); } });
$('#recF').addEventListener('submit', e => {
  e.preventDefault();
  const r = {nome:$('#rn').value.trim().slice(0, 60), valor:Math.round(parseFloat($('#rv').value) * 100) / 100, dia:Math.min(31, Math.max(1, parseInt($('#rd').value, 10))), categoria:$('#rc').value, cartao:$('#rk').value};
  if (!r.nome || !(r.valor > 0) || !r.dia) return;
  acao(async () => { const [n] = await API.inserir('recorrentes', r); D.recs.push(n); $('#recF').reset(); renderAll(); renderMetas(); }, r.nome + ' adicionado.');
});
$('#recs').addEventListener('click', e => {
  const b = e.target.closest('[data-rec]'); if (!b) return;
  if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = '?'; b.classList.add('danger'); toast('Toque de novo para remover.'); setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ''; b.textContent = '×'; b.classList.remove('danger'); } }, 3000); return; }
  const id = b.dataset.rec;
  const fim = iso(T.getFullYear(), T.getMonth(), NOWD);
  acao(async () => { await API.alterar('recorrentes', 'id=eq.' + id, {ativo:false, fim}); const r = D.recs.find(x => x.id === id); if (r) { r.ativo = false; r.fim = fim; } renderAll(); renderMetas(); }, 'Recorrente encerrado. Os meses anteriores continuam com ele.');
});
$('#atalho').addEventListener('click', e => {
  const c = e.target.closest('[data-copy]');
  if (c) { navigator.clipboard.writeText(c.dataset.copy).then(() => toast('Copiado.'), () => toast('Não deu para copiar. Toque e segure para copiar.', true)); return; }
  if (e.target.closest('#gerarTok')) acao(async () => { D.token = await API.rpc('gerar_token_atalho'); renderAtalho(); }, 'Chave gerada.');
});

// ---------- lançar / editar gasto ----------
const dlg = $('#dlg'); let editId = null;
function abrirDlg(t) {
  editId = t ? t.id : null;
  $('#frm').reset(); $('#dlgT').textContent = t ? 'Editar gasto' : 'Novo gasto';
  $('#fc').innerHTML = catOpts(t ? t.cat : 'alimentacao'); $('#fk').innerHTML = cardOpts(t ? t.cartao : cartao1());
  $('#fv').value = t ? t.v : ''; $('#fd').value = t ? t.loja : '';
  $('#fdt').value = t ? iso(t.y, t.m, t.d) : iso(T.getFullYear(), T.getMonth(), NOWD);
  const del = $('#del'); del.hidden = !t; del.textContent = 'Apagar'; del.dataset.confirm = '';
  try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
  if (!t) setTimeout(() => $('#fv').focus(), 50);
}
$('#fab').addEventListener('click', () => abrirDlg(null));
$('#cancel').addEventListener('click', () => dlg.close());
$('#txs').addEventListener('click', e => {
  const li = e.target.closest('li.tx'); if (!li) return;
  const t = ALL.find(x => String(x.id) === li.dataset.id); if (!t) return;
  if (t.rec) { location.hash = '#metas'; toast('Recorrentes se ajustam em Metas → Recorrentes.'); return; }
  abrirDlg(t);
});
$('#frm').addEventListener('submit', e => {
  e.preventDefault();
  const v = Math.round(parseFloat($('#fv').value) * 100) / 100, data = $('#fdt').value, loja = $('#fd').value.trim().slice(0, 80), cat = $('#fc').value, cartao = $('#fk').value;
  if (!(v > 0) || !data || !loja) return;
  dlg.close();
  if (!editId) {
    const row = {data, valor:v, loja, categoria:cat || null, cartao, fonte:cartao === 'Pix' ? 'pix' : 'manual'};
    acao(async () => { const [n] = await API.inserir('transacoes', row); D.tx.unshift(n); const [y, m] = data.split('-').map(Number); const i = MONTHS.findIndex(([a, b]) => a === y && b === m - 1); if (i >= 0) sel = i; renderAll(); }, 'Gasto lançado.');
    return;
  }
  const t = D.tx.find(x => x.id === editId); if (!t) return;
  const auto = (t.fonte === 'aprox' || t.fonte === 'banco') && !t.categoria;
  const patch = {data, valor:v, loja, cartao};
  const mudouCat = cat && cat !== catDe(txBase(t));
  if (!auto) patch.categoria = cat || null;
  acao(async () => {
    const [n] = await API.alterar('transacoes', 'id=eq.' + editId, patch); Object.assign(t, n);
    if (auto && mudouCat) { const r = {loja:t.loja, categoria:cat, apelido:(regra(t.loja) || {}).apelido || null}; await API.gravar('regras', r, 'user_id,loja'); D.regras[t.loja] = r; }
    renderAll();
  }, auto && mudouCat ? 'Salvo. Compras em ' + pretty(t.loja) + ' agora são ' + CAT[cat].nome + '.' : 'Gasto atualizado.');
});
$('#del').addEventListener('click', () => {
  const b = $('#del');
  if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Toque para confirmar'; return; }
  const id = editId; dlg.close();
  acao(async () => { await API.apagar('transacoes', 'id=eq.' + id); D.tx = D.tx.filter(t => t.id !== id); renderAll(); }, 'Gasto apagado.');
});

// ---------- importar fatura (CSV) ----------
// Lê o CSV do Nubank (date,title,amount) e o do C6 (Data de Compra;...;Descrição;Parcela;...;Valor (em R$)), e formatos parecidos.
function lerCSV(txt) {
  txt = txt.replace(/^﻿/, '');
  const prim = txt.split(/\r?\n/).find(l => l.trim()) || '';
  const sep = (prim.match(/;/g) || []).length > (prim.match(/,/g) || []).length ? ';' : (prim.match(/\t/g) || []).length > (prim.match(/,/g) || []).length ? '\t' : ',';
  const linhas = []; let row = [], cel = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cel); cel = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cel); if (row.some(x => x.trim())) linhas.push(row); row = []; cel = ''; }
    else cel += c;
  }
  row.push(cel); if (row.some(x => x.trim())) linhas.push(row);
  return linhas;
}
const numBR = s => { s = String(s || '').replace(/[^\d,.-]/g, ''); if (!s) return NaN; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ''); return parseFloat(s); };
function dataISO(s) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return null;
}
function interpretar(linhas) {
  const h = linhas[0].map(x => sem(x));
  const col = (...res) => { for (const re of res) { const i = h.findIndex(x => re.test(x)); if (i >= 0) return i; } return -1; };
  const iD = col(/^datadecompra/, /^data/, /^date/), iT = col(/^descri/, /^title/, /estabelecimento/, /^historico/, /^lancamento/, /^nome$/);
  const iV = col(/valoremr/, /^valorrs/, /^amount/, /^valor$/, /^valor/), iP = col(/^parcela/);
  if (iD < 0 || iT < 0 || iV < 0) throw new Error('Não reconheci as colunas do arquivo. Ele precisa ter data, descrição e valor.');
  const out = [];
  for (const l of linhas.slice(1)) {
    const data = dataISO(l[iD]), v = numBR(l[iV]); let loja = String(l[iT] || '').trim(), parcela = null;
    if (!data || !loja || !isFinite(v)) continue;
    const m = loja.match(/^(.*?)(?:\s+-\s+Parcela|\s+-)\s+(\d{1,2})\/(\d{1,2})$/i);
    if (m) { loja = m[1].trim(); parcela = (+m[2]) + '/' + (+m[3]); }
    if (iP >= 0) { const p = String(l[iP] || '').match(/(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/); if (p && +p[2] > 1) parcela = (+p[1]) + '/' + (+p[2]); }
    out.push({data, valor:Math.round(Math.abs(v) * 100) / 100, credito:v < 0 || /pagamento recebido|estorno|cr[eé]dito de/i.test(loja), loja:loja.slice(0, 120), parcela});
  }
  if (!out.length) throw new Error('Não encontrei lançamentos neste arquivo.');
  return out;
}
let IMP = [];
// Compara cada linha da fatura com o que já está no app.
//  dup      = mesmo valor, mesmo cartão, mesma data (Apple Pay: ±1 dia) e nome parecido → já existe
//  provavel = mesmo valor, cartão e data, mas nome diferente → provavelmente a mesma compra (Apple Pay x banco)
//  parcelado= "Parcela 1/N" de uma compra que o Apple Pay registrou com o valor cheio → ajusta para a 1ª parcela
// Cada gasto do app só "cancela" uma linha da fatura, então compras iguais no mesmo dia não somem.
function classificarImp(k, padrao) {
  const usados = new Set();
  for (const r of IMP) {
    r.status = r.credito ? 'credito' : 'novo'; r.alvo = null;
    if (r.credito) { if (padrao) r.on = false; continue; }
    const mesmo = t => !usados.has(t.id) && cartaoCfg(t.cartao) === k;
    const np = r.parcela && /^1\//.test(r.parcela) ? +r.parcela.split('/')[1] : 0;
    if (np > 1) {
      const t = D.tx.find(t => mesmo(t) && t.fonte === 'aprox' && !t.parcela && diasEntre(t.data, r.data) <= 2 && Math.abs(+t.valor - r.valor * np) <= Math.max(1, np * 0.05));
      if (t) { r.status = 'parcelado'; r.alvo = t; usados.add(t.id); if (padrao) r.on = true; continue; }
    }
    const cand = D.tx.filter(t => mesmo(t) && Math.abs(+t.valor - r.valor) < 0.005 && diasEntre(t.data, r.data) <= (t.fonte === 'aprox' ? 1 : 0));
    const forte = cand.find(t => parecido(t.loja, r.loja) || (r.parcela && t.parcela === r.parcela));
    const t = forte || cand.find(t => t.fonte === 'aprox');
    if (t) { r.status = forte ? 'dup' : 'provavel'; r.alvo = t; usados.add(t.id); }
    if (padrao) r.on = r.status === 'novo';
  }
}
function renderImp(padrao) {
  const k = $('#impCard').value;
  classificarImp(k, padrao);
  const marcados = IMP.filter(r => r.on), tot = marcados.reduce((s, r) => s + r.valor, 0), conta = s => IMP.filter(r => r.status === s).length;
  $('#impResumo').innerHTML = `<b>${marcados.length}</b> de ${IMP.length} marcados · ${V(brl.format(tot))} no ${esc(k)}` +
    (conta('dup') ? ` · ${conta('dup')} já estavam no app` : '') + (conta('provavel') ? ` · ${conta('provavel')} provavelmente já entraram pelo Apple Pay (confira)` : '') +
    (conta('parcelado') ? ` · ${conta('parcelado')} compra(s) parcelada(s) do Apple Pay serão ajustadas para a 1ª parcela` : '') +
    (conta('credito') ? ` · ${conta('credito')} pagamentos/estornos ignorados` : '');
  $('#impLista').innerHTML = IMP.map((r, i) => {
    const cat = catDe({loja:r.loja, categoria:null}), [y, m, d] = r.data.split('-');
    const al = r.alvo ? esc(nome({loja:r.alvo.loja, fonte:r.alvo.fonte})) + ' em ' + r.alvo.data.slice(8, 10) + '/' + r.alvo.data.slice(5, 7) : '';
    const tag = r.status === 'credito' ? '<span class="tag">pagamento/estorno</span>'
      : r.status === 'dup' ? `<span class="tag">já existe: ${al}</span>`
      : r.status === 'provavel' ? `<span class="tag warn">provável duplicado: ${al}</span>`
      : r.status === 'parcelado' ? `<span class="tag ap">ajusta ${al} (${V(brl.format(+r.alvo.valor))}) para a 1ª parcela</span>`
      : cat === 'pendente' ? '<span class="tag">a classificar</span>' : '';
    return `<label class="imp-row${r.on ? '' : ' off'}"><input type="checkbox" data-i="${i}"${r.on ? ' checked' : ''}${r.status === 'credito' ? ' disabled' : ''}><span class="av" style="--c:${CAT[cat].c}">${icon(cat)}</span><span class="grow">${esc(pretty(r.loja))}${r.parcela ? ' <small style="display:inline">' + esc(r.parcela) + '</small>' : ''}<small>${d}/${m} · ${esc(CAT[cat].nome)} ${tag}</small></span><span class="amt">${V(brl.format(r.valor))}</span></label>`;
  }).join('');
  const n = marcados.length;
  $('#impOk').textContent = n ? 'Importar ' + n + (n === 1 ? ' gasto' : ' gastos') : 'Nada para importar';
  $('#impOk').disabled = !n;
}
$('#impBtn').addEventListener('click', () => $('#impFile').click());
$('#impFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const txt = await f.text();
    IMP = interpretar(lerCSV(txt));
    const ks = Object.keys(cfg().cartoes), nm = sem(f.name + ' ' + txt.slice(0, 300));
    const guess = ks.find(k => nm.includes(sem(k))) || (/datadecompra|finaldocartao/.test(nm) ? ks.find(k => /c6/.test(sem(k))) : null) || ks[0] || 'Pix';
    $('#impCard').innerHTML = cardOpts(guess);
    $('#impNome').textContent = f.name; renderImp(true);
    try { $('#imp').showModal(); } catch (err) { $('#imp').setAttribute('open', ''); }
  } catch (err) { toast(err.message || 'Não consegui ler o arquivo.', true); }
});
$('#impCard').addEventListener('change', () => renderImp(true));
$('#impLista').addEventListener('change', e => { const c = e.target.closest('input[data-i]'); if (!c) return; IMP[+c.dataset.i].on = c.checked; renderImp(false); });
$('#impTodos').addEventListener('click', () => { const alvo = IMP.filter(r => r.status === 'novo' || r.status === 'parcelado'), novo = !alvo.every(r => r.on); alvo.forEach(r => { r.on = novo; }); renderImp(false); });
$('#impCancel').addEventListener('click', () => $('#imp').close());
$('#impOk').addEventListener('click', () => {
  const k = $('#impCard').value, marc = IMP.filter(r => r.on && r.status !== 'credito');
  const ajustes = marc.filter(r => r.status === 'parcelado');
  const rows = marc.filter(r => r.status !== 'parcelado').map(r => ({data:r.data, valor:r.valor, loja:r.loja, cartao:k, fonte:k === 'Pix' ? 'pix' : 'banco', parcela:r.parcela}));
  if (!rows.length && !ajustes.length) return;
  $('#imp').close();
  acao(async () => {
    for (const r of ajustes) { const [n] = await API.alterar('transacoes', 'id=eq.' + r.alvo.id, {valor:r.valor, parcela:r.parcela}); Object.assign(r.alvo, n || {valor:r.valor, parcela:r.parcela}); }
    for (let i = 0; i < rows.length; i += 400) { const n = await API.inserir('transacoes', rows.slice(i, i + 400)); D.tx.push(...n); }
    renderAll(); if (view === 'transacoes') renderTx();
  }, (rows.length ? rows.length + (rows.length === 1 ? ' gasto importado' : ' gastos importados') : 'Nenhum gasto novo') +
     (ajustes.length ? ' · ' + ajustes.length + ' parcelado(s) ajustado(s)' : '') + '.' + (rows.some(r => catDe({loja:r.loja}) === 'pendente') ? ' Classifique os lugares novos no Início.' : ''));
});

// ---------- início ----------
const chartRO = new ResizeObserver(() => drawChart()); chartRO.observe($('#chart'));
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && API.sessao() && D.perfil) carregar(); });
function iniciar() {
  mostrarApp();
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && c.perfil) { D = c; renderAll(); } } catch (e) {}
  route(); carregar();
}
const link = API.configurado ? API.sessaoDoLink() : null;
if (!API.configurado) mostrarLogin('Falta ligar o app ao Supabase: preencha o config.js.', true);
else if (link && link.erro) { modoLogin('entrar', link.erro + ' Peça um link novo.', true); mostrarLogin(); }
else if (link && (link.tipo === 'recovery' || link.tipo === 'invite')) { modoLogin('nova', link.tipo === 'invite' ? 'Bem-vindo ao Cota! Crie sua senha para começar.' : ''); mostrarLogin(); }
else if (API.sessao()) { if (link) toast('E-mail confirmado. Bem-vindo ao Cota!'); iniciar(); }
else mostrarLogin();
}
