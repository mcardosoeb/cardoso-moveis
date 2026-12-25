import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from '../servidor/banco.js';

const comNome = oficina => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-'));
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ config: { oficina } }));
  return pasta;
};

test('nome antigo vira o novo uma única vez', () => {
  const pasta = comNome('Móveis Cardoso'), b = abrirBanco(pasta);
  assert.equal(b.ler().config.oficina, 'Marcenaria Cardoso');
  b.mudar('2026-12-24', st => { st.config.oficina = 'Móveis Cardoso'; });
  assert.equal(abrirBanco(pasta).ler().config.oficina, 'Móveis Cardoso');
});

test('nome escolhido em Ajustes não muda', () => {
  assert.equal(abrirBanco(comNome('Outro nome')).ler().config.oficina, 'Outro nome');
});

test('parcela paga na versão antiga vira recebimento, uma única vez', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-'));
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ projetos: [{ id: 'p', valor: 1000, parcelas: [{ id: 'a', nome: 'Entrada', valor: 500, etapa: 1, pagoEm: '2026-12-20' }, { id: 'b', nome: 'Resto', valor: 500, etapa: 7, pagoEm: null }] }] }));
  const b = abrirBanco(pasta); b.mudar('2026-12-24', () => {});
  const p = abrirBanco(pasta).ler().projetos[0];
  assert.deepEqual(p.recebimentos, [{ id: 'a', valor: 500, data: '2026-12-20', forma: 'OUTRO', obs: 'Entrada' }]);
  assert.ok(p.parcelas.every(x => !('pagoEm' in x)));
  assert.deepEqual(p.contratos, []);
  assert.deepEqual(p.pecas, []);
});

test('projeto de nove etapas ganha medidas e aprovação, uma única vez', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-'));
  const proj = (id, feito) => ({ id, valor: 1000, criadoEm: '2026-12-20T12:00:00.000Z', recebimentos: [], parcelas: [1, 6, 7].map(etapa => ({ id: 'x' + etapa, valor: 1, etapa })), etapas: Array.from({ length: 9 }, (_, i) => ({ id: `${id}${i}`, ordem: i + 1, inicio: '2026-12-21', fim: '2026-12-22', iniciadaEm: null, concluidaEm: feito && !i ? '2026-12-23' : null })) });
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ projetos: [proj('a', true), proj('b', false)], registros: [{ id: 'r', projetoId: 'a', ordem: 1 }] }));
  abrirBanco(pasta).mudar('2026-12-25', () => {});
  const st = abrirBanco(pasta).ler(), [a, b] = st.projetos;
  assert.deepEqual(a.etapas.map(e => e.ordem), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); assert.equal(a.etapas[2].id, 'a0');
  assert.deepEqual(a.etapas.slice(0, 4).map(e => e.concluidaEm), ['2026-12-23', '2026-12-23', '2026-12-23', null]);
  assert.ok(b.etapas.every(e => !e.concluidaEm)); assert.deepEqual(a.parcelas.map(x => x.etapa), [3, 8, 9]);
  assert.equal(st.registros[0].ordem, 3); assert.deepEqual(a.propostas, []);
});

test('painel que já existe perde pré-montagem e pedra, uma única vez', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-')), etapas = () => Array.from({ length: 9 }, (_, i) => ({ id: 'e' + i, ordem: i + 1, inicio: '2026-12-21', fim: '2026-12-22', iniciadaEm: null, concluidaEm: null }));
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ projetos: ['Painel da sala', 'Cozinha'].map(nome => ({ id: nome[0], nome, criadoEm: '2026-12-20T12:00:00.000Z', recebimentos: [], parcelas: [], etapas: etapas() })) }));
  const fora = st => st.projetos.map(p => p.etapas.filter(e => e.fora).map(e => e.ordem)), b = abrirBanco(pasta);
  assert.deepEqual(fora(b.ler()), [[8, 10], []]);
  b.mudar('2026-12-25', st => { for (const e of st.projetos[0].etapas) e.fora = false; }); assert.deepEqual(fora(abrirBanco(pasta).ler()), [[], []]);
});

test('cliente escrito no projeto vira cadastro, sem repetir', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-')), pr = (id, cliente, telefone, endereco) => ({ id, cliente, telefone, endereco, parcelas: [], criadoEm: '2026-12-20T12:00:00.000Z' });
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ projetos: [pr('a', 'Ana Exemplo', '47900000001', 'Rua da Obra, 1'), pr('b', 'ana exemplo ', '47900000001', ''), pr('c', 'Bia Exemplo', '', '')] }));
  abrirBanco(pasta).mudar('2026-12-24', () => {});
  const st = abrirBanco(pasta).ler();
  assert.deepEqual(st.clientes.map(c => [c.nome, c.telefone, c.endereco]), [['Ana Exemplo', '47900000001', ''], ['Bia Exemplo', '', '']]);
  assert.deepEqual(st.projetos.map(p => p.clienteId), ['a', 'a', 'c']); assert.equal(st.projetos[0].endereco, 'Rua da Obra, 1');
  assert.ok(st.projetos.every(p => !('cliente' in p) && !('telefone' in p)));
});
