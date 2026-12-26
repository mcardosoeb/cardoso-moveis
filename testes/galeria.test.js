import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../server.js';
import { estadoNovo, executar, galeria, fotosSemDescricao, descreverFoto, paginaCliente } from '../lib/nucleo.js';
import { procurar, parecidas } from '../public/busca.js';

let k = 0;
const foto = (l = 'f') => l + String(++k).padStart(32, '0') + '.jpg', id = () => 'id' + ++k, token = () => 'token' + String(++k).padStart(40, '0');
const admin = { nome: 'Adm', papel: 'ADMIN' }, marc = { nome: 'Marc', papel: 'MARCENEIRO', permissoes: {} };
const faz = (st, rota, b = {}, u = admin) => executar(st, '/api/' + rota, b, { u, hoje: '2027-03-01', agora: '2027-03-01T12:00:00.000Z', id, token });
const cozinha = { nome: 'Cozinha', valor: 1000, medicao: 2, compra: 3, producao: 7, instalacao: 3, inicio: '2027-03-01' };

test('galeria reúne todas as imagens; notas e contratos só para quem vê o dinheiro', () => {
  const st = estadoNovo(), clienteId = faz(st, 'clientes', { nome: 'Ana', telefone: '4733330000', endereco: 'Rua A' }).id, p = faz(st, 'projetos', { ...cozinha, clienteId }).id, [a, n, g] = [foto(), foto(), foto()], d = foto('d');
  faz(st, `projetos/${p}/registros`, { foto: a }, marc);
  faz(st, 'gastos', { projetoId: p, descricao: 'MDF', categoria: 'MATERIAL', valor: 10, data: '2027-03-01', foto: n });
  for (const e of st.projetos[0].etapas.slice(0, 2)) faz(st, `projetos/${p}/etapas/${e.id}/concluir`, cozinha);
  faz(st, `projetos/${p}/contratos`, { nome: 'Contrato', arquivos: [d, d.replace('jpg', 'pdf')] });
  faz(st, 'galeria', { arquivos: [g], trabalho: 'Roupeiro antigo' }, marc);
  assert.deepEqual(new Set(galeria(st, admin).map(x => x.arquivo)), new Set([a, n, g, d]));
  assert.deepEqual(new Set(galeria(st, marc).map(x => x.arquivo)), new Set([a, g]));
  assert.throws(() => faz(st, 'imagens', { arquivo: n, marcas: 'x' }, marc), e => e.status === 404);
  assert.deepEqual(new Set(fotosSemDescricao(st)), new Set([a, g]));

  descreverFoto(st, { arquivo: a, descricao: 'Painel secreto', marcas: ['Ripado', 'ripado '] }, '2027-03-01T12:00:00.000Z');
  assert.deepEqual(galeria(st, marc).find(x => x.arquivo === a).marcas, ['ripado']);
  for (const arquivo of [a, n, d, 'x', '__proto__']) assert.throws(() => descreverFoto(st, { arquivo, descricao: 'outra' }, ''), e => e.status === 409);
  faz(st, `registros/${st.registros[0].id}/cliente`, { cliente: true }); faz(st, `projetos/${p}/link`, { ativo: true });
  const v = paginaCliente(st, st.projetos[0].token); assert.equal(v.fotos.length, 1); assert.ok(!/secreto|ripado|antigo/.test(JSON.stringify(v)));

  faz(st, 'imagens', { arquivo: a, descricao: '', marcas: '' }, marc); assert.ok(fotosSemDescricao(st).includes(a));
  assert.throws(() => faz(st, `galeria/${st.galeria[0].id}/apagar`, {}, marc), e => e.status === 403);
  faz(st, 'imagens', { arquivo: g, descricao: 'x', marcas: 'a, b' }); faz(st, `galeria/${st.galeria[0].id}/apagar`); assert.ok(!(g in st.imagens));
});

const item = (arquivo, marcas, resto = '') => ({ arquivo, marcas, campos: [[marcas.join(' '), 4], [resto, 1]] });
test('pesquisa ignora acento, plural e ordem, e conhece sinônimos', () => {
  const l = [item('1', ['armário aéreo', 'cozinha']), item('2', ['guarda-roupa', 'quarto', 'espelho']), item('3', ['painel de tv', 'ripado'], 'Cozinha da Ana'), item('4', ['balcões', 'puxadores'])];
  const acha = q => procurar(l, q).map(x => x.arquivo);
  assert.deepEqual(acha('ARMARIOS AEREOS'), ['1']); assert.deepEqual(acha('cozinhas'), ['1', '3']); assert.deepEqual(acha('roupeiro'), ['2']); assert.deepEqual(acha('guarda roupas'), ['2']);
  assert.deepEqual(acha('painel da cozinha'), ['3']); assert.deepEqual(acha('dormitórios com espelho'), ['2']); assert.deepEqual(acha('balcão puxador'), ['4']); assert.deepEqual(acha('televisão'), ['3']); assert.deepEqual(acha('ripa'), ['3']);
  assert.deepEqual(acha('piscina'), []); assert.equal(acha('  de ').length, 4);
  assert.deepEqual(parecidas(item('9', ['cozinha', 'ripado']), l).map(x => x.arquivo).sort(), ['1', '3']);
});

test('chave das fotos: fechada sem chave, só alcança foto sem descrição', async t => {
  const pasta = mkdtempSync(join(tmpdir(), 'galeria-')), chave = 'c'.repeat(40), subir = async chaveFotos => {
    const s = await criarServidor({ pasta, admin: { email: 'adm@exemplo.com', senha: 'provisoria1' }, chaveFotos }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
    return `http://127.0.0.1:${s.address().port}/api/`;
  };
  t.after(() => rmSync(pasta, { recursive: true }));
  const url = await subir(chave), json = async (rota, corpo, h) => { const r = await fetch(url + rota, corpo === undefined ? { headers: h } : { method: 'POST', headers: { origin: new URL(url).origin, ...h }, body: Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo) }); return { s: r.status, h: r.headers, j: await r.json().catch(() => ({})) }; };
  const cookie = (await json('entrar', { email: 'adm@exemplo.com', senha: 'provisoria1' })).h.get('set-cookie').split(';')[0];
  await json('senha', { atual: 'provisoria1', nova: 'definitiva1' }, { cookie });
  const arquivo = (await json('arquivos', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]), { cookie })).j.id;
  assert.equal((await json('galeria', { arquivos: [arquivo] }, { cookie })).s, 200);
  const com = { authorization: 'Bearer ' + chave };
  assert.deepEqual((await json('descrever', undefined, com)).j.faltam, [arquivo]);
  assert.equal((await json('descrever', undefined, { authorization: 'Bearer errada' })).s, 404); assert.equal((await json('descrever', undefined, { cookie })).s, 404);
  assert.equal((await json('tudo', undefined, com)).s, 401); assert.equal((await json('galeria')).s, 401);
  assert.equal((await fetch(url + 'descrever/' + arquivo, { headers: com })).headers.get('content-type'), 'image/jpeg');
  assert.equal((await json('descrever', { arquivo, descricao: 'Cozinha clara', marcas: ['cozinha'] }, com)).j.faltam, 0);
  assert.equal((await json('descrever', { arquivo, descricao: 'Outra' }, com)).s, 409); assert.equal((await json('descrever/' + arquivo, undefined, com)).s, 404);
  assert.equal((await json('galeria', undefined, { cookie })).j[0].descricao, 'Cozinha clara');
  const outra = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50, 1)]), nova = 'descrever/nova?trabalho=Cozinha%20antiga';
  assert.equal((await json(nova, outra)).s, 404); assert.equal((await json(nova, Buffer.from('<script>alert(1)</script>'), com)).s, 400); assert.equal((await json('descrever/nova', outra, com)).s, 400);
  const guardada = (await json(nova, outra, com)).j.arquivo; assert.deepEqual((await json('descrever', undefined, com)).j.faltam, [guardada]);
  assert.equal((await json(nova, outra, com)).s, 409); assert.equal((await json('galeria', undefined, { cookie })).j.find(x => x.arquivo === guardada).trabalho, 'Cozinha antiga');
  for (const fraca of ['', 'curta']) assert.equal((await fetch(await subir(fraca) + 'descrever', { headers: { authorization: 'Bearer ' + fraca } })).status, 404);
});
