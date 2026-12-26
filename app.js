"use strict";
const VERSAO = "1.3.1";
// Dados de 2026 criptografados (AES-GCM). Só abrem com o código, que não está neste repositório.
const COFRE = "NaWP7iShSDbSV7Y1aKkfHI6YT70jcLY0I7sUCOGkgZtKDtFYg+3aSIPcT3kjncY9HdRCrOUlQduAWYgi0NoZ8hQa3A8iGl19/JBympulc+C44sIQ9F5p+FWl9bQW2mXM7jaA9fztiTZ4w22yjjdA6677hDkf1Sk1YnWeMCptBPJaY6rI0AAr+evON2dYFRcr+k8P9QVPep2YbrPDPXjPmEsCIC+/YCctIA3a8RNCUO6eYjP4H8yB8/pLHNISIh5fU5b+VniUezSUHyQ=";
const CHAVE = "ppr_app_dados", CHAVE_PREF = "ppr_app_pref", CHAVE_ORIG = "ppr_app_importado";
const MESES = "JAN FEV MAR ABR MAI JUN JUL AGO SET OUT NOV DEZ".split(" ");
const LONGOS = "Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro".split(" ");
const NIVEIS = { zero: "Zero", min: "Mínimo", intermediate: "Intermediário", target: "Principal", max: "Máximo" };
const CORES = { petroleo: ["Petróleo", "#0f766e", "#134e4a"], azul: ["Azul", "#1d5fbf", "#0b2f63"], roxo: ["Roxo", "#6d28d9", "#3b1676"], laranja: ["Laranja", "#b8410f", "#5f240c"], vinho: ["Vinho", "#9f1d4c", "#561030"], grafite: ["Grafite", "#3d5160", "#22303a"] };
const GRAFICOS = { linha: "Linha", barras: "Barras", variacao: "Variação", faixas: "Faixas", anos: "Anos" };

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const copia = o => JSON.parse(JSON.stringify(o));
const fmt = (n, d = 2) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const curto = n => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const reais = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const sinal = n => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));

/* Aceita "123,45", "1.234,56" e "123.45". Vazio vira null; texto inválido vira NaN. */
function ler(t) {
  t = String(t ?? "").replace(/[R$%\s]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN;
}

const ICONES = {
  painel: '<path d="M4 20h16M7 16v-4M12 16V5M17 16V9"/>',
  meses: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  valor: '<circle cx="12" cy="12" r="9"/><path d="M15 9c-1-2-6-2-6 .7 0 2.600 6 2 6 4.700 0 2.600-5 2.600-6 .5M12 6v12"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  imagem: '<path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15.500" cy="8.500" r="1"/>',
  lua: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5"/>',
  cadeado: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
  nota: '<path d="M5 4h14v11l-5 5H5zM8 9h8M8 13h4"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;

/* ---------- dados ---------- */
let dados = null;           // { v:2, ano, pular, anos:{ "2026":{values,targets,locks,notes} } }
let pref = { cor: "petroleo", modo: "auto", grafico: "linha", moedas: true };
let passado = [], evInstalar = null, salario = "", mesesTrab = 12, alvoMedia = null, cenario = null;

function anoNovo(targets) {
  return { values: Array(12).fill(null), targets: copia(targets), locks: Array(12).fill(false), notes: Array(12).fill("") };
}
/* Todo dado que entra (arquivo ou armazenamento) passa por aqui. */
function limparAno(o) {
  if (!o || !Array.isArray(o.values) || o.values.length !== 12 || !o.targets) throw Error("formato");
  const n = v => v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v);
  const t = {};
  for (const k in NIVEIS) t[k] = n(o.targets[k]) ?? (k === "zero" ? 0 : null);
  if (t.max === null) t.max = t.target;
  if (!metasOk(t)) throw Error("metas");
  return { values: o.values.map(n), targets: t,
    locks: Array.from({ length: 12 }, (_, i) => !!(o.locks && o.locks[i])),
    notes: Array.from({ length: 12 }, (_, i) => String((o.notes && o.notes[i]) || "").slice(0, 300)) };
}
function metasOk(t) {
  return [t.zero, t.min, t.intermediate, t.target, t.max].every((x, i, l) => Number.isFinite(x) && (!i || x >= l[i - 1])) && t.target > 0;
}
function limpar(o) {
  if (o && Array.isArray(o.values)) return { v: 2, ano: "2026", pular: false, anos: { 2026: limparAno(o) } }; // backup do painel antigo
  const anos = {};
  for (const a in (o && o.anos) || {}) if (/^20\d\d$/.test(a)) anos[a] = limparAno(o.anos[a]);
  const l = Object.keys(anos).sort();
  if (!l.length) throw Error("vazio");
  return { v: 2, ano: anos[o.ano] ? String(o.ano) : l[l.length - 1], pular: !!o.pular, anos };
}
const A = () => dados.anos[dados.ano];
function gravar(k, o) {
  try { localStorage.setItem(k, JSON.stringify(o)); return true; }
  catch (e) { avisar("Não foi possível salvar neste aparelho. Faça um backup."); return false; }
}
function mudar(fn, msg) {
  passado.push(JSON.stringify(dados)); if (passado.length > 40) passado.shift();
  fn();
  const ok = gravar(CHAVE, dados); desenhar();
  if (msg && ok) avisar(msg, "Desfazer", desfazer);
}
function desfazer() {
  if (!passado.length) return;
  dados = JSON.parse(passado.pop());
  if (dados) gravar(CHAVE, dados); else try { localStorage.removeItem(CHAVE); } catch (e) {}
  desenhar(); avisar("Alteração desfeita");
}

function resumo(ano = dados.ano) {
  const d = dados.anos[ano], v = d.values, t = d.targets;
  let i = 11; while (i >= 0 && v[i] === null) i--;
  const ult = i < 0 ? null : v[i];
  let j = i - 1; while (j >= 0 && v[j] === null) j--;
  const usados = v.filter(x => x !== null && !(dados.pular && x === 0));
  const media = usados.length ? usados.reduce((a, b) => a + b, 0) / usados.length : null;
  const melhor = usados.length ? Math.max(...usados) : null;
  // Ritmo: variação média por mês nos últimos três meses.
  const k = Math.max(0, i - 3), ritmo = i > 0 && v[k] !== null && i > k && !(v[k] === 0 && k === 0) ? (ult - v[k]) / (i - k) : null;
  return { i, ult, ant: j < 0 ? null : v[j], jAnt: j, usados, media, melhor, iMelhor: v.indexOf(melhor),
    acima: usados.filter(x => x >= t.intermediate).length, restam: 11 - i,
    ritmo, proj: ritmo === null || i === 11 ? null : Math.max(0, ult + ritmo * (11 - i)) };
}
function faixa(v, t = A().targets) {
  if (v === null) return { n: "Sem lançamento", c: "var(--ln)", s: "" };
  if (v >= t.max && t.max > t.target) return { n: "Máximo atingido", c: "var(--bom)", s: "★" };
  if (v >= t.target) return { n: "Meta principal atingida", c: "var(--bom)", s: "★" };
  if (v >= t.intermediate) return { n: "Acima do intermediário", c: "var(--medio)", s: "▲" };
  if (v >= t.min) return { n: "Acima do mínimo", c: "var(--alerta)", s: "●" };
  return { n: "Abaixo do mínimo", c: "var(--ruim)", s: "▼" };
}
const selo = v => { const f = faixa(v); return `<span class="sel"><i style="color:${f.c}">${f.s}</i>${f.n}</span>`; };
const topoEscala = (t, vs = []) => Math.max(t.max, t.target, ...vs.filter(x => x !== null)) * 1.1;

/* ---------- moedas ---------- */
/* Pilha de moedas: o topo fica na altura do resultado; o contorno claro mostra o que falta até a meta. */
function pilha(v, t) {
  const M = topoEscala(t, [v]), base = 246, alt = 196, y = n => base - n / M * alt, tem = v !== null && v > 0;
  const marcas = [];
  [t.zero, t.min, t.intermediate, t.target, t.max].forEach(n => {
    if (!marcas.some(m => m.n === n)) marcas.push({ n, y: y(n), ty: y(n) });
  });
  for (let i = 1; i < marcas.length; i++) marcas[i].ty = Math.min(marcas[i].ty, marcas[i - 1].ty - 17);
  let bordas = ""; for (let k = 14; k < 290; k += 14) bordas += `M12 ${k}a58 14 0 0 0 116 0`;
  const alvo = y(t.target), fundo = y(tem ? v : 0);
  return `<svg class="pilha-moedas" viewBox="0 0 200 266" role="img" aria-label="${v === null ? "Nenhuma moeda, sem resultado" : `Pilha de moedas em ${fmt(v)}%, meta de ${curto(t.target)}%`}">
  <defs><clipPath id="corpo"><path d="M12 -60H128V${base}a58 14 0 0 1 -116 0z"/></clipPath></defs>
  ${!tem || v < t.target ? `<path d="M12 ${alvo}V${fundo}a58 14 0 0 0 116 0V${alvo}" fill="#ffffff14"/><ellipse cx="70" cy="${alvo}" rx="58" ry="14" fill="#ffffff14" stroke="#ffffffa0" stroke-width="2" stroke-dasharray="5 5"/><path d="M12 ${alvo}V${fundo}M128 ${alvo}V${fundo}" stroke="#ffffff70" stroke-width="2" stroke-dasharray="5 5"/>` : ""}
  ${tem ? `<g clip-path="url(#corpo)"><g class="nivel" style="transform:translateY(${y(v)}px)">
   <path d="M12 0V300H128V0z" fill="#f4b400"/><path d="M96 0H128V300H96z" fill="#d99a00" opacity=".55"/><path d="${bordas}" fill="none" stroke="#8a5a00" stroke-width="2"/>
   <ellipse cx="70" cy="0" rx="58" ry="14" fill="#ffd552" stroke="#8a5a00" stroke-width="2"/><ellipse cx="70" cy="0" rx="46" ry="9.5" fill="none" stroke="#c98a00" stroke-width="1.5"/>
   <text transform="translate(70 5.500) scale(1 .5)" text-anchor="middle" font-size="26" font-weight="700" font-family="'Barlow Condensed',sans-serif" fill="#8a5a00">R$</text></g></g>` : `<path d="M12 ${base}a58 14 0 0 0 116 0" fill="none" stroke="#ffffffa0" stroke-width="2"/>`}
  ${marcas.map(m => `<path d="M132 ${m.y}H142L150 ${m.ty}" fill="none" stroke="#fff" stroke-width="2"/><text x="154" y="${m.ty + 5}" fill="#fff" font-size="15" font-weight="600" font-family="Barlow,sans-serif">${curto(m.n)}%</text>`).join("")}
  </svg>`;
}
const moeda = () => `<svg class="moeda" viewBox="0 0 200 212" aria-hidden="true"><circle cx="100" cy="110" r="96" fill="#b87800"/><circle cx="100" cy="100" r="96" fill="#f4b400"/><circle cx="100" cy="100" r="77" fill="#ffd552" stroke="#c98a00" stroke-width="5"/><text x="100" y="134" text-anchor="middle" font-size="98" font-weight="700" font-family="'Barlow Condensed',sans-serif" fill="#7a4e00">R$</text></svg>`;
function animarPilha() {
  chover($(".heroi"), innerWidth > 759 ? 46 : 26);
  const g = $(".heroi .nivel"); if (!g || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const fim = g.style.transform; g.style.transition = "none"; g.style.transform = "translateY(262px)";
  g.getBoundingClientRect(); g.style.transition = ""; g.style.transform = fim;
}

/* Moedas caindo dentro de um elemento. sempre=true repete; senão cada moeda cai uma vez. */
function chover(pai, qtd, sempre) {
  if (!pai || !pref.moedas || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  pai.querySelectorAll(":scope>.chuva").forEach(x => x.remove());
  const c = document.createElement("canvas"); c.className = "chuva"; c.setAttribute("aria-hidden", "true"); pai.prepend(c);
  const g = c.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1); let W, H;
  const medir = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; };
  medir();
  const nova = inicio => { const raio = 9 + Math.random() * 13; return { x: Math.random() * W, y: inicio ? -raio - Math.random() * H * (sempre ? 1.6 : .9) : -raio - Math.random() * 80, raio, v: 90 + raio * 9 + Math.random() * 60, a: Math.random() * 6, giro: 2 + Math.random() * 3, tomba: Math.random() * .8 - .4 }; };
  const ms = Array.from({ length: qtd }, () => nova(true)); let antes = 0;
  const quadro = t => {
    if (!c.isConnected) return;
    if (c.clientWidth !== W || c.clientHeight !== H) medir();
    const dt = Math.min(.05, antes ? (t - antes) / 1000 : 0); antes = t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    let vivas = 0;
    ms.forEach((m, i) => {
      if (m.y > H + m.raio) { if (!sempre) return; m = ms[i] = nova(false); }
      vivas++; if (!sempre) m.v += 260 * dt;
      m.y += m.v * dt; m.a += m.giro * dt;
      const k = Math.cos(m.a), l = Math.max(.12, Math.abs(k)), q = m.raio;
      g.save(); g.translate(m.x, m.y); g.rotate(m.tomba);
      g.fillStyle = "#b87800"; g.beginPath(); g.ellipse(q * .16 * Math.sin(m.a), 0, q * l, q, 0, 0, 7); g.fill();
      g.fillStyle = "#f4b400"; g.beginPath(); g.ellipse(0, 0, q * l, q, 0, 0, 7); g.fill();
      g.fillStyle = "#ffd552"; g.beginPath(); g.ellipse(0, 0, q * l * .78, q * .78, 0, 0, 7); g.fill();
      if (l > .35) { g.scale(l, 1); g.fillStyle = "#7a4e00"; g.font = `700 ${q}px "Barlow Condensed",sans-serif`; g.textAlign = "center"; g.fillText("R$", 0, q * .36); }
      g.restore();
    });
    if (vivas) requestAnimationFrame(quadro); else c.remove();
  };
  requestAnimationFrame(quadro);
}

/* ---------- gráficos ---------- */
function grafico(tipo, W, H) {
  const d = A(), t = d.targets, v = d.values, L = 36, R = 12, T = 20, B = 24;
  const passo = (W - L - R) / 12, X = j => L + passo * (j + .5);
  const abre = `<svg class="graf" viewBox="0 0 ${W} ${H}" height="${H}" tabindex="0" role="img" aria-label="Gráfico: ${GRAFICOS[tipo]}, ${dados.ano}. Use as setas para percorrer os meses." data-l="${L}" data-p="${passo}">`;
  const eixo = MESES.map((m, j) => `<text x="${X(j)}" y="${H - 6}" text-anchor="middle" ${W < 420 ? 'font-size="11"' : ""}>${m}</text>`).join("");
  const guia = `<line class="guia" y1="${T}" y2="${H - B}" stroke="var(--mu)" visibility="hidden"/>`;

  if (tipo === "faixas") {
    const u = resumo().usados, linhas = [[t.target, Infinity], [t.intermediate, t.target], [t.min, t.intermediate], [0, t.min]]
      .filter(([a, b]) => b > a).map(([a, b]) => [faixa(a, { ...t, max: t.target }), u.filter(x => x >= a && x < b).length]);
    const alt = 58, Hh = linhas.length * alt + 6, m = Math.max(1, ...linhas.map(l => l[1]));
    return `<svg class="graf" style="cursor:default" viewBox="0 0 ${W} ${Hh}" height="${Hh}" role="img" aria-label="Meses em cada faixa">` + linhas.map(([f, n], k) =>
      `<text x="4" y="${k * alt + 20}" font-size="15"><tspan style="fill:${f.c}">${f.s}</tspan> ${f.n}</text>
       <rect x="4" y="${k * alt + 28}" width="${n ? Math.max(4, n / m * (W - 90)) : 2}" height="16" rx="4" fill="${f.c}"/>
       <text class="v" x="${n / m * (W - 90) + 14}" y="${k * alt + 41}" font-size="15">${n} ${n === 1 ? "mês" : "meses"}</text>`).join("") + "</svg>";
  }

  if (tipo === "variacao") {
    const df = v.map((x, j) => j && x !== null && v[j - 1] !== null && !(v[j - 1] === 0 && dados.pular) ? x - v[j - 1] : null);
    // Um salto vindo de zero esmagaria os outros meses: a barra é cortada e o valor continua escrito.
    const ab = df.filter(x => x !== null).map(Math.abs).sort((a, b) => a - b);
    if (!ab.length) return `<p class="mu">Lance pelo menos dois meses seguidos para ver a variação.</p>`;
    let lim = ab[ab.length - 1]; const seg = ab[ab.length - 2]; let corte = false;
    if (seg && lim > seg * 5) { lim = seg * 1.5; corte = true; }
    lim = lim || 1;
    const meio = T + 8 + (H - B - T - 16) / 2, esc_ = (H - B - T - 48) / 2 / lim;
    let s = abre + guia + `<line x1="${L}" x2="${W - R}" y1="${meio}" y2="${meio}" stroke="var(--mu)"/>`;
    df.forEach((x, j) => {
      if (x === null) return;
      const passa = Math.abs(x) > lim, h = Math.max(2, Math.min(Math.abs(x), lim) * esc_), larg = Math.min(26, passo - 4);
      const cor = x >= 0 ? "var(--medio)" : "var(--ruim)", y = x >= 0 ? meio - h : meio;
      s += `<rect x="${X(j) - larg / 2}" y="${y}" width="${larg}" height="${h}" rx="3" fill="${cor}"/>`;
      if (passa) s += `<path d="M${X(j) - larg / 2 - 2} ${meio - Math.sign(x) * h * .6 + 4}l${larg + 4} -8" stroke="var(--sup)" stroke-width="4"/>`;
      s += `<text class="v" x="${X(j)}" y="${x >= 0 ? y - 6 : y + h + 15}" text-anchor="middle" font-size="${W < 420 ? 10.500 : 12}">${(x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), passo >= 44 ? 2 : Math.abs(x) >= 100 ? 0 : 1)}</text>`;
    });
    return s + eixo + "</svg>" + (corte ? `<p class="mu" style="padding:4px">A barra com corte está fora de escala.</p>` : "");
  }

  const outros = tipo === "anos" ? Object.keys(dados.anos).filter(a => a !== dados.ano).sort().slice(-3) : [];
  if (tipo === "anos" && !outros.length) return `<p class="mu" style="padding:8px 4px">Quando houver mais de um ano lançado, as linhas aparecem juntas aqui.</p><button class="bt" data-a="novoAno">Criar outro ano</button>`;
  const M = topoEscala(t, v.concat(...outros.map(a => dados.anos[a].values))), Y = n => H - B - n / M * (H - B - T);
  let s = abre + `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ln)"/>`;
  [...new Set([t.min, t.intermediate, t.target, t.max])].forEach(n => s += `<line x1="${L}" x2="${W - R}" y1="${Y(n)}" y2="${Y(n)}" stroke="var(--mu)" stroke-opacity=".6" stroke-dasharray="4 5"/><text x="${L - 6}" y="${Y(n) + 4}" text-anchor="end">${curto(n)}</text>`);
  s += guia;
  const caminho = l => { let p = "", c = "M"; l.forEach((x, j) => { if (x === null) c = "M"; else { p += c + X(j).toFixed(1) + " " + Y(x).toFixed(1); c = "L"; } }); return p; };
  outros.forEach((a, k) => {
    const l = dados.anos[a].values;
    s += `<path d="${caminho(l)}" fill="none" stroke="var(--mu)" stroke-width="2" stroke-dasharray="${["none", "7 4", "2 4"][k]}"/>`;
    l.forEach((x, j) => { if (x !== null) s += `<circle cx="${X(j)}" cy="${Y(x)}" r="4" fill="var(--mu)" stroke="var(--sup)" stroke-width="1.5"/>`; });
  });
  if (tipo === "barras") v.forEach((x, j) => {
    if (x === null) return;
    const larg = Math.min(34, passo - 4), h = Math.max(2, Y(0) - Y(x));
    s += `<path d="M${X(j) - larg / 2} ${Y(0)}v${-(h - Math.min(4, h))}q0 ${-Math.min(4, h)} 4 ${-Math.min(4, h)}h${larg - 8}q4 0 4 ${Math.min(4, h)}V${Y(0)}z" fill="${faixa(x).c}"/><text class="v" x="${X(j)}" y="${Y(x) - 6}" text-anchor="middle" font-size="${W < 420 ? 11 : 13}">${passo >= 44 ? fmt(x) : Math.round(x)}</text>`;
  });
  else {
    const r = resumo();
    s += `<path d="${caminho(v)}" fill="none" stroke="var(--a)" stroke-width="2.500" stroke-linejoin="round"/>`;
    v.forEach((x, j) => { if (x !== null) s += `<circle cx="${X(j)}" cy="${Y(x)}" r="5" fill="var(--a)" stroke="var(--sup)" stroke-width="2"/>`; });
    // Valor em todos os pontos. Em tela estreita os rótulos alternam acima e abaixo para não se encostarem.
    const larga = passo >= 44, rot = (x, y, n, casas, cor) => s += `<text class="v" x="${x}" y="${y}" text-anchor="middle" font-size="${larga ? 13 : 10.5}"${cor ? ` style="fill:${cor}"` : ""}>${fmt(n, casas)}</text>`;
    if (tipo === "linha") v.forEach((x, j) => { if (x !== null) rot(X(j), Y(x) + (larga || j % 2 ? -11 : 19) - (x === 0 && !larga && !(j % 2) ? 30 : 0), x, larga ? 2 : x === 0 ? 0 : 1); });
    else MESES.forEach((_, j) => {
      // Entre anos: o maior valor do mês fica acima da linha e o menor, abaixo.
      const l = [[v[j], ""], ...outros.map(a => [dados.anos[a].values[j], "var(--mu)"])].filter(p => p[0] !== null).sort((a, b) => b[0] - a[0]);
      if (l.length) rot(X(j), Y(l[0][0]) - 11, l[0][0], larga ? 2 : 0, l[0][1]);
      if (l.length > 1) { const p = l[l.length - 1]; rot(X(j), Y(p[0]) + (p[0] === 0 ? -11 : 20), p[0], larga ? 2 : 0, p[1]); }
    });
    if (r.proj !== null && tipo === "linha") s += `<path d="M${X(r.i)} ${Y(r.ult)}L${X(11)} ${Y(Math.min(r.proj, M))}" stroke="var(--a)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="${X(11)}" cy="${Y(Math.min(r.proj, M))}" r="5" fill="var(--sup)" stroke="var(--a)" stroke-width="2"/>`, rot(X(11), Y(Math.min(r.proj, M)) - 11, r.proj, larga ? 2 : 1, "var(--mu)");
  }
  return s + eixo + "</svg>";
}
function legenda(tipo) {
  const f = (c, s, n) => `<span><i style="color:${c}">${s}</i> ${n}</span>`;
  if (tipo === "barras") return f("var(--ruim)", "■", "Abaixo do mínimo") + f("var(--alerta)", "■", "Mínimo") + f("var(--medio)", "■", "Intermediário") + f("var(--bom)", "■", "Meta principal");
  if (tipo === "variacao") return f("var(--medio)", "■", "Subiu") + f("var(--ruim)", "■", "Caiu") + "<span>em pontos percentuais</span>";
  if (tipo === "linha") return f("var(--mu)", "┄", "Metas") + (resumo().proj !== null ? f("var(--a)", "○", "Projeção para dezembro no ritmo atual") : "");
  if (tipo === "anos") return f("var(--a)", "━", dados.ano) + Object.keys(dados.anos).filter(a => a !== dados.ano).sort().slice(-3).map((a, k) => f("var(--mu)", ["━", "╍", "┅"][k], a)).join("");
  return "";
}
function textoMes(j) {
  const v = A().values, x = v[j], a = j ? v[j - 1] : null;
  if (pref.grafico === "anos") return `<b>${LONGOS[j]}</b>: ` + Object.keys(dados.anos).sort().slice(-4).map(y => `${y}: ${dados.anos[y].values[j] === null ? "sem dado" : fmt(dados.anos[y].values[j]) + "%"}`).join(", ");
  if (x === null) return `<b>${LONGOS[j]}</b>: sem lançamento`;
  const f = faixa(x);
  return `<b>${LONGOS[j]}: ${fmt(x)}%</b>${a !== null ? ` (${sinal(x - a)} no mês)` : ""}<br><span class="mu"><i style="font-style:normal;color:${f.c}">${f.s}</i> ${f.n}</span>`;
}
function desenharGrafico() {
  const q = $("#graf"); if (!q) return;
  const W = Math.max(280, q.clientWidth), larga = W > 620;
  q.innerHTML = grafico(pref.grafico, W, larga ? 340 : 250);
  $("#leg").innerHTML = legenda(pref.grafico);
  const l = $("#leit"), r = resumo(), s = q.querySelector("svg[data-p]");
  l.hidden = !s; if (!s) return;
  let atual = Math.max(0, r.i);
  const marcar = j => {
    atual = Math.max(0, Math.min(11, j)); l.innerHTML = textoMes(atual);
    const g = s.querySelector(".guia"), x = Number(s.dataset.l) + s.dataset.p * (atual + .5);
    g.setAttribute("x1", x); g.setAttribute("x2", x); g.setAttribute("visibility", "visible");
  };
  l.innerHTML = textoMes(atual);
  const aponta = e => marcar(Math.floor((e.clientX - s.getBoundingClientRect().left - s.dataset.l) / s.dataset.p));
  s.onpointermove = aponta; s.onpointerdown = aponta;
  s.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); marcar(atual + k); } };
}

/* ---------- telas ---------- */
const TELAS = { painel: "Painel", meses: "Meses", valor: "Receber", ajustes: "Ajustes" };
const tela = () => TELAS[location.hash.slice(1)] ? location.hash.slice(1) : "painel";
const escuro = () => pref.modo === "escuro" || (pref.modo === "auto" && matchMedia("(prefers-color-scheme:dark)").matches);

function aplicarTema() {
  const h = document.documentElement;
  h.dataset.cor = pref.cor; h.toggleAttribute("data-escuro", escuro());
  $("meta[name=theme-color]").content = CORES[pref.cor][2];
}
function numeros(r) {
  const t = A().targets, falta = r.ult === null ? null : t.target - r.ult;
  const it = (n, v, s) => `<div><dt>${n}</dt><dd>${v}${s ? `<small>${s}</small>` : ""}</dd></div>`;
  return `<dl class="nums" style="margin:0">` +
    it("Média do ano", r.media === null ? "—" : fmt(r.media) + "%", `${r.usados.length} ${r.usados.length === 1 ? "mês" : "meses"}${dados.pular ? ", sem os zerados" : ""}`) +
    it("Melhor mês", r.melhor === null ? "—" : fmt(r.melhor) + "%", r.melhor === null ? "" : LONGOS[r.iMelhor]) +
    it("No intermediário ou acima", `${r.acima} de ${r.usados.length}`, "meses lançados") +
    (falta > 0 && r.restam ? it("Para chegar à meta", "+" + fmt(Math.ceil(falta / r.restam * 100 - 1e-6) / 100), `pontos por mês, ${r.restam === 1 ? "no mês que falta" : `nos ${r.restam} meses que faltam`}`)
      : it("Da meta principal", r.ult === null ? "—" : fmt(r.ult / t.target * 100, 1) + "%", "já atingidos")) + "</dl>";
}
function telaPainel() {
  const r = resumo(), t = A().targets, falta = r.ult === null ? 0 : t.target - r.ult, prox = r.i + 1;
  const dif = r.ant === null ? null : r.ult - r.ant;
  return `<div class="heroi"><div>${pilha(r.ult, t)}<div>
   ${r.ult === null ? `<p>${dados.ano}</p><div class="grande">Vazio</div><p>Lance o primeiro resultado para começar a pilha.</p>`
      : `<p>${LONGOS[r.i]} de ${dados.ano}</p><div class="grande">${fmt(r.ult)}<span>%</span></div>${selo(r.ult).replace(/style="[^"]*"/, "")}
     <p>${falta > 0 ? `Faltam <b>${fmt(falta)} pontos</b> para a meta de ${curto(t.target)}%.` : `Meta de ${curto(t.target)}% superada em <b>${fmt(-falta)} pontos</b>.`}${dif === null ? "" : ` ${dif >= 0 ? "Subiu" : "Caiu"} ${fmt(Math.abs(dif))} desde ${LONGOS[r.jAnt].toLowerCase()}.`}</p>`}
   ${prox < 12 && !A().locks[prox] ? `<button class="bt" data-a="mes" data-i="${prox}">Lançar ${LONGOS[prox].toLowerCase()}</button>` : ""}
  </div></div></div>
  <main><section>${numeros(r)}</section>
  <section><h2>Evolução mensal</h2>
   <div class="seg" role="group" aria-label="Tipo de gráfico">${Object.entries(GRAFICOS).map(([k, n]) => `<button data-a="grafico" data-k="${k}" aria-pressed="${pref.grafico === k}">${n}</button>`).join("")}</div>
   <div class="quadro"><div class="leit" id="leit" aria-live="polite"></div><div id="graf"></div><div class="leg" id="leg"></div></div>
  </section>
  ${r.proj !== null ? `<section><h2>Projeção para dezembro</h2><p>No ritmo dos últimos três meses (${sinal(r.ritmo)} ponto${Math.abs(r.ritmo) >= 2 ? "s" : ""} por mês), o ano fecharia em <b>${fmt(r.proj)}%</b>: ${faixa(r.proj).n.toLowerCase()}.</p><p class="mu">É uma conta simples de tendência, não uma previsão oficial.</p></section>` : ""}
  <section><h2>Compartilhar</h2><div class="linha cresce"><button class="bt p" data-a="poster">Pôster</button><button class="bt" data-a="pdf">Relatório em PDF</button><button class="bt" data-a="excel">Planilha Excel</button></div></section></main>`;
}
function telaMeses() {
  const d = A(), r = resumo(), M = topoEscala(d.targets, d.values);
  return `<main><section><h2>Lançamentos de ${dados.ano}</h2><div class="meses">${d.values.map((v, j) => {
    const f = faixa(v);
    return `<button class="mes${v === null ? " vazio" : ""}${j === r.i + 1 ? " prox" : ""}" data-a="mes" data-i="${j}" style="--c:${f.c};--n:${v === null ? 0 : v / M * 100}%">
     <span class="cab">${LONGOS[j]}<span>${d.notes[j] ? ic("nota") : ""}${d.locks[j] ? ic("cadeado") : ""}</span></span>
     <strong>${v === null ? "—" : fmt(v) + "%"}</strong><small><span style="color:${f.c}">${f.s}</span> ${v === null ? "Toque para lançar" : f.n}</small></button>`;
  }).join("")}</div></section>
  <section class="pilha"><label class="troca"><span>Ignorar meses com valor zero na média e nos indicadores</span><input type="checkbox" data-m="pular" ${dados.pular ? "checked" : ""}></label>
  <div class="linha cresce"><button class="bt" data-a="travar">${d.values.some((v, i) => v !== null && !d.locks[i]) ? "Bloquear meses lançados" : "Desbloquear todos"}</button><button class="bt" data-a="desfazer" ${passado.length ? "" : "disabled"}>Desfazer</button></div></section></main>`;
}
function telaValor() {
  const r = resumo(), t = A().targets;
  if (cenario === null) cenario = r.ult ?? t.target;
  if (alvoMedia === null) alvoMedia = t.intermediate;
  return `<main><section class="pilha"><h2>Quanto vou receber?</h2>
   <div class="campos"><label class="campo">Seu salário (R$)<input id="sal" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(salario)}" data-e="salario"></label>
   <label class="campo">Meses trabalhados em ${dados.ano}<select data-m="mesesTrab">${Array.from({ length: 13 }, (_, i) => `<option ${i === mesesTrab ? "selected" : ""}>${i}</option>`).join("")}</select></label></div>
   <div id="pago" aria-live="polite"></div>
   <p class="mu">Estimativa bruta, sem descontos. O salário digitado não é salvo. O valor oficial é o calculado pela empresa.</p></section>
  <div class="duas"><section class="pilha"><h2>E se o resultado final for outro?</h2>
   <label class="campo">Resultado final: <span id="cenN"></span><input type="range" min="0" max="${Math.ceil(topoEscala(t, [r.ult]))}" step="1" value="${cenario}" data-e="cenario"></label><p id="cen"></p></section>
  <section class="pilha"><h2>Média nos meses restantes</h2>
   <label class="campo">Média anual desejada (%)<input inputmode="decimal" value="${curto(alvoMedia)}" data-e="alvoMedia"></label><p id="sim" aria-live="polite"></p></section></div></main>`;
}
function calcular() {
  if (!$("#pago")) return;
  const r = resumo(), t = A().targets, S = ler(salario), conta = p => S * p / 100 * mesesTrab / 12;
  const ok = Number.isFinite(S) && S > 0;
  $("#pago").innerHTML = !ok ? `<p>${salario.trim() && !(S > 0) ? '<span class="erro">Digite só números, por exemplo 3500,00.</span>' : "Digite seu salário para ver a estimativa."}</p>`
    : (r.ult === null ? "<p>Ainda não há resultado lançado neste ano. Veja os valores em cada meta:</p>" : `<p>Com o resultado de ${LONGOS[r.i].toLowerCase()} (${fmt(r.ult)}% do salário)</p><div class="valor">${reais(conta(r.ult))}</div>`) +
    `<table class="tab"><thead><tr><th>Se o ano fechar em</th><th>Você recebe</th></tr></thead><tbody>${[...new Map([[t.min, "Mínimo"], [t.intermediate, "Intermediário"], [t.max, "Máximo"], [t.target, "Principal"]]).entries()].sort((a, b) => a[0] - b[0]).map(([p, n]) => `<tr><td>${n} (${curto(p)}%)</td><td>${reais(conta(p))}</td></tr>`).join("")}</tbody></table>`;
  $("#cenN").textContent = curto(cenario) + "%";
  $("#cen").innerHTML = (ok ? `Você receberia <b>${reais(conta(cenario))}</b>. ` : "") + (r.ult === null ? "" : Math.abs(cenario - r.ult) < .005 ? "É o resultado atual." : `São ${sinal(cenario - r.ult)} pontos em relação ao resultado atual.`);
  const falta = A().values.filter(x => x === null).length, g = alvoMedia, s = $("#sim");
  if (!falta) s.textContent = "Todos os meses já foram lançados.";
  else if (!Number.isFinite(g)) s.textContent = "Digite a média desejada, por exemplo 200.";
  else {
    const n = (g * (r.usados.length + falta) - r.usados.reduce((a, b) => a + b, 0)) / falta;
    s.innerHTML = n <= 0 ? "Essa média já está garantida." : `É preciso uma média de <b>${fmt(n)}%</b> ${falta === 1 ? "no mês restante" : `nos ${falta} meses restantes`}.${r.melhor !== null && n > r.melhor ? " Isso está acima do melhor mês do ano." : ""}`;
  }
}
function telaAjustes() {
  const t = A().targets, inst = matchMedia("(display-mode:standalone)").matches || navigator.standalone;
  const ult = pref.backup ? new Date(pref.backup).toLocaleDateString("pt-BR") : null;
  let orig = false; try { orig = !!localStorage.getItem(CHAVE_ORIG); } catch (e) {}
  return `<main>${inst ? "" : `<section class="pilha"><h2>Instalar no aparelho</h2><p>Instalado, o painel abre em tela cheia e funciona sem internet.</p>${evInstalar ? '<button class="bt p" data-a="instalar">Instalar o app</button>' : `<p class="mu">${/iphone|ipad/i.test(navigator.userAgent) ? "No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início." : "No menu do Chrome (três pontos), toque em Adicionar à tela inicial e depois em Instalar."}</p>`}</section>`}
  <div class="duas"><section><h2>Aparência</h2>
   <div class="seg" role="group" aria-label="Modo">${[["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([k, n]) => `<button data-a="modo" data-k="${k}" aria-pressed="${pref.modo === k}">${n}</button>`).join("")}</div>
   <div class="cores">${Object.entries(CORES).map(([k, [n, , p]]) => `<button data-a="cor" data-k="${k}" aria-pressed="${pref.cor === k}"><i style="--p:${p}"></i>${n}</button>`).join("")}</div>
   <label class="troca" style="margin-top:12px"><span>Moedas caindo</span><input type="checkbox" data-m="moedas" ${pref.moedas ? "checked" : ""}></label></section>
  <section><h2>Metas de ${dados.ano}</h2><form data-f="metas" class="pilha"><div class="campos" style="grid-template-columns:1fr 1fr">${Object.entries(NIVEIS).map(([k, n]) => `<label class="campo">${n} (%)<input name="${k}" inputmode="decimal" value="${curto(t[k])}"></label>`).join("")}</div>
   <p class="erro" role="alert"></p><button class="bt p">Salvar metas</button></form></section>
  <section class="pilha"><h2>Seus dados</h2><p class="mu">Os dados ficam só neste aparelho. Faça um backup depois de cada lançamento. ${ult ? `Último backup: ${ult}.` : "Você ainda não fez backup neste aparelho."}</p>
   <div class="linha cresce"><button class="bt p" data-a="backup">Fazer backup</button><button class="bt" data-a="importar">Importar arquivo</button><button class="bt" data-a="codigo">Abrir dados com código</button></div>
   <div class="linha cresce"><button class="bt" data-a="desfazer" ${passado.length ? "" : "disabled"}>Desfazer</button>${orig ? '<button class="bt" data-a="restaurar">Voltar aos dados importados</button>' : ""}</div></section>
  <section class="pilha"><h2>Anos</h2><p class="mu">Cada ano guarda os próprios resultados e metas.</p><div class="linha cresce"><button class="bt" data-a="novoAno">Criar outro ano</button><button class="bt r" data-a="apagarAno">Apagar ${dados.ano}</button></div></section></div>
  <p class="mu" style="padding-top:16px">Painel PPR, versão ${VERSAO}</p></main>`;
}
function telaOla() {
  return `<div class="ola"><div>${moeda()}
   <h1>Painel PPR</h1><p>Acompanhe o resultado de cada mês, quanto falta para a meta e quanto você pode receber.</p>
   <button class="bt o" data-a="codigo">Abrir meus dados de 2026</button><button class="bt" data-a="importar">Importar um arquivo</button><button class="bt" data-a="zero">Começar do zero</button>
   <p style="margin-top:14px;font-size:14px;color:#ffffffcc">Aceita o backup ou o arquivo HTML do painel antigo. Os dados ficam só neste aparelho.</p></div></div>`;
}
function desenhar() {
  aplicarTema();
  document.body.classList.toggle("menu", !!dados);
  if (!dados) { $("#app").innerHTML = telaOla(); chover($(".ola"), innerWidth > 759 ? 34 : 18, true); return; }
  const n = tela(), anos = Object.keys(dados.anos).sort();
  $("#app").innerHTML = `<header class="topo"><h1>PPR</h1><select data-m="ano" aria-label="Ano">${anos.map(a => `<option ${a === dados.ano ? "selected" : ""}>${a}</option>`).join("")}<option value="+">Outro ano…</option></select>
   <span class="fim"><button class="bt" data-a="claroEscuro" aria-label="Mudar para tema ${escuro() ? "claro" : "escuro"}">${ic(escuro() ? "sol" : "lua")}</button><button class="bt" data-a="poster" aria-label="Gerar pôster">${ic("imagem")}</button></span></header>` +
    { painel: telaPainel, meses: telaMeses, valor: telaValor, ajustes: telaAjustes }[n]() +
    `<nav aria-label="Seções">${Object.entries(TELAS).map(([k, t]) => `<a href="#${k}" ${k === n ? 'aria-current="page"' : ""}>${ic(k)}${t}</a>`).join("")}</nav>`;
  if (n === "painel") desenharGrafico();
  if (n === "valor") calcular();
}

/* ---------- avisos e folhas ---------- */
let tAviso;
function avisar(msg, botao, fn, fica) {
  const a = $("#aviso"); a.innerHTML = `<span>${esc(msg)}</span>${botao ? `<button>${esc(botao)}</button>` : ""}`; a.className = "on";
  if (botao) a.querySelector("button").onclick = () => { a.className = ""; fn(); };
  clearTimeout(tAviso); if (!fica) tAviso = setTimeout(() => a.className = "", 6000);
}
const folha = $("#folha");
function abrir(titulo, html) {
  folha.innerHTML = `<div class="dlg pilha"><div class="cab"><h2>${titulo}</h2><button class="bt x" data-a="fechar" aria-label="Fechar">${ic("x")}</button></div>${html}</div>`;
  folha.setAttribute("aria-label", titulo); if (!folha.open) folha.showModal();
}
folha.addEventListener("click", e => { if (e.target === folha) folha.close(); });
function confirmar(titulo, texto, botao, fn) {
  abrir(titulo, `<p>${texto}</p><div class="linha cresce"><button class="bt" data-a="fechar">Cancelar</button><button class="bt p" id="sim_">${botao}</button></div>`);
  $("#sim_").onclick = () => { folha.close(); fn(); };
}

function abrirMes(i) {
  const d = A(), v = d.values[i], tr = d.locks[i];
  abrir(`${LONGOS[i]} de ${dados.ano}`, `<form data-f="mes" data-i="${i}" class="pilha">
   <label class="campo">Resultado (%)<input class="num" name="v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${v === null ? "" : fmt(v).replace(/\./g, "")}" ${tr ? "disabled" : ""}></label>
   <p id="previa" class="mu" aria-live="polite"></p><p class="erro" role="alert"></p>
   <label class="campo">Observação (opcional)<textarea name="n" rows="2" maxlength="300" ${tr ? "disabled" : ""}>${esc(d.notes[i])}</textarea></label>
   <label class="troca"><span>Bloquear este mês contra alterações</span><input type="checkbox" name="t" ${tr ? "checked" : ""}></label>
   <div class="linha cresce">${v !== null ? `<button type="button" class="bt r" data-a="limparMes" data-i="${i}" ${tr ? "disabled" : ""}>Limpar mês</button>` : ""}<button class="bt p">Salvar</button></div></form>`);
  const f = folha.querySelector("form"), previa = () => {
    const x = ler(f.v.value), a = i ? d.values[i - 1] : null;
    $("#previa").textContent = !Number.isFinite(x) || x === null ? "" : `${faixa(x).n}.${a !== null ? ` ${sinal(x - a)} em relação a ${LONGOS[i - 1].toLowerCase()}.` : ""}`;
  };
  f.v.oninput = previa; previa();
  f.t.onchange = () => { f.v.disabled = f.n.disabled = f.t.checked; const b = f.querySelector(".r"); if (b) b.disabled = f.t.checked; };
  if (!tr) { f.v.focus(); f.v.select(); }
}
function abrirNovoAno(inicio) {
  const l = dados ? Object.keys(dados.anos).sort() : [], a = l.length ? Number(l[l.length - 1]) + 1 : new Date().getFullYear(), t = dados ? A().targets : null;
  abrir(inicio ? "Começar do zero" : "Criar outro ano", `<form data-f="ano" class="pilha"><label class="campo">Ano<input name="ano" inputmode="numeric" maxlength="4" value="${a}"></label>
   <p class="mu">${t ? "As metas foram copiadas do ano atual. Ajuste se mudaram." : "Informe as metas em porcentagem do salário."}</p>
   <div class="campos" style="grid-template-columns:1fr 1fr">${Object.entries(NIVEIS).map(([k, n]) => `<label class="campo">${n} (%)<input name="${k}" inputmode="decimal" value="${t ? curto(t[k]) : k === "zero" ? "0" : ""}"></label>`).join("")}</div>
   <p class="erro" role="alert"></p><button class="bt p" style="width:100%">Criar</button></form>`);
}
function lerMetas(f) {
  const t = {}; for (const k in NIVEIS) t[k] = ler(f[k].value);
  if (t.max === null) t.max = t.target;
  const e = f.querySelector(".erro");
  if (Object.values(t).some(x => x === null || Number.isNaN(x))) { e.textContent = "Preencha todas as metas com números."; return null; }
  if (!metasOk(t)) { e.textContent = "As metas precisam estar em ordem: zero, mínimo, intermediário, principal e máximo."; return null; }
  return t;
}

/* ---------- arquivos ---------- */
function baixar(nome, partes, tipo) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(partes instanceof Blob ? partes : new Blob([partes], { type: tipo }));
  a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function backup() {
  const h = new Date(), dia = [h.getFullYear(), h.getMonth() + 1, h.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  baixar(`backup_ppr_${dia}.json`, JSON.stringify(dados, null, 2), "application/json");
  pref.backup = Date.now(); gravar(CHAVE_PREF, pref); desenhar(); avisar("Backup baixado");
}
/* Lê os dados embutidos no HTML do painel antigo, sem executar nada do arquivo. */
function lerHtml(t) {
  const m = t.match(/\boriginal\s*=\s*(\{\s*values\s*:\s*\[[^\]]*\]\s*,\s*targets\s*:\s*\{[^}]*\}\s*\})/);
  if (!m) throw Error("html");
  return JSON.parse(m[1].replace(/([{,]\s*)([a-z]+)\s*:/gi, '$1"$2":'));
}
$("#arquivo").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { const t = await f.text(); importar(/^\s*</.test(t) ? lerHtml(t) : JSON.parse(t)); }
  catch (x) { avisar("Arquivo inválido. Use um backup .json ou o HTML do painel antigo."); }
};
function importar(bruto) {
  const novo = limpar(bruto), antigo = Array.isArray(bruto.values);
  const aplicar = () => {
    mudar(() => { if (dados && antigo) { dados.anos["2026"] = novo.anos["2026"]; dados.ano = "2026"; } else dados = novo; cenario = alvoMedia = posterMsg = null; }, "Dados importados");
    gravar(CHAVE_ORIG, dados); desenhar(); guardar(); animarPilha();
  };
  if (!dados) aplicar();
  else confirmar("Importar dados", antigo ? "Os resultados e metas de 2026 serão trocados pelos importados." : "Todos os anos e metas deste aparelho serão trocados pelos do arquivo.", "Importar", aplicar);
}
async function abrirCofre(codigo) {
  const b = Uint8Array.from(atob(COFRE), c => c.charCodeAt(0)), S = crypto.subtle;
  const k = await S.importKey("raw", new TextEncoder().encode(codigo.toLowerCase().replace(/[^a-z0-9]/g, "")), "PBKDF2", false, ["deriveKey"]);
  const a = await S.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b.slice(0, 16), iterations: 600000 }, k, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: "AES-GCM", iv: b.slice(16, 28) }, a, b.slice(28))));
}
function guardar() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }

/* Planilha .xlsx de verdade (ZIP sem compressão), sem biblioteca externa. */
function zip(arqs) {
  const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const te = new TextEncoder(), p = [], cent = []; let pos = 0, tamC = 0;
  for (const [nome, txt] of arqs) {
    const n = te.encode(nome), b = te.encode(txt), c = crc(b);
    const cab = (sig, extra) => { const u = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const w2 = x => { u.setUint16(o, x, true); o += 2; }, w4 = x => { u.setUint32(o, x, true); o += 4; };
      w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x21); w4(c); w4(b.length); w4(b.length); w2(n.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(pos); } return new Uint8Array(u.buffer); };
    const l = cab(0x04034b50), g = cab(0x02014b50, true);
    p.push(l, n, b); cent.push(g, n); tamC += g.length + n.length; pos += l.length + n.length + b.length;
  }
  const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, arqs.length, true); f.setUint16(10, arqs.length, true); f.setUint32(12, tamC, true); f.setUint32(16, pos, true);
  return new Blob([...p, ...cent, f.buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
function excel() {
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", pr = "http://schemas.openxmlformats.org/package/2006/relationships";
  const cel = (v, ref, st) => v === null || v === "" ? "" : typeof v === "number" ? `<c r="${ref}" s="${st || 1}"><v>${v}</v></c>` : v.f ? `<c r="${ref}" s="1"><f>${v.f}</f><v>${v.v}</v></c>` : `<c r="${ref}" t="inlineStr" s="${st || 0}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const anos = Object.keys(dados.anos).sort();
  const folhas = anos.map(a => {
    const d = dados.anos[a], ls = [["Mês", "Resultado (%)", "Variação (pontos)", "Faixa", "Observação"]];
    d.values.forEach((v, j) => { const p = j ? d.values[j - 1] : null; ls.push([`${MESES[j]}/${a}`, v, v !== null && p !== null ? { f: `B${j + 2}-B${j + 1}`, v: +(v - p).toFixed(6) } : null, faixa(v, d.targets).n, d.notes[j]]); });
    ls.push([], ["Metas", "%"]); for (const k in NIVEIS) ls.push([NIVEIS[k], d.targets[k]]);
    return `${x}<worksheet xmlns="${ns}"><cols><col min="1" max="1" width="15" customWidth="1"/><col min="2" max="3" width="18" customWidth="1"/><col min="4" max="4" width="26" customWidth="1"/><col min="5" max="5" width="44" customWidth="1"/></cols><sheetData>${ls.map((l, r) => `<row r="${r + 1}">${l.map((v, c) => cel(v, "ABCDE"[c] + (r + 1), r === 0 || r === 14 ? 2 : 0)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  });
  baixar("painel_ppr.xlsx", zip([
    ["[Content_Types].xml", `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${anos.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${x}<Relationships xmlns="${pr}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${x}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${anos.map((a, i) => `<sheet name="PPR ${a}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${x}<Relationships xmlns="${pr}">${anos.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${anos.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${x}<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf numFmtId="4" applyNumberFormat="1" xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/></cellXfs></styleSheet>`],
    ...folhas.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, f])
  ]));
  avisar("Planilha baixada");
}
function relatorio() {
  const d = A(), r = resumo();
  $("#relatorio").innerHTML = `<h1>PPR ${dados.ano}</h1><p>${r.ult === null ? "Nenhum resultado lançado." : `Resultado de ${LONGOS[r.i].toLowerCase()}: <b>${fmt(r.ult)}%</b>. ${faixa(r.ult).n}.`}</p>
   <section>${numeros(r)}</section><section><h2>Evolução mensal</h2>${grafico("barras", 680, 250)}<div class="leg">${legenda("barras")}</div></section>
   <section><h2>Lançamentos</h2><table class="tab"><thead><tr><th>Mês</th><th>Resultado</th><th>Observação</th><th>Faixa</th></tr></thead><tbody>${d.values.map((v, j) => `<tr><td>${LONGOS[j]}</td><td>${v === null ? "—" : fmt(v) + "%"}</td><td>${esc(d.notes[j])}</td><td>${faixa(v).n}</td></tr>`).join("")}</tbody></table></section>
   <section><p>Metas: ${Object.entries(NIVEIS).map(([k, n]) => `${n.toLowerCase()} ${curto(d.targets[k])}%`).join(", ")}. Emitido em ${new Date().toLocaleDateString("pt-BR")}.</p></section>`;
}
window.addEventListener("beforeprint", () => {
  if (!dados) return;
  document.documentElement.removeAttribute("data-escuro"); relatorio();
});
window.addEventListener("afterprint", aplicarTema);

/* ---------- pôster ---------- */
let posterFmt = "feed", posterMsg = null;
async function abrirPoster() {
  if (!dados) return;
  const r = resumo(), t = A().targets;
  if (posterMsg === null) posterMsg = r.ult !== null && r.ult >= t.target ? "Meta atingida. Parabéns, equipe!" : `Juntos, rumo aos ${curto(t.target)}%!`;
  const pode = !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.png", { type: "image/png" })] }));
  abrir("Pôster", `<div class="seg" role="group" aria-label="Formato">${[["feed", "Mural (4:5)"], ["story", "Status (9:16)"]].map(([k, n]) => `<button data-a="fmtPoster" data-k="${k}" aria-pressed="${posterFmt === k}">${n}</button>`).join("")}</div>
   <canvas id="cv" role="img" aria-label="Prévia do pôster"></canvas><label class="campo">Mensagem<input maxlength="44" value="${esc(posterMsg)}" data-e="posterMsg"></label>
   <div class="linha cresce">${pode ? '<button class="bt p" data-a="enviarPoster">Compartilhar</button>' : ""}<button class="bt ${pode ? "" : "p"}" data-a="baixarPoster">Baixar imagem</button></div>`);
  try { await Promise.all(["700 40px 'Barlow Condensed'", "600 40px 'Barlow Condensed'", "600 30px Barlow"].map(f => document.fonts.load(f))); } catch (e) {}
  pintarPoster();
}
function pintarPoster() {
  const c = $("#cv"); if (!c) return;
  const extra = posterFmt === "story" ? 570 : 0, W = 1080, H = 1350 + extra;
  c.width = W; c.height = H;
  const g = c.getContext("2d"), d = A(), t = d.targets, r = resumo(), v = r.ult, vals = d.values, [, claro, fundo] = CORES[pref.cor], oleo = "#f4b400", suave = "#ffffffc8";
  const txt = (s, x, y, tam, cor = "#fff", al = "left", cond = true, max) => { g.font = `${cond ? 700 : 600} ${tam}px ${cond ? '"Barlow Condensed"' : "Barlow"},sans-serif`; g.fillStyle = cor; g.textAlign = al; g.fillText(s, x, y, max); };
  const caixa = (x, y, w, h, q, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
  g.fillStyle = fundo; g.fillRect(0, 0, W, H);
  const y0 = extra ? 70 : 0;
  txt("PPR " + dados.ano, 60, y0 + 118, 84); txt("Participação nos resultados", 1020, y0 + 112, 30, suave, "right", false);
  // número
  txt(v === null ? "Aguardando resultados" : `Resultado de ${LONGOS[r.i].toLowerCase()}`, 60, y0 + 222, 38, suave, "left", false);
  txt(v === null ? "—" : fmt(v) + "%", 54, y0 + 392, 190, oleo, "left", true, 620);
  if (v !== null && r.ant !== null) { const x = v - r.ant; txt(`${x >= 0 ? "▲ Subiu" : "▼ Caiu"} ${fmt(Math.abs(x))} pontos`, 60, y0 + 456, 38, "#fff", "left", false); }
  // pilha de moedas
  const tx = 740, tw = 190, tb = y0 + 462, ta = 300, M = topoEscala(t, vals), ry = 24, meio = tx + tw / 2, py = n => tb - n / M * ta;
  const elipse = (y, q = 1) => { g.beginPath(); g.ellipse(meio, y, tw / 2 * q, ry * q, 0, 0, Math.PI * 2); };
  const coluna = (a, b) => { g.beginPath(); g.moveTo(tx, a); g.lineTo(tx, b); g.ellipse(meio, b, tw / 2, ry, 0, Math.PI, 0, true); g.lineTo(tx + tw, a); g.closePath(); };
  if (!(v >= t.target)) { g.fillStyle = "#ffffff16"; coluna(py(t.target), py(v || 0)); g.fill(); g.strokeStyle = "#ffffff90"; g.lineWidth = 3; g.setLineDash([9, 9]); elipse(py(t.target)); g.stroke(); g.beginPath(); [tx, tx + tw].forEach(x => { g.moveTo(x, py(t.target)); g.lineTo(x, py(v || 0)); }); g.stroke(); g.setLineDash([]); }
  if (v > 0) {
    const cimo = py(v); g.save(); coluna(cimo, tb); g.fillStyle = oleo; g.fill(); g.clip(); g.fillStyle = "#d99a008c"; g.fillRect(tx + tw * .72, cimo, tw, ta + 60);
    g.strokeStyle = "#8a5a00"; g.lineWidth = 3; for (let k = cimo + 22; k < tb + ry; k += 22) { g.beginPath(); g.ellipse(meio, k, tw / 2, ry, 0, 0, Math.PI); g.stroke(); } g.restore();
    g.fillStyle = "#ffd552"; g.strokeStyle = "#8a5a00"; g.lineWidth = 3; elipse(cimo); g.fill(); g.stroke(); g.strokeStyle = "#c98a00"; elipse(cimo, .78); g.stroke();
    g.save(); g.translate(meio, cimo + 9); g.scale(1, .5); txt("R$", 0, 0, 44, "#8a5a00", "center"); g.restore();
  }
  let ant = Infinity; [...new Set([t.min, t.intermediate, t.target])].forEach(n => { const y = py(n), ty = Math.min(y, ant - 30); ant = ty; g.lineWidth = 4; g.beginPath(); g.moveTo(tx + tw + 2, y); g.lineTo(tx + tw + 14, y); g.stroke(); txt(curto(n) + "%", tx + tw + 24, ty + 10, 30, "#fff", "left", false, 120); });
  // barras
  const cy = y0 + 530, ch = 500 + (extra ? 330 : 0), base = cy + ch - 62, alt = ch - 170;
  caixa(40, cy, 1000, ch, 20, "#ffffff14"); txt("Evolução mensal", 75, cy + 56, 40);
  const Y = n => base - n / M * alt, X = j => 153 + j * 74;
  [...new Set([t.min, t.intermediate, t.target])].forEach(n => { g.strokeStyle = "#ffffff80"; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(112, Y(n)); g.lineTo(1005, Y(n)); g.stroke(); g.setLineDash([]); txt(curto(n), 102, Y(n) + 8, 23, suave, "right", false); });
  vals.forEach((n, j) => {
    txt(MESES[j], X(j), base + 38, 25, j === r.i ? oleo : suave, "center", false);
    if (n === null) return;
    const h = Math.max(5, base - Y(n)); g.fillStyle = j === r.i ? oleo : "#ffffffd0"; g.beginPath(); g.roundRect(X(j) - 26, base - h, 52, h, [Math.min(8, h), Math.min(8, h), 0, 0]); g.fill();
    if (n > M * .15) txt(fmt(n, 0), X(j), base - h + 34, 29, fundo, "center"); else txt(fmt(n, 0), X(j), base - h - 10, 29, "#fff", "center");
  });
  // números de apoio
  const cyy = cy + ch + 25, ch2 = 160 + (extra ? 50 : 0);
  [[r.melhor === null ? "—" : fmt(r.melhor) + "%", r.melhor === null ? "Melhor mês" : `Melhor mês: ${LONGOS[r.iMelhor].toLowerCase()}`], [`${r.acima} de ${r.usados.length}`, `Meses acima de ${curto(t.intermediate)}%`],
   v !== null && v >= t.target ? [fmt(v / t.target * 100, 0) + "%", "da meta principal"] : [v === null ? "—" : fmt(t.target - v), `Pontos para os ${curto(t.target)}%`]].forEach(([a, b], k) => { const x = 40 + k * 340; caixa(x, cyy, 320, ch2, 14, "#ffffff14"); txt(a, x + 160, cyy + ch2 / 2 + 8, 72, "#fff", "center", true, 290); txt(b, x + 160, cyy + ch2 / 2 + 52, 25, suave, "center", false, 295); });
  const fh = extra ? 150 : 100; g.fillStyle = oleo; g.fillRect(0, H - fh, W, fh); txt(posterMsg, 540, H - fh / 2 + 19, 56, "#231a00", "center", true, 1000);
}
const blobPoster = () => new Promise(ok => $("#cv").toBlob(ok, "image/png"));

/* ---------- ações ---------- */
const acoes = {
  fechar: () => folha.close(),
  mes: b => abrirMes(+b.dataset.i),
  limparMes: b => { const i = +b.dataset.i; folha.close(); mudar(() => { A().values[i] = null; A().notes[i] = ""; }, `${LONGOS[i]} limpo`); },
  grafico: b => { pref.grafico = b.dataset.k; gravar(CHAVE_PREF, pref); b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); desenharGrafico(); },
  travar: () => { const d = A(), t = d.values.some((v, i) => v !== null && !d.locks[i]); mudar(() => d.locks = d.values.map(v => t && v !== null), t ? "Meses lançados bloqueados" : "Meses desbloqueados"); },
  desfazer,
  modo: b => { pref.modo = b.dataset.k; gravar(CHAVE_PREF, pref); desenhar(); },
  cor: b => { pref.cor = b.dataset.k; gravar(CHAVE_PREF, pref); desenhar(); },
  claroEscuro: () => { pref.modo = escuro() ? "claro" : "escuro"; gravar(CHAVE_PREF, pref); desenhar(); },
  codigo: () => {
    abrir("Abrir meus dados de 2026", `<form data-f="codigo" class="pilha"><label class="campo">Código de acesso<input name="c" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="xxxx-xxxx-xxxx"></label><p class="erro" role="alert"></p><button class="bt p" style="width:100%">Abrir</button></form>`);
    folha.querySelector("input").focus();
  },
  backup, excel, importar: () => $("#arquivo").click(),
  pdf: () => window.print(),
  poster: abrirPoster,
  fmtPoster: b => { posterFmt = b.dataset.k; b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); pintarPoster(); },
  baixarPoster: async () => { baixar(`poster_ppr_${dados.ano}.png`, await blobPoster()); folha.close(); avisar("Pôster baixado"); },
  enviarPoster: async () => { try { await navigator.share({ files: [new File([await blobPoster()], `poster_ppr_${dados.ano}.png`, { type: "image/png" })] }); } catch (e) { if (e.name !== "AbortError") avisar("Não foi possível compartilhar. Use Baixar imagem."); } },
  zero: () => abrirNovoAno(true), novoAno: () => abrirNovoAno(false),
  apagarAno: () => confirmar(`Apagar ${dados.ano}`, `Os resultados, metas e observações de ${dados.ano} serão apagados deste aparelho.`, `Apagar ${dados.ano}`, () => { const a = dados.ano; cenario = alvoMedia = null; mudar(() => { delete dados.anos[a]; const l = Object.keys(dados.anos).sort(); if (l.length) dados.ano = l[l.length - 1]; else dados = null; }, `${a} apagado`); }),
  restaurar: () => confirmar("Voltar aos dados importados", "Os lançamentos voltam ao que estava no último backup importado. Os meses bloqueados não mudam.", "Voltar", () => {
    let o; try { o = limpar(JSON.parse(localStorage.getItem(CHAVE_ORIG))); } catch (e) { avisar("Não há backup importado neste aparelho."); return; }
    mudar(() => { const n = copia(dados); for (const a in o.anos) { const x = o.anos[a], h = n.anos[a]; if (h) h.locks.forEach((l, i) => { if (l) { x.values[i] = h.values[i]; x.notes[i] = h.notes[i]; x.locks[i] = true; } }); n.anos[a] = x; } dados = n; }, "Dados importados de volta");
  }),
  instalar: async () => { const e = evInstalar; if (!e) return; evInstalar = null; e.prompt(); await e.userChoice; desenhar(); }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled) acoes[b.dataset.a](b); });
document.addEventListener("change", e => {
  const k = e.target.dataset.m, v = e.target.value;
  if (k === "ano") { if (v === "+") { e.target.value = dados.ano; abrirNovoAno(false); } else { dados.ano = v; cenario = alvoMedia = posterMsg = null; gravar(CHAVE, dados); desenhar(); animarPilha(); } }
  if (k === "pular") mudar(() => dados.pular = e.target.checked);
  if (k === "moedas") { pref.moedas = e.target.checked; gravar(CHAVE_PREF, pref); if (pref.moedas) chover(document.body, 45); else document.querySelectorAll(".chuva").forEach(x => x.remove()); }
  if (k === "mesesTrab") { mesesTrab = +v; calcular(); }
});
document.addEventListener("input", e => {
  const k = e.target.dataset.e, v = e.target.value;
  if (k === "salario") salario = v; else if (k === "cenario") cenario = +v; else if (k === "alvoMedia") alvoMedia = ler(v) ?? NaN; else if (k === "posterMsg") { posterMsg = v; return pintarPoster(); } else return;
  calcular();
});
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, erro = f.querySelector(".erro"); erro.textContent = "";
  if (f.dataset.f === "codigo") {
    const b = f.querySelector(".p"); b.disabled = true; b.textContent = "Abrindo…";
    abrirCofre(f.c.value).then(o => { folha.close(); importar(o); }, () => { b.disabled = false; b.textContent = "Abrir"; erro.textContent = "Código incorreto. Confira as 12 letras e números."; });
  }
  if (f.dataset.f === "metas") { const t = lerMetas(f); if (t) { cenario = alvoMedia = posterMsg = null; mudar(() => A().targets = t, "Metas salvas"); } }
  if (f.dataset.f === "mes") {
    const i = +f.dataset.i, d = A(), v = ler(f.v.value);
    if (Number.isNaN(v) || v > 100000) { erro.textContent = "Digite só números, por exemplo 123,45."; return; }
    folha.close(); cenario = posterMsg = null;
    mudar(() => { d.values[i] = v; d.notes[i] = f.n.value.trim(); d.locks[i] = f.t.checked; }, `${LONGOS[i]} salvo`); guardar();
    if (v > 0) chover(document.body, v >= d.targets.target ? 110 : 45); // meta atingida: chuva maior
  }
  if (f.dataset.f === "ano") {
    const a = f.ano.value.trim();
    if (!/^20\d\d$/.test(a)) { erro.textContent = "Digite o ano com quatro números, por exemplo 2027."; return; }
    if (dados && dados.anos[a]) { erro.textContent = `${a} já existe. Escolha-o no topo da tela.`; return; }
    const t = lerMetas(f); if (!t) return;
    folha.close(); cenario = alvoMedia = posterMsg = null;
    mudar(() => { if (!dados) dados = { v: 2, ano: a, pular: false, anos: {} }; dados.anos[a] = anoNovo(t); dados.ano = a; }, `${a} criado`); guardar();
  }
});
window.addEventListener("hashchange", () => { if (folha.open) folha.close(); desenhar(); scrollTo(0, 0); });
let largura = innerWidth; window.addEventListener("resize", () => { if (innerWidth !== largura) { largura = innerWidth; if (dados) desenharGrafico(); } });
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => { if (pref.modo === "auto") desenhar(); });
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); evInstalar = e; if (dados && tela() === "ajustes") desenhar(); else if (!pref.convite) { pref.convite = 1; gravar(CHAVE_PREF, pref); avisar("Instale o painel neste aparelho", "Instalar", acoes.instalar, true); } });
window.addEventListener("appinstalled", () => { evInstalar = null; avisar("App instalado"); });
// Outra aba do app mudou os dados: recarrega para não gravar por cima.
window.addEventListener("storage", e => { if (e.key === CHAVE) { carregar(); passado = []; desenhar(); } });

function carregar() {
  try { const s = localStorage.getItem(CHAVE); dados = s ? limpar(JSON.parse(s)) : null; } catch (e) { dados = null; }
  try { const p = JSON.parse(localStorage.getItem(CHAVE_PREF)); if (p) pref = { ...pref, ...p }; } catch (e) {}
  if (!CORES[pref.cor]) pref.cor = "petroleo"; if (!GRAFICOS[pref.grafico]) pref.grafico = "linha";
}
carregar(); desenhar(); animarPilha();
{
  const q = new URLSearchParams(location.search).get("acao");
  if (q) { history.replaceState(null, "", location.pathname); if (dados) { if (q === "poster") abrirPoster(); if (q === "lancar") { const i = A().values.findIndex((v, j) => v === null && j > resumo().i); abrirMes(i < 0 ? 11 : i); } } }
}
if ("serviceWorker" in navigator) {
  const tinha = !!navigator.serviceWorker.controller; let trocou = false;
  navigator.serviceWorker.register("sw.js").then(r => {
    const oferecer = w => avisar("Há uma versão nova do painel", "Atualizar", () => { trocou = true; w.postMessage("troca"); }, true);
    if (r.waiting && tinha) oferecer(r.waiting);
    r.addEventListener("updatefound", () => { const w = r.installing; w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) oferecer(w); }); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (trocou) location.reload(); });
}
