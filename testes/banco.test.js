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
