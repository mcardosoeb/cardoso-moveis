export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const reais = c => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function centavos(t) {
  t = String(t).replace(/[^\d,.-]/g, '');
  // "1.234,56", "1234.56" e "1.234" viram o mesmo tipo de número.
  if (t.includes(',')) t = t.replaceAll('.', '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replaceAll('.', '');
  const n = Math.round(Number(t) * 100); return Number.isFinite(n) ? n : NaN;
}
const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const S = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const semana = d => S[new Date(d + 'T00:00:00Z').getUTCDay()];
export const dia = d => `${Number(d.slice(8))} ${M[d.slice(5, 7) - 1]}`;
export const dias = (a, b) => a === b ? dia(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} a ${dia(b)}` : `${dia(a)} a ${dia(b)}`;
export const maisDias = (d, q) => new Date(Date.parse(d + 'T00:00:00Z') + q * 864e5).toISOString().slice(0, 10);
export const quando = iso => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace('.', '');
/** O dia, em São Paulo, de um instante gravado. */
export const diaSP = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Linha de progresso: um trecho por etapa. As feitas ficam preenchidas; a atual, contornada. */
export const progresso = (etapas, atual) => `<div class="progresso" role="img" aria-label="${etapas.filter(e => e.feita).length} de ${etapas.length} etapas concluídas">${etapas.map((e, i) => `<i class="${e.feita ? 'feita' : i === atual ? 'agora' : ''}"></i>`).join('')}</div>`;
