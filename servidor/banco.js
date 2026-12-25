// Guarda o estado em um arquivo JSON, gravado de forma atômica, com uma cópia por dia.
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, copyFileSync, readdirSync, unlinkSync, openSync, fsyncSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { estadoNovo, CONFIG } from '../lib/nucleo.js';
import { hojeSP } from '../lib/regras.js';

export function abrirBanco(pasta) {
  mkdirSync(join(pasta, 'arquivos'), { recursive: true });
  mkdirSync(join(pasta, 'copias'), { recursive: true });
  const arq = join(pasta, 'dados.json');
  // Se o arquivo existir e estiver estragado, o erro sobe: melhor parar do que começar vazio por cima.
  let estado = existsSync(arq) ? { ...estadoNovo(), ...JSON.parse(readFileSync(arq, 'utf8')) } : estadoNovo();
  estado.config = { ...CONFIG, ...estado.config };
  // Troca única do nome antigo. A marca impede desfazer um nome escolhido depois em Ajustes.
  if (!estado.nomeRevisto) {
    if (estado.config.oficina === 'Móveis Cardoso') estado.config.oficina = CONFIG.oficina;
    estado.nomeRevisto = true;
  }

  // Até a 1.0.1 o recebimento era só uma data na parcela. Agora cada entrada tem valor próprio.
  for (const p of estado.projetos) if (!p.recebimentos) {
    p.recebimentos = p.parcelas.filter(x => x.pagoEm).map(x => ({ id: x.id, valor: x.valor, data: x.pagoEm, forma: 'OUTRO', obs: x.nome }));
    for (const x of p.parcelas) delete x.pagoEm;
  }

  // Contratos guardados existem desde a 1.2.0.
  for (const p of estado.projetos) p.contratos ??= [];
  // Medidas e peças existem desde a 1.3.0.
  for (const p of estado.projetos) p.pecas ??= [];
  // Até a 1.5 o processo tinha nove etapas e começava no contrato. Medidas e aprovação entraram antes dele.
  for (const p of estado.projetos) {
    p.propostas ??= [];
    if (p.etapas?.length !== 9) continue;
    const c = p.etapas[0], pago = p.recebimentos.map(x => x.data).sort()[0], doc = p.contratos[0]?.em;
    // Contrato começado, contrato guardado ou dinheiro recebido: o cliente já tinha aprovado.
    const quando = c.concluidaEm ?? c.iniciadaEm ?? pago ?? (doc ? hojeSP(new Date(doc)) : null);
    for (const e of p.etapas) e.ordem += 2;
    for (const x of p.parcelas) x.etapa += 2;
    for (const r of estado.registros) if (r.projetoId === p.id) r.ordem += 2;
    p.etapas.unshift(...['medidas', 'aprovacao'].map((k, i) => ({ id: `${p.id}-${k}`, ordem: i + 1, inicio: quando ?? c.inicio, fim: quando ?? c.inicio, iniciadaEm: quando, concluidaEm: quando })));
  }

  // Desde a 1.7.0 cada projeto tem as suas etapas. Painel não tem pré-montagem nem acabamento depois da pedra.
  for (const p of estado.projetos) if (p.etapas && !p.etapasRevistas) {
    if (/^pain[eé]/i.test(p.nome ?? '')) for (const e of p.etapas) if ([8, 10].includes(e.ordem) && !e.concluidaEm && !p.etapas.some(x => x.ordem > e.ordem && x.concluidaEm)) Object.assign(e, { fora: true, iniciadaEm: null });
    p.etapasRevistas = true;
  }

  // Até a 1.7.0 o cliente era só um texto no projeto. Mesmo nome e mesmo telefone viram um cadastro.
  // O endereço que já existia é o da obra e fica no projeto; o do cliente começa vazio.
  for (const p of estado.projetos) if (!p.clienteId) {
    const nome = p.cliente?.trim() || 'Cliente sem nome', telefone = p.telefone ?? '';
    let c = estado.clientes.find(x => x.nome.toLowerCase() === nome.toLowerCase() && x.telefone === telefone);
    if (!c) estado.clientes.push(c = { id: p.id, nome, telefone, endereco: '', obs: '', criadoEm: p.criadoEm });
    p.clienteId = c.id; delete p.cliente; delete p.telefone;
  }

  function gravar(novo, dia) {
    const copia = join(pasta, 'copias', `${dia}.json`);
    if (existsSync(arq) && !existsSync(copia)) {
      copyFileSync(arq, copia);
      for (const v of readdirSync(join(pasta, 'copias')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(0, -14)) unlinkSync(join(pasta, 'copias', v));
    }
    const tmp = arq + '.tmp', fd = openSync(tmp, 'w', 0o600);
    try { writeFileSync(fd, JSON.stringify(novo)); fsyncSync(fd); } finally { closeSync(fd); }
    renameSync(tmp, arq);
    estado = novo;
  }
  return {
    ler: () => estado,
    /** Roda `f` sobre uma cópia; só grava se não houver erro. */
    mudar(dia, f) { const novo = structuredClone(estado), r = f(novo); gravar(novo, dia); return r; },
    pasta,
  };
}
