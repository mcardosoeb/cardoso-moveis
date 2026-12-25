// Regras puras da oficina: datas, etapas, trava de produção e dinheiro.
// Datas são textos 'AAAA-MM-DD'. Dinheiro é inteiro em centavos.

export const ETAPAS = [
  { nome: 'Medidas e orçamento', cliente: 'Medidas e orçamento', so: 'Medidas grossas anotadas e valor definido' },
  { nome: 'Aprovação do cliente', cliente: 'Sua aprovação', so: 'Cliente aprovou o projeto e o valor' },
  { nome: 'Contrato', cliente: 'Contrato assinado', so: 'Contrato assinado e entrada paga' },
  { nome: 'Medição final e projeto', cliente: 'Medição e projeto', so: 'Cliente aprovou medidas, cores, ferragens e eletrodomésticos' },
  { nome: 'Compra do material', cliente: 'Compra do material', so: 'Tudo conferido na oficina, inclusive ferragens' },
  { nome: 'Corte', cliente: 'Corte das peças', so: 'Todas as peças cortadas e etiquetadas com projeto, móvel e posição' },
  { nome: 'Fita, furação e usinagem', cliente: 'Fita e furação', so: 'Peças conferidas com a lista' },
  { nome: 'Pré-montagem e acabamento', cliente: 'Pré-montagem', so: 'Fotos feitas, ferragens separadas e segunda parcela paga' },
  { nome: 'Transporte e instalação', cliente: 'Instalação na sua casa', so: 'Móveis montados e regulados, vistoria assinada e saldo pago' },
  { nome: 'Silicone e coifa, depois da pedra', cliente: 'Acabamentos finais', so: 'Acabamentos conferidos com o cliente' },
  { nome: 'Pós-venda', cliente: 'Pós-venda', so: 'Ajustes feitos, avaliação pedida e fotos enviadas ao marketing' },
];
export const ORCAMENTO = 1;
export const APROVACAO = 2;
export const CONTRATO = 3;
export const PRODUCAO = [6, 7, 8];
export const INSTALACAO = 9;
export const ACABAMENTO = 10;
export const POS_VENDA = 11;
// Parcela que precisa estar paga ao concluir cada etapa.
export const PARCELAS = [
  { nome: 'Entrada no contrato', pct: 50, etapa: CONTRATO },
  { nome: 'Móveis prontos na oficina', pct: 30, etapa: PRODUCAO.at(-1) },
  { nome: 'Fim da instalação', pct: 20, etapa: INSTALACAO },
];

const DIA = 864e5;
const n = d => Date.parse(d + 'T00:00:00Z');
export const somaDias = (d, q) => new Date(n(d) + q * DIA).toISOString().slice(0, 10);
export const difDias = (a, b) => Math.round((n(b) - n(a)) / DIA);
export const dataValida = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(n(d)) && somaDias(d, 0) === d;
export const hojeSP = agora => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);

function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = b >> 2, e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const x = h + l - 7 * m + 114;
  return `${ano}-${String(Math.floor(x / 31)).padStart(2, '0')}-${String(x % 31 + 1).padStart(2, '0')}`;
}
export function feriado(d) {
  const ano = Number(d.slice(0, 4));
  return ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].includes(d.slice(5))
    || d === somaDias(pascoa(ano), -2);
}

// Calendário da oficina: segunda a sexta, sem feriado nacional, folga ou diária fora.
export function calendario(parados = new Set(), diaLivre = 0) {
  const util = d => {
    const s = new Date(n(d)).getUTCDay();
    return s !== 0 && s !== 6 && s !== diaLivre && !feriado(d) && !parados.has(d);
  };
  const proximo = d => { for (let i = 0; i < 800 && !util(d); i++) d = somaDias(d, 1); return d; };
  const soma = (d, q) => { d = proximo(d); while (q-- > 0) d = proximo(somaDias(d, 1)); return d; };
  const dias = (a, b) => { const r = []; for (let d = a; d <= b; d = somaDias(d, 1)) if (util(d)) r.push(d); return r; };
  return { util, proximo, soma, dias };
}

/** Datas de todas as etapas, contando que o cliente aprove no dia do início. `ocupados`: dias já tomados por produção ou instalação de outros projetos. */
export function planejar({ medicao, compra, producao, instalacao }, inicio, cal, ocupados = new Set(), pedraEm = null) {
  const c = cal.proximo(inicio);
  const depois = cal.soma(c, medicao);
  let s = cal.soma(depois, compra);
  for (let volta = 0; volta < 500; volta++) {
    const choque = cal.dias(s, cal.soma(s, producao + instalacao - 1)).filter(d => ocupados.has(d)).at(-1);
    if (!choque) break;
    s = cal.proximo(somaDias(choque, 1));
  }
  // Corte 2/7, fita 2/7 e pré-montagem 3/7 da produção, como na cozinha de referência.
  const trecho = (a, b) => [cal.soma(s, Math.floor(producao * a / 7)), cal.soma(s, Math.max(Math.floor(producao * a / 7), Math.ceil(producao * b / 7) - 1))];
  const inst = [cal.soma(s, producao), cal.soma(s, producao + instalacao - 1)];
  const acab = cal.proximo(somaDias(pedraEm && pedraEm > inst[1] ? pedraEm : inst[1], 1));
  return [
    [c, c], [c, c], [c, c], [c, cal.soma(c, medicao - 1)], [depois, cal.soma(depois, compra - 1)],
    trecho(0, 2), trecho(2, 4), trecho(4, 7), inst, [acab, acab],
    [somaDias(inst[1], 7), somaDias(inst[1], 30)],
  ].map(([inicio, fim]) => ({ inicio, fim }));
}

/** Empurra as etapas abertas para que nenhuma comece antes de `desde`, mantendo a duração em dias úteis. */
export function empurrar(etapas, desde, cal) {
  let piso = desde;
  for (const e of etapas) {
    if (e.concluidaEm || e.ordem === POS_VENDA) continue;
    const dur = Math.max(1, cal.dias(e.inicio, e.fim).length);
    if (e.inicio < piso) { e.inicio = cal.proximo(piso); e.fim = cal.soma(e.inicio, dur - 1); }
    piso = e.ordem <= CONTRATO ? e.inicio : somaDias(e.fim, 1);
  }
  const inst = etapas.find(e => e.ordem === INSTALACAO), pos = etapas.find(e => e.ordem === POS_VENDA);
  if (!pos.concluidaEm) { const base = inst.concluidaEm ?? inst.fim; pos.inicio = somaDias(base, 7); pos.fim = somaDias(base, 30); }
}

export const parcelasDe = valor => {
  const v = PARCELAS.map(p => Math.floor(valor * p.pct / 100));
  v[2] = valor - v[0] - v[1];
  return PARCELAS.map((p, i) => ({ nome: p.nome, etapa: p.etapa, valor: v[i] }));
};

/** Projeto com produção aberta: começou o corte e ainda não terminou a pré-montagem. */
export const produzindo = p => p.status === 'ATIVO'
  && p.etapas.some(e => PRODUCAO.includes(e.ordem) && (e.iniciadaEm || e.concluidaEm))
  && !p.etapas.find(e => e.ordem === PRODUCAO.at(-1)).concluidaEm;

export const tetoMei = ano => ano <= 2026 ? 8100000 : ano === 2027 ? 11000000 : 14000000;
