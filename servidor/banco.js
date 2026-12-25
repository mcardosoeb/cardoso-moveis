// Guarda o estado em um arquivo JSON, gravado de forma atômica, com uma cópia por dia.
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, copyFileSync, readdirSync, unlinkSync, openSync, fsyncSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { estadoNovo, CONFIG } from '../lib/nucleo.js';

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
  // Até a 1.6.0 o cliente era só um texto no projeto. Mesmo nome e mesmo telefone viram um cadastro.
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
