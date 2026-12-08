'use strict';

/* ===== Configurações (edite aqui) ===== */
const CONFIG = {
  whatsapp: '5598984918759',        // DDI + DDD + número
  profissional: 'Marcela',
  diasFechados: [0],                // 0 = domingo, 6 = sábado
  abertura: '09:00',
  fechamento: '18:00',
  intervaloMin: 60,                 // minutos entre horários
  antecedenciaMin: 60               // mínimo para agendar no mesmo dia
};

const $ = (id) => document.getElementById(id);
const form = $('form');
const DIAS = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];

const pad = (n) => String(n).padStart(2, '0');
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/* Converte 'YYYY-MM-DD' em Date local (evita erro de fuso horário) */
function parseISO(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const formatDate = (d) => `${DIAS[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`;
const brl = (n) => `R$ ${Number(n).toFixed(2).replace('.', ',')}`;

/* Horários disponíveis para uma data (remove os que já passaram, se for hoje) */
function slotsFor(iso, now = new Date()) {
  const d = parseISO(iso);
  if (!d || CONFIG.diasFechados.includes(d.getDay())) return [];
  const slots = [];
  for (let t = toMin(CONFIG.abertura); t <= toMin(CONFIG.fechamento) - CONFIG.intervaloMin; t += CONFIG.intervaloMin) {
    slots.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  }
  if (iso !== todayISO()) return slots;
  const limite = now.getHours() * 60 + now.getMinutes() + CONFIG.antecedenciaMin;
  return slots.filter((s) => toMin(s) >= limite);
}

function buildMessage({ nome, servico, preco, iso, hora, obs }) {
  let msg = `Olá, ${CONFIG.profissional}! Me chamo ${nome} e gostaria de agendar:\n\n` +
    `✨ Serviço: ${servico} (${brl(preco)})\n` +
    `📅 Data: ${formatDate(parseISO(iso))}\n` +
    `🕐 Horário: ${hora}`;
  if (obs) msg += `\n📝 Obs: ${obs}`;
  return msg + '\n\nAguardo a confirmação. Obrigada!';
}
const buildURL = (msg) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;

/* ===== Fotos: mostra placeholder se a imagem não existir ===== */
document.querySelectorAll('.ph').forEach((ph) => {
  const img = ph.querySelector('img');
  const fail = () => { img.hidden = true; ph.classList.add('empty'); };
  if (img.complete && img.naturalWidth === 0) fail(); else img.addEventListener('error', fail);
});

/* ===== Horário de atendimento (texto único, vindo do CONFIG) ===== */
const ABR = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const abertos = ABR.map((_, i) => i).filter((i) => !CONFIG.diasFechados.includes(i));
const contiguo = abertos.every((d, i) => i === 0 || d === abertos[i - 1] + 1);
const diasTxt = contiguo ? `${ABR[abertos[0]]} a ${ABR[abertos.at(-1)]}` : abertos.map((i) => ABR[i]).join(', ');
const hTxt = (h) => h.replace(/:00$/, 'h').replace(':', 'h');
document.querySelectorAll('[data-hours]').forEach((el) => { el.textContent = `${diasTxt} · ${hTxt(CONFIG.abertura)} às ${hTxt(CONFIG.fechamento)}`; });
$('ano').textContent = new Date().getFullYear();

/* ===== Serviços: preenche o select a partir dos cards ===== */
const SERVICOS = [...document.querySelectorAll('.card')].map((c) => ({ nome: c.dataset.service, preco: +c.dataset.price }));
SERVICOS.forEach((s) => $('servico').add(new Option(`${s.nome} — ${brl(s.preco)}`, s.nome)));

/* ===== Botões "agendar" dos cards: pré-selecionam o serviço ===== */
document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
  $('servico').value = b.dataset.pick;
  validate('servico');
  $('agendar').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => $('nome').focus({ preventScroll: true }), 400);
}));

/* ===== Data e horário ===== */
$('data').min = todayISO();
function refreshSlots() {
  const sel = $('hora'), iso = $('data').value, prev = sel.value;
  sel.length = 0;
  if (!iso) { sel.add(new Option('Escolha a data', '')); return; }
  const slots = slotsFor(iso);
  if (!slots.length) { sel.add(new Option('Sem horários neste dia', '')); return; }
  sel.add(new Option('Selecione…', ''));
  slots.forEach((s) => sel.add(new Option(s, s)));
  if (slots.includes(prev)) sel.value = prev;
}
$('data').addEventListener('change', () => { refreshSlots(); validate('data'); });

/* ===== Validação ===== */
const rules = {
  nome: (v) => (v.trim().length < 2 ? 'Informe seu nome.' : ''),
  servico: (v) => (!v ? 'Escolha um serviço.' : ''),
  data: (v) => {
    const d = parseISO(v);
    if (!d) return 'Escolha uma data.';
    if (v < todayISO()) return 'Escolha uma data a partir de hoje.';
    if (CONFIG.diasFechados.includes(d.getDay())) return `Não atendemos ${DIAS[d.getDay()]}.`;
    if (!slotsFor(v).length) return 'Sem horários neste dia. Escolha outra data.';
    return '';
  },
  hora: (v) => (!v ? 'Escolha um horário.' : '')
};
function validate(field) {
  const el = $(field), msg = rules[field](el.value);
  el.classList.toggle('invalid', !!msg);
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  form.querySelector(`.err[data-for="${field}"]`).textContent = msg;
  return !msg;
}
Object.keys(rules).forEach((f) => $(f).addEventListener('blur', () => validate(f)));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = Object.keys(rules).map(validate).every(Boolean);
  if (!ok) { form.querySelector('.invalid')?.focus(); return; }
  const s = SERVICOS.find((x) => x.nome === $('servico').value);
  const msg = buildMessage({
    nome: $('nome').value.trim().replace(/\s+/g, ' '),
    servico: s.nome, preco: s.preco,
    iso: $('data').value, hora: $('hora').value,
    obs: $('obs').value.trim()
  });
  window.open(buildURL(msg), '_blank', 'noopener');
});

if (typeof module !== 'undefined') module.exports = { slotsFor, buildMessage, buildURL, parseISO, formatDate };
