// Núcleo do aplicativo: recebe o estado e uma ação, valida e altera. Não conhece rede, disco nem login.
import * as R from './regras.js';

export class Falha extends Error {
  constructor(status, msg, extra = {}) { super(msg); this.status = status; this.extra = extra; }
}
const erro = (m, s = 400, x) => { throw new Falha(s, m, x); };

export const CONFIG = {
  oficina: 'Marcenaria Cardoso', whatsapp: '', meta: 0, custoMensal: 0, caixaInicial: 0,
  alertaMei: 7000000, anteriorAno: 2026, anteriorValor: 0, diaLivre: 0,
};
export const estadoNovo = () => ({ clientes: [], projetos: [], registros: [], gastos: [], agenda: [], dias: [], historico: [], reportes: [], usuarios: [], sessoes: [], galeria: [], imagens: {}, config: { ...CONFIG } });

const texto = (v, nome, max = 200, obrig = false) => {
  v = typeof v === 'string' ? v.trim() : '';
  if (obrig && !v) erro(`Preencha: ${nome}.`);
  if (v.length > max) erro(`${nome}: use até ${max} letras.`);
  return v;
};
const inteiro = (v, nome, min, max) => Number.isInteger(v) && v >= min && v <= max ? v : erro(`${nome}: valor inválido.`);
const data = (v, nome, obrig = true) => !v && !obrig ? null : R.dataValida(v) ? v : erro(`${nome}: data inválida.`);
const arquivo = (v, letra) => !v ? null : typeof v === 'string' && new RegExp(`^${letra}[0-9a-f]{32}\\.[a-z0-9]{3,4}$`).test(v) ? v : erro('Arquivo inválido.');
const achar = (lista, id, nome) => lista.find(x => x.id === id) ?? erro(`${nome} não encontrado.`, 404);
const reais = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });

/** Palavras de busca de uma foto: aceita lista ou texto separado por vírgula. */
const marcasDe = v => {
  const l = [...new Set((Array.isArray(v) ? v : String(v ?? '').split(',')).filter(x => typeof x === 'string').map(x => x.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean))];
  if (l.length > 30) erro('Use até 30 palavras por foto.');
  if (l.some(x => x.length > 40)) erro('Separe com vírgulas: cada termo tem até 40 letras.');
  return l;
};

const TIPOS_AGENDA = ['MEDICAO', 'ENTREGA', 'PEDRA', 'DIARIA', 'FOLGA', 'OUTRO'];
export const CATEGORIAS = ['MATERIAL', 'TRANSPORTE', 'OFICINA', 'RETIRADA', 'IMPOSTO', 'OUTRO'];

export const FORMAS = ['PIX', 'DINHEIRO', 'CARTAO', 'TRANSFERENCIA', 'OUTRO'];

export const pode = (u, p) => u.papel === 'ADMIN' || !!u.permissoes?.[p];
const exigir = (u, p) => pode(u, p) || erro('Você não tem permissão para isso.', 403);

const parados = (st, menosId) => new Set(st.agenda.filter(a => a.ocupaDia && a.id !== menosId).map(a => a.data));
const cal = st => R.calendario(parados(st), st.config.diaLivre);

/** Dias úteis, de hoje em diante, que cada projeto ativo ainda toma, por etapa. O pós-venda não conta. */
export function ocupacao(st, hoje) {
  const c = cal(st), r = [];
  for (const p of st.projetos) {
    // Sem a aprovação do cliente não há data: orçamento não reserva a oficina.
    if (p.status !== 'ATIVO' || !aprovado(p)) continue;
    let piso = hoje;
    for (const e of R.valem(p)) {
      if (e.ordem === R.POS_VENDA || e.concluidaEm) continue;
      let { inicio, fim } = e;
      if (naOficina(e)) {
        // O que atrasou na oficina é contado de novo a partir de hoje, com a mesma duração.
        if (inicio < piso) { const dur = Math.max(1, c.dias(inicio, fim).length); inicio = c.proximo(piso); fim = c.soma(inicio, dur - 1); }
        piso = R.somaDias(fim, 1);
      } else if (inicio < hoje) { inicio = c.proximo(hoje); if (fim < inicio) fim = inicio; }
      r.push({ projetoId: p.id, ordem: e.ordem, oficina: naOficina(e), dias: c.dias(inicio, fim) });
    }
  }
  return r;
}
const naOficina = e => e.ordem >= R.PRODUCAO[0] && e.ordem <= R.INSTALACAO;
const ocupados = (st, hoje) => new Set(ocupacao(st, hoje).filter(x => x.oficina).flatMap(x => x.dias));

/** Dias de cada parte. A parte que o projeto não tem conta zero. */
const duracoes = (b, fora) => ({
  medicao: fora.includes(4) ? 0 : inteiro(b.medicao, 'Dias de medição', 1, 30), compra: fora.includes(5) ? 0 : inteiro(b.compra, 'Dias de compra', 1, 60),
  producao: R.PRODUCAO.every(o => fora.includes(o)) ? 0 : inteiro(b.producao, 'Dias de produção', 1, 120), instalacao: inteiro(b.instalacao, 'Dias de entrega e montagem', 1, 60),
});

/** Uma linha da lista de medidas. Tamanhos em milímetros; zero quer dizer que não foi informado. */
const peca = b => ({
  movel: texto(b.movel, 'Móvel ou ambiente', 60), nome: texto(b.nome, 'Peça', 80, true), qtd: inteiro(b.qtd ?? 1, 'Quantidade', 1, 999),
  largura: inteiro(b.largura ?? 0, 'Largura', 0, 20000), altura: inteiro(b.altura ?? 0, 'Altura', 0, 20000), profundidade: inteiro(b.profundidade ?? 0, 'Profundidade', 0, 20000),
  obs: texto(b.obs, 'Observação', 200),
});

/** Cadastro do cliente. O endereço daqui é o dele; o da obra fica no projeto. */
const fichaCliente = b => {
  const f = { nome: texto(b.nome, 'Nome do cliente', 80, true), telefone: texto(b.telefone, 'WhatsApp', 20, true).replace(/\D/g, ''), endereco: texto(b.endereco, 'Endereço do cliente', 200, true), obs: texto(b.obs, 'Observação', 500) };
  if (f.telefone.length < 10) erro('WhatsApp: informe o DDD e o número.');
  return f;
};
const igual = t => t.toLowerCase().replace(/\s+/g, ' ');
const semPais = t => t.length > 11 ? t.replace(/^55/, '') : t;
function avisarRepetido(st, f, b, menosId) {
  const x = !b.confirmar && st.clientes.find(c => c.id !== menosId && (igual(c.nome) === igual(f.nome) || semPais(c.telefone) === semPais(f.telefone)));
  if (x) erro(`${x.nome} já está no cadastro com ${igual(x.nome) === igual(f.nome) ? 'este nome' : 'este WhatsApp'}.`, 409, { confirmar: 'Salvar mesmo assim' });
}
const clienteDo = (st, p) => st.clientes.find(c => c.id === p.clienteId);
const escolherCliente = (st, id) => st.clientes.find(c => c.id === id)?.id ?? erro('Escolha um cliente cadastrado.');
const foraDe = p => p.etapas.filter(e => e.fora).map(e => e.ordem);
const listaFora = v => { const l = [...new Set(Array.isArray(v) ? v : [])]; return l.every(o => R.OPCIONAIS.includes(o)) ? l : erro('Esta etapa vale para todos os projetos.'); };

const recebidoDe = p => p.recebimentos.reduce((s, x) => s + x.valor, 0);

/** O que entrou cobre as parcelas na ordem do contrato. `pagoEm` é o dia em que a parcela ficou completa. */
export function parcelasCom(p) {
  const entradas = [...p.recebimentos].sort((a, b) => a.data.localeCompare(b.data));
  let ate = 0;
  return p.parcelas.map(x => {
    const antes = ate; ate += x.valor;
    let soma = 0, pagoEm = null;
    if (x.valor) for (const r of entradas) { soma += r.valor; if (soma >= ate) { pagoEm = r.data; break; } }
    return { ...x, recebido: Math.max(0, Math.min(x.valor, recebidoDe(p) - antes)), pagoEm };
  });
}

export function dinheiroDo(st, p) {
  const gastos = st.gastos.filter(g => g.projetoId === p.id).reduce((s, g) => s + g.valor, 0);
  const recebido = recebidoDe(p);
  const dias = st.dias.filter(d => d.projetoId === p.id).length;
  const sobra = p.valor - gastos;
  return { valor: p.valor, gastos, recebido, aReceber: Math.max(0, p.valor - recebido), sobra, dias, porDia: dias ? Math.round(sobra / dias) : null };
}

export function mes(st, ym, hoje) {
  const pagas = st.projetos.flatMap(p => p.recebimentos.map(x => ({ ...x, projeto: p.nome })));
  const soma = l => l.reduce((s, x) => s + x.valor, 0);
  const g = st.gastos.filter(x => x.data.startsWith(ym)), ano = ym.slice(0, 4);
  const anoTotal = soma(pagas.filter(x => x.data.startsWith(ano))) + (Number(ano) === st.config.anteriorAno ? st.config.anteriorValor : 0);
  return {
    ym, recebido: soma(pagas.filter(x => x.data.startsWith(ym))),
    gastos: soma(g.filter(x => x.categoria !== 'RETIRADA')), retirada: soma(g.filter(x => x.categoria === 'RETIRADA')),
    caixa: st.config.caixaInicial + soma(pagas.filter(x => x.data <= hoje)) - soma(st.gastos.filter(x => x.data <= hoje)),
    mei: { ano, total: anoTotal, teto: R.tetoMei(Number(ano)), alerta: anoTotal >= Math.min(st.config.alertaMei, R.tetoMei(Number(ano))) },
    lancamentos: [
      ...pagas.filter(x => x.data.startsWith(ym)).map(x => ({ data: x.data, tipo: 'ENTRADA', nome: x.obs || 'Recebimento do cliente', projeto: x.projeto, valor: x.valor })),
      ...g.map(x => ({ id: x.id, data: x.data, tipo: x.categoria, nome: x.descricao, valor: -x.valor, foto: x.foto, projeto: st.projetos.find(p => p.id === x.projetoId)?.nome })),
    ].sort((a, b) => b.data.localeCompare(a.data)),
  };
}

const atual = p => p.etapas.find(e => !e.concluidaEm && !e.fora);
const etapaDe = (p, ordem) => p.etapas[ordem - 1];
export const aprovado = p => !!etapaDe(p, R.APROVACAO).concluidaEm;
/** O orçamento enviado que ainda espera a resposta do cliente. */
const esperando = p => atual(p)?.ordem === R.APROVACAO ? p.propostas.find(x => !x.resposta) : undefined;
const responder = (p, resposta, c) => { for (const x of p.propostas) if (!x.resposta) Object.assign(x, { resposta, respondidaEm: c.agora }); };

/** Na aprovação, marca as datas a partir do início escolhido, sem usar os dias já ocupados da oficina. */
function marcarDatas(st, p, d, inicio, hoje) {
  const outros = { ...st, projetos: st.projetos.filter(x => x !== p) };
  R.planejar(d, inicio, cal(st), ocupados(outros, hoje), p.pedraEm, foraDe(p))
    .forEach((x, i) => { if (i + 1 >= R.CONTRATO) Object.assign(p.etapas[i], x); });
  p.duracoes = d; p.prometido = etapaDe(p, R.INSTALACAO).fim;
}

/** A tarefa do dia: primeiro o que já está em produção, depois o que foi começado, depois a data mais próxima. O que espera o cliente vem depois. */
export function tarefas(st, hoje) {
  return st.projetos.filter(p => p.status === 'ATIVO' && atual(p)).map(p => ({ p, e: atual(p) }))
    .map(({ p, e }) => ({ projetoId: p.id, etapaId: e.id, inicio: e.inicio, peso: (R.produzindo(p) ? 0 : e.ordem === R.APROVACAO ? 4 : e.iniciadaEm ? 1 : aprovado(p) ? 2 : 3) + (e.ordem === R.POS_VENDA && e.inicio > hoje ? 5 : 0) }))
    .sort((a, b) => a.peso - b.peso || a.inicio.localeCompare(b.inicio));
}

function conflitos(st) {
  const c = cal(st), dono = new Map(), r = new Map();
  for (const p of st.projetos.filter(p => p.status === 'ATIVO' && aprovado(p))) for (const e of R.valem(p)) {
    if (!naOficina(e) || e.concluidaEm) continue;
    for (const d of c.dias(e.inicio, e.fim)) {
      if (dono.has(d) && dono.get(d) !== p.nome) { const k = [dono.get(d), p.nome].join(' e '); if (!r.has(k)) r.set(k, d); }
      else dono.set(d, p.nome);
    }
  }
  return [...r].map(([nomes, dia]) => ({ nomes, dia }));
}

/** Tudo o que a tela precisa, já sem dinheiro para quem não pode ver. */
export function visao(st, u, hoje, ym = hoje.slice(0, 7)) {
  const ve = pode(u, 'dinheiro'), c = cal(st);
  const projetos = st.projetos.map(p => {
    const inst = etapaDe(p, R.INSTALACAO), aberta = atual(p), { nome: cliente, telefone } = clienteDo(st, p);
    const base = {
      ...p, cliente, telefone, etapas: R.valem(p), fora: foraDe(p), previsao: aprovado(p) ? inst.concluidaEm ?? inst.fim : null, etapaAtual: aberta?.id ?? null,
      aprovado: aprovado(p), enviadoEm: esperando(p)?.em ?? null,
      atrasada: p.status === 'ATIVO' && !!aberta && aprovado(p) && aberta.fim < hoje,
      passouPrazo: p.status === 'ATIVO' && aprovado(p) && !inst.concluidaEm && inst.fim > p.prometido,
      registros: st.registros.filter(r => r.projetoId === p.id).sort((a, b) => b.em.localeCompare(a.em)),
    };
    if (ve) return { ...base, parcelas: parcelasCom(p).map(x => ({ ...x, etapa: R.vencimento(p, x) })), dinheiro: dinheiroDo(st, p), listaGastos: st.gastos.filter(g => g.projetoId === p.id) };
    const { valor, parcelas, recebimentos, contratos, propostas, ...resto } = base;
    return resto;
  });
  const { meta, custoMensal, caixaInicial, alertaMei, anteriorAno, anteriorValor, ...publica } = st.config;
  return {
    hoje, semProducao: Array.from({ length: 366 }, (_, i) => R.somaDias(hoje, i)).filter(d => !c.util(d)), ocupacao: ocupacao(st, hoje), projetos,
    clientes: pode(u, 'projetos') ? st.clientes : st.clientes.map(({ id, nome, telefone }) => ({ id, nome, telefone })), tarefas: tarefas(st, hoje), conflitos: conflitos(st),
    agenda: st.agenda.filter(a => a.data >= R.somaDias(hoje, -366)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)),
    config: ve ? st.config : publica, mes: ve ? mes(st, ym, hoje) : null,
    materiais: ve ? st.gastos.filter(g => g.categoria === 'MATERIAL').sort((a, b) => b.data.localeCompare(a.data)) : null,
    historico: u.papel === 'ADMIN' ? st.historico.slice(-60).reverse() : [], reportes: u.papel === 'ADMIN' ? st.reportes.slice(-50).reverse() : [],
  };
}

/** Todas as imagens do aplicativo, da mais nova para a mais antiga. Notas e contratos só para quem vê o dinheiro. */
export function galeria(st, u) {
  const l = [
    ...st.registros.filter(r => r.foto).map(r => ({ arquivo: r.foto, origem: 'REGISTRO', projetoId: r.projetoId, ordem: r.ordem, texto: r.texto, em: r.em, por: r.por })),
    ...st.galeria.map(g => ({ arquivo: g.arquivo, origem: 'GALERIA', id: g.id, projetoId: g.projetoId, trabalho: g.trabalho, em: g.em, por: g.por })),
  ];
  if (pode(u, 'dinheiro')) l.push(
    ...st.gastos.filter(g => g.foto).map(g => ({ arquivo: g.foto, origem: 'NOTA', projetoId: g.projetoId, texto: g.descricao, em: g.data })),
    ...st.projetos.flatMap(p => p.contratos.filter(c => !c.arquivo.endsWith('.pdf')).map(c => ({ arquivo: c.arquivo, origem: 'CONTRATO', projetoId: p.id, texto: c.nome, em: c.em, por: c.por }))),
  );
  return l.map(x => { const { descricao = '', marcas = [] } = st.imagens[x.arquivo] ?? {}; return { ...x, descricao, marcas }; }).sort((a, b) => b.em.localeCompare(a.em));
}
/** Fotos de trabalho em que ninguém escreveu nada ainda. Notas e contratos nunca entram. */
export const fotosSemDescricao = st => {
  const notas = new Set(st.gastos.map(g => g.foto));
  return galeria(st, { papel: 'MARCENEIRO' }).filter(x => !x.descricao && !x.marcas.length && !notas.has(x.arquivo)).map(x => x.arquivo);
};
/** Guarda na galeria uma foto enviada de fora do aplicativo, sem projeto. */
export function juntarFoto(st, arq, trabalho, agora, id) {
  if (galeria(st, { papel: 'ADMIN' }).some(x => x.arquivo === arq)) erro('Esta foto já está guardada.', 409);
  st.galeria.push({ id, arquivo: arq, projetoId: null, trabalho: texto(trabalho, 'Nome do trabalho', 60, true), em: agora, por: 'Claude' });
  st.historico.push({ em: agora, por: 'Claude', oque: 'Guardou uma foto na galeria' }); if (st.historico.length > 1000) st.historico.shift();
}
/** Grava a descrição feita fora do aplicativo. Só vale para foto ainda sem nada: nunca passa por cima do que já existe. */
export function descreverFoto(st, b, agora) {
  if (!fotosSemDescricao(st).includes(b?.arquivo)) erro('Esta foto não existe ou já tem descrição.', 409);
  st.imagens[b.arquivo] = { descricao: texto(b.descricao, 'Descrição', 500, true), marcas: marcasDe(b.marcas) };
  st.historico.push({ em: agora, por: 'Claude', oque: 'Descreveu uma foto da galeria' }); if (st.historico.length > 1000) st.historico.shift();
}
const esquecerFoto = (st, foto) => { if (foto && !galeria(st, { papel: 'ADMIN' }).some(x => x.arquivo === foto)) delete st.imagens[foto]; };

/** O que o cliente vê pelo link: nada de valores, telefone, endereço ou anotações internas. */
export function paginaCliente(st, token) {
  const p = typeof token === 'string' && token.length >= 32 && st.projetos.find(p => p.linkAtivo && p.token === token);
  if (!p) erro('Este link não está mais ativo. Fale com a marcenaria.', 404);
  const etapas = R.valem(p), feitas = etapas.filter(e => e.concluidaEm).length, inst = etapaDe(p, R.INSTALACAO);
  return {
    oficina: st.config.oficina, whatsapp: st.config.whatsapp, projeto: p.nome, cliente: clienteDo(st, p).nome.split(' ')[0], feitas,
    faltam: etapas.length - feitas, previsao: aprovado(p) ? inst.concluidaEm ?? inst.fim : null, instalado: !!inst.concluidaEm,
    etapas: etapas.map(e => ({ nome: R.ETAPAS[e.ordem - 1].cliente, feitaEm: e.concluidaEm, agora: e.id === atual(p)?.id && !!e.iniciadaEm })),
    fotos: st.registros.filter(r => r.projetoId === p.id && r.cliente && r.foto).sort((a, b) => b.em.localeCompare(a.em)).map(r => ({ id: r.foto, em: R.hojeSP(new Date(r.em)), etapa: R.ETAPAS[r.ordem - 1].cliente })),
  };
}

function trabalhou(st, p, hoje) {
  if (!st.dias.some(d => d.projetoId === p.id && d.data === hoje)) st.dias.push({ projetoId: p.id, data: hoje });
}

function podeMexerNaEtapa(st, p, e, b) {
  if (p.status !== 'ATIVO') erro('Este projeto não está ativo.');
  if (e.fora) erro('Este projeto não tem esta etapa.', 409);
  if (e.concluidaEm) erro('Esta etapa já foi concluída.');
  const antes = R.valem(p).find(x => x.ordem < e.ordem && !x.concluidaEm);
  if (antes) erro(`Conclua antes: ${R.ETAPAS[antes.ordem - 1].nome}.`, 409);
  if (R.PRODUCAO.includes(e.ordem) && !R.produzindo(p) && !b.confirmar) {
    const outro = st.projetos.find(x => x.id !== p.id && R.produzindo(x));
    if (outro) erro(`${outro.nome} ainda está em produção. Termine a parte da oficina dele antes de começar outro no corte.`, 409, { confirmar: 'Começar mesmo assim' });
  }
}

const rotas = [
  ['clientes', 'projetos', (st, b, c) => {
    const f = fichaCliente(b); avisarRepetido(st, f, b);
    const x = { id: c.id(), ...f, criadoEm: c.agora }; st.clientes.push(x); c.anotar(`Cadastrou o cliente ${x.nome}`);
    return { id: x.id };
  }],
  ['clientes/:id', 'projetos', (st, b, c, [id]) => {
    const x = achar(st.clientes, id, 'Cliente'), f = fichaCliente(b); avisarRepetido(st, f, b, id);
    Object.assign(x, f); c.anotar(`Mudou o cadastro de ${x.nome}`);
  }],
  ['clientes/:id/apagar', 'projetos', (st, b, c, [id]) => {
    const x = achar(st.clientes, id, 'Cliente');
    if (st.projetos.some(p => p.clienteId === id)) erro('Este cliente tem projeto. O cadastro não pode ser apagado.', 409);
    st.clientes = st.clientes.filter(y => y !== x); c.anotar(`Apagou o cadastro de ${x.nome}`);
  }],
  ['projetos', 'projetos', (st, b, c) => {
    const valor = inteiro(b.valor ?? 0, 'Valor', 0, 1e10);
    // Projeto novo é um orçamento: as outras datas só existem depois da aprovação do cliente.
    const fora = listaFora(b.fora), etapas = R.ETAPAS.map((_, i) => { const d = i + 1 <= R.APROVACAO ? c.hoje : null; return { id: c.id(), ordem: i + 1, inicio: d, fim: d, iniciadaEm: null, concluidaEm: null, fora: fora.includes(i + 1) }; });
    const p = {
      id: c.id(), nome: texto(b.nome, 'Nome do projeto', 60, true), clienteId: escolherCliente(st, b.clienteId),
      endereco: texto(b.endereco, 'Endereço da obra', 200), valor, duracoes: null, pedraEm: null, prometido: null, status: 'ATIVO', criadoEm: c.agora,
      etapas, parcelas: R.parcelasDe(valor).map(x => ({ id: c.id(), ...x })), recebimentos: [], contratos: [], propostas: [], pecas: [], etapasRevistas: true, token: c.token(), linkAtivo: false,
    };
    st.projetos.push(p); c.anotar(`Criou o projeto ${p.nome}`);
    return { id: p.id };
  }],
  ['projetos/:id', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    const n = { nome: texto(b.nome, 'Nome do projeto', 60, true), clienteId: escolherCliente(st, b.clienteId), endereco: texto(b.endereco, 'Endereço da obra', 200), prometido: aprovado(p) ? data(b.prometido, 'Prazo prometido') : p.prometido, pedraEm: data(b.pedraEm, 'Data da pedra', false) };
    if (n.pedraEm && n.pedraEm !== p.pedraEm && aprovado(p) && !etapaDe(p, R.ACABAMENTO).fora && !etapaDe(p, R.ACABAMENTO).concluidaEm) {
      const inst = etapaDe(p, R.INSTALACAO), base = inst.concluidaEm ?? inst.fim, d = cal(st).proximo(R.somaDias(n.pedraEm > base ? n.pedraEm : base, 1));
      Object.assign(etapaDe(p, R.ACABAMENTO), { inicio: d, fim: d });
    }
    Object.assign(p, n); c.anotar(`Editou o projeto ${p.nome}`);
  }],
  ['projetos/:id/valor', 'dinheiro', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), v = inteiro(b.valor, 'Valor', 1, 1e10);
    if (v < recebidoDe(p)) erro('O valor é menor do que já foi recebido. Confira os recebimentos primeiro.');
    const mudou = p.valor && v !== p.valor, contrato = etapaDe(p, R.CONTRATO), refazer = mudou && aprovado(p) && !contrato.concluidaEm;
    if (refazer && !b.confirmar) erro(`O cliente aprovou ${reais(p.valor)}. Com outro valor, ele precisa aprovar de novo.`, 409, { confirmar: 'Mudar o valor' });
    const completas = new Set(parcelasCom(p).filter(x => x.pagoEm).map(x => x.id));
    if (completas.size) {
      const pagas = p.parcelas.filter(x => completas.has(x.id)), abertas = p.parcelas.filter(x => !completas.has(x.id));
      const resto = v - pagas.reduce((s, x) => s + x.valor, 0);
      if (resto < 0 || !abertas.length && resto) erro('O novo valor não fecha com as parcelas já pagas. Desfaça um recebimento primeiro.');
      const pct = abertas.map(x => R.PARCELAS.find(y => y.etapa === x.etapa).pct), t = pct.reduce((a, x) => a + x, 0);
      abertas.forEach((x, i) => { x.valor = Math.floor(resto * pct[i] / t); });
      if (abertas.length) abertas.at(-1).valor += resto - abertas.reduce((s, x) => s + x.valor, 0);
    } else R.parcelasDe(v).forEach((x, i) => { p.parcelas[i].valor = x.valor; });
    if (refazer) { Object.assign(etapaDe(p, R.APROVACAO), { iniciadaEm: null, concluidaEm: null }); contrato.iniciadaEm = null; }
    if (mudou && esperando(p)) { responder(p, 'TROCADA', c); etapaDe(p, R.APROVACAO).iniciadaEm = null; }
    p.valor = v; c.anotar(`Definiu ${reais(v)} no projeto ${p.nome}`);
  }],
  ['projetos/:id/status', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    if (!['ATIVO', 'CANCELADO'].includes(b.status)) erro('Situação inválida.');
    p.status = b.status === 'ATIVO' && !atual(p) ? 'CONCLUIDO' : b.status; if (p.status === 'CANCELADO') p.linkAtivo = false;
    c.anotar(`${b.status === 'ATIVO' ? 'Reabriu' : 'Cancelou'} o projeto ${p.nome}`);
  }],
  ['projetos/:id/link', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    if (b.novo) p.token = c.token();
    p.linkAtivo = !!b.ativo; c.anotar(`${p.linkAtivo ? 'Ligou' : 'Desligou'} a página do cliente de ${p.nome}`);
  }],
  ['projetos/:id/refazer', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    if (!aprovado(p)) erro('As datas são marcadas quando o cliente aprovar.', 409);
    R.empurrar(R.valem(p), c.hoje, cal(st)); c.anotar(`Refez as datas de ${p.nome}`);
  }],
  ['projetos/:id/etapas', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), fora = listaFora(b.fora), ca = cal(st);
    if (p.status === 'CANCELADO') erro('Reabra o projeto primeiro.');
    const sai = p.etapas.filter(e => !e.fora && fora.includes(e.ordem)), entra = p.etapas.filter(e => e.fora && !fora.includes(e.ordem));
    const feita = sai.find(e => e.concluidaEm), tarde = entra.find(e => p.etapas.some(x => x.ordem > e.ordem && x.concluidaEm));
    if (feita) erro(`${R.ETAPAS[feita.ordem - 1].nome} já foi concluída e não pode sair.`, 409);
    if (tarde) erro(`${R.ETAPAS[tarde.ordem - 1].nome} vem antes de uma etapa já concluída e não pode entrar.`, 409);
    for (const e of sai) Object.assign(e, { fora: true, iniciadaEm: null });
    for (const e of entra) {
      e.fora = false;
      if (!aprovado(p)) continue;
      // Entra com um dia, logo depois da etapa anterior. As outras datas só andam se for preciso.
      const fim = R.valem(p).filter(x => x.ordem < e.ordem).at(-1).fim, base = e.ordem === R.ACABAMENTO && p.pedraEm > fim ? p.pedraEm : fim;
      e.inicio = e.fim = ca.proximo(R.somaDias(base, 1));
    }
    if (entra.length && aprovado(p)) R.empurrar(R.valem(p), atual(p).inicio, ca);
    p.status = atual(p) ? 'ATIVO' : 'CONCLUIDO'; c.anotar(`Mudou as etapas de ${p.nome}`);
  }],
  ['projetos/:id/orcamento/enviar', 'dinheiro', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = etapaDe(p, R.APROVACAO);
    podeMexerNaEtapa(st, p, e, b);
    responder(p, 'TROCADA', c); p.propostas.push({ id: c.id(), valor: p.valor, em: c.agora, por: c.u.nome, resposta: null, respondidaEm: null });
    e.iniciadaEm = c.hoje; c.anotar(`Enviou o orçamento de ${reais(p.valor)} de ${p.nome}`);
  }],
  ['projetos/:id/orcamento/mudanca', 'projetos', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = etapaDe(p, R.APROVACAO), pedido = texto(b.texto, 'O que o cliente pediu', 300, true);
    podeMexerNaEtapa(st, p, e, b);
    responder(p, 'MUDANCA', c); e.iniciadaEm = null;
    Object.assign(etapaDe(p, R.ORCAMENTO), { inicio: c.hoje, fim: c.hoje, iniciadaEm: c.hoje, concluidaEm: null });
    st.registros.push({ id: c.id(), projetoId: p.id, ordem: e.ordem, texto: 'O cliente pediu mudança no orçamento.', proxima: pedido, foto: null, audio: null, cliente: false, em: c.agora, por: c.u.nome });
    c.anotar(`Anotou o pedido de mudança em ${p.nome}`);
  }],
  ['projetos/:id/etapas/:e/comecar', null, (st, b, c, [id, eid]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = achar(p.etapas, eid, 'Etapa');
    podeMexerNaEtapa(st, p, e, b);
    if (e.ordem === R.APROVACAO) erro('Agora é com o cliente: envie o orçamento e espere a resposta.', 409);
    e.iniciadaEm ??= c.hoje; trabalhou(st, p, c.hoje); c.anotar(`Começou ${R.ETAPAS[e.ordem - 1].nome} em ${p.nome}`);
  }],
  ['projetos/:id/etapas/:e/concluir', null, (st, b, c, [id, eid]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = achar(p.etapas, eid, 'Etapa');
    podeMexerNaEtapa(st, p, e, b);
    if (e.ordem === R.APROVACAO) exigir(c.u, 'projetos');
    if (e.ordem <= R.CONTRATO && !p.valor) erro('Faça o orçamento antes: o projeto está sem valor.', 409);
    const obs = texto(b.texto, 'Observação', 1000), foto = arquivo(b.foto, 'f');
    // Quem aprova escolhe o início e os prazos; sem eles a aprovação não vale.
    const plano = e.ordem === R.APROVACAO ? { inicio: data(b.inicio, 'Data de início'), d: duracoes(b, foraDe(p)) } : null;
    const falta = parcelasCom(p).find(x => R.vencimento(p, x) === e.ordem && !x.pagoEm);
    if (falta && !b.confirmar) erro(`A parcela "${falta.nome}" ainda não foi recebida${falta.recebido ? ' por inteiro' : ''}.`, 409, { confirmar: 'Concluir mesmo assim' });
    if (obs || foto) st.registros.push({ id: c.id(), projetoId: p.id, ordem: e.ordem, texto: obs, proxima: '', foto, audio: null, cliente: !!foto && !!b.cliente && pode(c.u, 'projetos'), final: true, em: c.agora, por: c.u.nome });
    e.iniciadaEm ??= c.hoje; e.concluidaEm = c.hoje;
    if (e.ordem === R.APROVACAO) {
      if (!p.propostas.some(x => !x.resposta)) p.propostas.push({ id: c.id(), valor: p.valor, em: c.agora, por: c.u.nome, resposta: null, respondidaEm: null });
      responder(p, 'APROVADA', c);
    }
    if (![R.APROVACAO, R.POS_VENDA].includes(e.ordem)) trabalhou(st, p, c.hoje);
    const prox = atual(p);
    if (!prox) p.status = 'CONCLUIDO';
    else if (e.ordem === R.ORCAMENTO) prox.inicio = prox.fim = c.hoje;
    else if (e.ordem === R.APROVACAO) marcarDatas(st, p, plano.d, plano.inicio, c.hoje);
    else if (e.ordem < R.ACABAMENTO) R.empurrar(R.valem(p), e.ordem === R.CONTRATO ? c.hoje : R.somaDias(c.hoje, 1), cal(st));
    c.anotar(`Concluiu ${R.ETAPAS[e.ordem - 1].nome} em ${p.nome}`);
  }],
  ['projetos/:id/etapas/:e/reabrir', 'projetos', (st, b, c, [id, eid]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = achar(p.etapas, eid, 'Etapa');
    if (p.status === 'CANCELADO') erro('Reabra o projeto primeiro.');
    if (p.etapas.some(x => x.ordem > e.ordem && x.concluidaEm)) erro('Reabra primeiro a última etapa concluída.', 409);
    if (e.ordem === R.ORCAMENTO) { responder(p, 'TROCADA', c); etapaDe(p, R.APROVACAO).iniciadaEm = null; }
    e.concluidaEm = null; p.status = 'ATIVO'; c.anotar(`Reabriu ${R.ETAPAS[e.ordem - 1].nome} em ${p.nome}`);
  }],
  ['projetos/:id/etapas/:e/datas', 'projetos', (st, b, c, [id, eid]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = achar(p.etapas, eid, 'Etapa'), i = data(b.inicio, 'Início'), f = data(b.fim, 'Fim');
    if (!aprovado(p)) erro('As datas são marcadas quando o cliente aprovar.', 409);
    if (f < i) erro('O fim não pode ser antes do início.');
    if (R.difDias(i, f) > 180) erro('A etapa pode ter no máximo 180 dias.');
    e.inicio = i; e.fim = f; c.anotar(`Mudou as datas de ${R.ETAPAS[e.ordem - 1].nome} em ${p.nome}`);
  }],
  ['projetos/:id/registros', null, (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), e = atual(p) ?? R.valem(p).at(-1);
    const r = { id: c.id(), projetoId: p.id, ordem: e.ordem, texto: texto(b.texto, 'O que fez', 1000), proxima: texto(b.proxima, 'Próxima ação', 300), foto: arquivo(b.foto, 'f'), audio: arquivo(b.audio, 'a'), cliente: !!b.foto && !!b.cliente && pode(c.u, 'projetos'), em: c.agora, por: c.u.nome };
    if (!r.texto && !r.proxima && !r.foto && !r.audio) erro('Escreva, fotografe ou grave alguma coisa.');
    st.registros.push(r); trabalhou(st, p, c.hoje);
  }],
  ['projetos/:id/pecas', null, (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    if (p.pecas.length >= 500) erro('A lista chegou ao limite de 500 peças.');
    const x = { id: c.id(), ...peca(b) }; p.pecas.push(x); c.anotar(`Anotou a medida de ${x.nome} em ${p.nome}`);
  }],
  ['projetos/:id/pecas/:x', null, (st, b, c, [id, x]) => {
    const p = achar(st.projetos, id, 'Projeto'), v = achar(p.pecas, x, 'Peça');
    Object.assign(v, peca(b)); c.anotar(`Mudou a medida de ${v.nome} em ${p.nome}`);
  }],
  ['projetos/:id/pecas/:x/apagar', null, (st, b, c, [id, x]) => {
    const p = achar(st.projetos, id, 'Projeto'), v = achar(p.pecas, x, 'Peça');
    p.pecas = p.pecas.filter(y => y !== v); c.anotar(`Apagou a medida de ${v.nome} de ${p.nome}`);
  }],
  ['registros/:id/cliente', 'projetos', (st, b, c, [id]) => {
    const r = achar(st.registros, id, 'Registro');
    if (!r.foto) erro('Só fotos aparecem para o cliente.');
    r.cliente = !!b.cliente; c.anotar(`${r.cliente ? 'Mostrou' : 'Escondeu'} uma foto na página do cliente`);
  }],
  ['registros/:id/apagar', 'projetos', (st, b, c, [id]) => {
    const r = achar(st.registros, id, 'Registro'); st.registros = st.registros.filter(x => x !== r); esquecerFoto(st, r.foto); c.anotar('Apagou um registro');
  }],
  ['projetos/:id/recebimentos', 'dinheiro', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto');
    if (!FORMAS.includes(b.forma)) erro('Escolha a forma de pagamento.');
    const r = { id: c.id(), valor: inteiro(b.valor, 'Valor recebido', 1, 1e10), data: data(b.data, 'Data do recebimento'), forma: b.forma, obs: texto(b.obs, 'Observação', 200) };
    if (r.data > c.hoje) erro('A data do recebimento está no futuro.');
    const passa = recebidoDe(p) + r.valor - p.valor;
    if (p.valor && passa > 0 && !b.confirmar) erro(`Com este valor, o recebido passa ${reais(passa)} do preço do projeto.`, 409, { confirmar: 'Lançar mesmo assim' });
    p.recebimentos.push(r); c.anotar(`Recebeu ${reais(r.valor)} de ${p.nome}`);
  }],
  ['projetos/:id/recebimentos/:x/apagar', 'dinheiro', (st, b, c, [id, x]) => {
    const p = achar(st.projetos, id, 'Projeto'), r = achar(p.recebimentos, x, 'Recebimento');
    p.recebimentos = p.recebimentos.filter(y => y !== r); c.anotar(`Apagou o recebimento de ${reais(r.valor)} de ${p.nome}`);
  }],
  ['projetos/:id/contratos', 'dinheiro', (st, b, c, [id]) => {
    const p = achar(st.projetos, id, 'Projeto'), nome = texto(b.nome, 'Nome do documento', 60, true), l = Array.isArray(b.arquivos) ? b.arquivos.map(x => arquivo(x, 'd')) : [];
    if (!aprovado(p)) erro('O contrato entra depois da aprovação do cliente.', 409);
    if (!l.length || l.length > 30 || l.includes(null)) erro('Escolha de 1 a 30 arquivos do contrato.');
    l.forEach((arq, i) => p.contratos.push({ id: c.id(), arquivo: arq, nome: l.length > 1 ? `${nome}, parte ${i + 1}` : nome, em: c.agora, por: c.u.nome })); c.anotar(`Guardou ${nome} em ${p.nome}`);
  }],
  ['projetos/:id/contratos/:x/apagar', 'dinheiro', (st, b, c, [id, x]) => {
    const p = achar(st.projetos, id, 'Projeto'), d = achar(p.contratos, x, 'Documento');
    p.contratos = p.contratos.filter(y => y !== d); esquecerFoto(st, d.arquivo); c.anotar(`Apagou ${d.nome} de ${p.nome}`);
  }],
  ['galeria', null, (st, b, c) => {
    const l = Array.isArray(b.arquivos) ? b.arquivos.map(x => arquivo(x, 'f')) : [], trabalho = texto(b.trabalho, 'Nome do trabalho', 60);
    if (!l.length || l.length > 30 || l.includes(null)) erro('Escolha de 1 a 30 fotos.');
    const p = b.projetoId ? achar(st.projetos, b.projetoId, 'Projeto') : null;
    for (const arq of l) {
      if (galeria(st, { papel: 'ADMIN' }).some(x => x.arquivo === arq)) erro('Esta foto já está guardada.');
      st.galeria.push({ id: c.id(), arquivo: arq, projetoId: p?.id ?? null, trabalho: p ? '' : trabalho, em: c.agora, por: c.u.nome });
    }
    c.anotar(`Guardou ${l.length === 1 ? 'uma foto' : `${l.length} fotos`} na galeria`);
  }],
  ['galeria/:id/apagar', 'projetos', (st, b, c, [id]) => {
    const g = achar(st.galeria, id, 'Foto'); st.galeria = st.galeria.filter(x => x !== g); esquecerFoto(st, g.arquivo); c.anotar('Apagou uma foto da galeria');
  }],
  ['imagens', null, (st, b, c) => {
    const x = galeria(st, c.u).find(y => y.arquivo === b.arquivo) ?? erro('Foto não encontrada.', 404);
    st.imagens[x.arquivo] = { descricao: texto(b.descricao, 'Descrição', 500), marcas: marcasDe(b.marcas) }; c.anotar('Mudou as informações de uma foto');
  }],
  ['gastos', null, (st, b, c) => {
    if (b.projetoId) achar(st.projetos, b.projetoId, 'Projeto'); else exigir(c.u, 'dinheiro');
    if (!CATEGORIAS.includes(b.categoria)) erro('Escolha o tipo de gasto.');
    const g = { id: c.id(), projetoId: b.projetoId || null, descricao: texto(b.descricao, 'Descrição', 120, true), categoria: b.categoria, valor: inteiro(b.valor, 'Valor', 1, 1e10), data: data(b.data, 'Data'), foto: arquivo(b.foto, 'f') };
    if (g.data > c.hoje) erro('A data do gasto está no futuro.');
    st.gastos.push(g); c.anotar(`Lançou o gasto ${g.descricao}, ${reais(g.valor)}`);
  }],
  ['gastos/:id/apagar', 'dinheiro', (st, b, c, [id]) => {
    const g = achar(st.gastos, id, 'Gasto'); st.gastos = st.gastos.filter(x => x !== g); esquecerFoto(st, g.foto); c.anotar(`Apagou o gasto ${g.descricao}, ${reais(g.valor)}`);
  }],
  ['agenda', null, (st, b, c) => {
    if (!TIPOS_AGENDA.includes(b.tipo)) erro('Escolha o tipo de compromisso.');
    if (b.projetoId) achar(st.projetos, b.projetoId, 'Projeto');
    const hora = b.hora && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.hora) ? b.hora : '';
    st.agenda.push({ id: c.id(), tipo: b.tipo, titulo: texto(b.titulo, 'Título', 80, true), data: data(b.data, 'Data'), hora, projetoId: b.projetoId || null, ocupaDia: ['DIARIA', 'FOLGA'].includes(b.tipo) || !!b.ocupaDia });
    c.anotar(`Marcou na agenda: ${b.titulo}`);
  }],
  ['agenda/:id/apagar', null, (st, b, c, [id]) => {
    const a = achar(st.agenda, id, 'Compromisso'); st.agenda = st.agenda.filter(x => x !== a); c.anotar(`Desmarcou: ${a.titulo}`);
  }],
  ['config', 'ADMIN', (st, b, c) => {
    const m = (k, nome, min = 0) => inteiro(b[k], nome, min, 1e10);
    st.config = {
      oficina: texto(b.oficina, 'Nome da oficina', 60, true), whatsapp: texto(b.whatsapp, 'WhatsApp', 20).replace(/\D/g, ''),
      meta: m('meta', 'Meta do mês'), custoMensal: m('custoMensal', 'Retirada do mês'), caixaInicial: m('caixaInicial', 'Caixa inicial', -1e10), alertaMei: m('alertaMei', 'Aviso do MEI', 1),
      anteriorAno: inteiro(b.anteriorAno, 'Ano', 2020, 2100), anteriorValor: m('anteriorValor', 'Recebido antes'), diaLivre: inteiro(b.diaLivre, 'Dia livre', 0, 5),
    };
    c.anotar('Mudou os ajustes');
  }],
  ['reportes', null, (st, b, c) => {
    st.reportes.push({ id: c.id(), texto: texto(b.texto, 'Mensagem', 1000, true), em: c.agora, por: c.u.nome });
    if (st.reportes.length > 200) st.reportes.shift();
  }],
].map(([r, perm, f]) => ({ re: new RegExp('^/api/' + r.replace(/:\w+/g, '([\\w-]{1,40})') + '$'), perm, f }));

/** Próxima data de entrega que cabe na agenda, sem gravar nada. */
export function simular(st, b, hoje) {
  const inicio = b.inicio ? data(b.inicio, 'Início') : hoje;
  // Zero dia quer dizer que o projeto não tem aquela parte.
  const fora = [...b.medicao === 0 ? [4] : [], ...b.compra === 0 ? [5] : [], ...b.producao === 0 ? R.PRODUCAO : []];
  const x = R.planejar(duracoes(b, fora), inicio, cal(st), ocupados(st, hoje), null, fora);
  return { corte: R.PRODUCAO.map(o => x[o - 1].inicio).find(Boolean) ?? null, instalacao: x[R.INSTALACAO - 1].inicio, entrega: x[R.INSTALACAO - 1].fim };
}

/** Executa uma ação. ctx: { u, hoje, agora, id(), token() }. Lança Falha se algo estiver errado. */
export function executar(st, caminho, corpo, ctx) {
  const b = corpo && typeof corpo === 'object' ? corpo : {};
  if (caminho === '/api/simular') return simular(st, b, ctx.hoje);
  for (const r of rotas) {
    const m = r.re.exec(caminho);
    if (!m) continue;
    if (r.perm === 'ADMIN' ? ctx.u.papel !== 'ADMIN' : r.perm && !pode(ctx.u, r.perm)) erro('Você não tem permissão para isso.', 403);
    ctx.anotar = oque => { st.historico.push({ em: ctx.agora, por: ctx.u.nome, oque }); if (st.historico.length > 1000) st.historico.shift(); };
    return r.f(st, b, ctx, m.slice(1)) ?? {};
  }
  erro('Endereço não encontrado.', 404);
}
