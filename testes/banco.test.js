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

test('cliente escrito no projeto vira cadastro, sem repetir', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-')), pr = (id, cliente, telefone, endereco) => ({ id, cliente, telefone, endereco, parcelas: [], criadoEm: '2026-12-20T12:00:00.000Z' });
  writeFileSync(join(pasta, 'dados.json'), JSON.stringify({ projetos: [pr('a', 'Ana Exemplo', '47900000001', 'Rua da Obra, 1'), pr('b', 'ana exemplo ', '47900000001', ''), pr('c', 'Bia Exemplo', '', '')] }));
  abrirBanco(pasta).mudar('2026-12-24', () => {});
  const st = abrirBanco(pasta).ler();
  assert.deepEqual(st.clientes.map(c => [c.nome, c.telefone, c.endereco]), [['Ana Exemplo', '47900000001', ''], ['Bia Exemplo', '', '']]);
  assert.deepEqual(st.projetos.map(p => p.clienteId), ['a', 'a', 'c']); assert.equal(st.projetos[0].endereco, 'Rua da Obra, 1');
  assert.ok(st.projetos.every(p => !('cliente' in p) && !('telefone' in p)));
});
