import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../server.js';

async function subir(t, relogio) {
  const pasta = mkdtempSync(join(tmpdir(), 'oficina-'));
  const s = await criarServidor({ pasta, admin: { email: 'adm@exemplo.com', senha: 'provisoria1', config: { meta: 5, invasor: 1 } }, relogio });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.closeAllConnections(); s.close(); rmSync(pasta, { recursive: true }); });
  const base = `http://127.0.0.1:${s.address().port}`;
  const pedir = (cookie) => async (rota, corpo, h = {}) => {
    const r = await fetch(base + '/api/' + rota, corpo === undefined ? { headers: { cookie, ...h } } : { method: 'POST', headers: { cookie, origin: base, ...h }, body: Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo) });
    const txt = await r.text(); let j = {}; try { j = JSON.parse(txt); } catch { /* não é JSON */ }
    return { s: r.status, j, txt, h: r.headers };
  };
  const entrar = async (email, senha) => { const r = await pedir('')('entrar', { email, senha }); return { ...r, p: pedir(r.h.get('set-cookie')?.split(';')[0] ?? '') }; };
  const comAdmin = async () => { const a = await entrar('adm@exemplo.com', 'provisoria1'); await a.p('senha', { atual: 'provisoria1', nova: 'definitiva1' }); return a.p; };
  return { base, pasta, pedir, entrar, comAdmin };
}
const projeto = { nome: 'Cozinha', cliente: 'Ana', valor: 100000, medicao: 2, compra: 3, producao: 7, instalacao: 3, inicio: '2027-03-01' };

test('sem login não lê nem grava; senha provisória obriga a troca', async t => {
  const x = await subir(t), fora = x.pedir('');
  assert.equal((await fora('tudo')).s, 401); assert.equal((await fora('projetos', projeto)).s, 401); assert.equal((await fora('usuarios')).s, 401);
  const a = await x.entrar('ADM@exemplo.com', 'provisoria1');
  assert.match(a.h.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await a.p('tudo')).s, 403);
  assert.equal((await a.p('senha', { atual: 'provisoria1', nova: 'definitiva1' })).s, 200);
  const v = await a.p('tudo'); assert.equal(v.s, 200); assert.equal(v.j.config.meta, 5); assert.equal(v.j.config.invasor, undefined); assert.ok(!/"senha":|sessoes/.test(v.txt));
  assert.ok(!readFileSync(join(x.pasta, 'dados.json'), 'utf8').includes('definitiva1'));
});
test('outro site não consegue gravar', async t => {
  const x = await subir(t), p = await x.comAdmin();
  assert.equal((await p('projetos', projeto, { origin: 'https://malvado.example' })).s, 403);
  assert.equal((await p('projetos', projeto, { 'sec-fetch-site': 'cross-site' })).s, 403);
});
test('cinco senhas erradas bloqueiam por 15 minutos', async t => {
  let agora = Date.parse('2027-03-01T12:00:00Z'); const x = await subir(t, () => new Date(agora));
  for (let i = 0; i < 5; i++) assert.equal((await x.entrar('adm@exemplo.com', 'errada')).s, 401);
  assert.equal((await x.entrar('adm@exemplo.com', 'provisoria1')).s, 429);
  agora += 16 * 60e3; assert.equal((await x.entrar('adm@exemplo.com', 'provisoria1')).s, 200);
});
test('cadastro espera aprovação; permissões e redefinição funcionam', async t => {
  const x = await subir(t), adm = await x.comAdmin(), novo = { nome: 'Zé', email: 'ze@exemplo.com', senha: 'marcenaria' };
  assert.equal((await x.pedir('')('cadastro', novo)).s, 200);
  assert.equal((await x.pedir('')('cadastro', { ...novo, senha: 'outrasenha' })).s, 200);
  assert.equal((await x.entrar(novo.email, novo.senha)).s, 403);
  const us = (await adm('usuarios')).j; assert.equal(us.length, 2); assert.ok(!JSON.stringify(us).includes('"senha"'));
  const ze = us.find(u => u.email === novo.email);
  await adm('usuarios/' + ze.id, { acao: 'aprovar' });
  const z = await x.entrar(novo.email, novo.senha); assert.equal(z.s, 200);
  await adm('projetos', projeto);
  assert.equal((await z.p('tudo')).j.mes, null); assert.equal((await z.p('projetos', projeto)).s, 403); assert.equal((await z.p('usuarios')).s, 404);
  assert.equal((await z.p('usuarios/' + ze.id, { acao: 'papel', papel: 'ADMIN' })).s, 403); assert.equal((await z.p('planilha?mes=2027-03')).s, 404);
  await adm('usuarios/' + ze.id, { acao: 'permissoes', dinheiro: true });
  assert.ok((await z.p('tudo')).j.mes);
  const r = await adm('usuarios/' + ze.id, { acao: 'redefinir' });
  assert.equal((await z.p('tudo')).s, 401); assert.equal((await x.entrar(novo.email, r.j.senha)).s, 200);
  const eu = us.find(u => u.papel === 'ADMIN'); assert.equal((await adm('usuarios/' + eu.id, { acao: 'bloquear' })).s, 400);
});
test('fotos: só imagem de verdade, privadas, e o cliente só vê a liberada', async t => {
  const x = await subir(t), p = await x.comAdmin();
  assert.equal((await p('arquivos', Buffer.from('<script>alert(1)</script>'))).s, 400);
  const foto = (await p('arquivos', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]))).j.id;
  assert.equal((await x.pedir('')('arquivos/' + foto)).s, 401); assert.equal((await p('arquivos/' + foto)).s, 200);
  assert.equal((await p('arquivos/' + foto, undefined, { range: 'bytes=0-3' })).h.get('content-range'), 'bytes 0-3/44');
  const { id } = (await p('projetos', projeto)).j; await p(`projetos/${id}/registros`, { texto: 'x', foto }); await p(`projetos/${id}/link`, { ativo: true });
  const v = (await p('tudo')).j.projetos[0], fora = x.pedir('');
  assert.equal((await fora('publico/' + v.token)).s, 200); assert.equal((await fora(`publico/${v.token}/${foto}`)).s, 404);
  await p(`registros/${v.registros[0].id}/cliente`, { cliente: true });
  assert.equal((await fora(`publico/${v.token}/${foto}`)).s, 200);
  assert.equal((await fora('publico/' + 'x'.repeat(32))).s, 404);
});
test('erro no meio não grava; dados sobrevivem a reinício; planilha é segura', async t => {
  const x = await subir(t), p = await x.comAdmin();
  await p('projetos', projeto); assert.equal((await p('projetos', { ...projeto, producao: 0 })).s, 400);
  const pr = (await p('tudo')).j.projetos; assert.equal(pr.length, 1);
  const hoje = (await p('tudo')).j.hoje;
  await p('gastos', { projetoId: pr[0].id, descricao: '=1+1', categoria: 'MATERIAL', valor: 123456, data: hoje });
  const c = await p('planilha?mes=' + hoje.slice(0, 7)); assert.match(c.txt, /"'=1\+1";"Cozinha";-1234,56/);
  const s2 = await criarServidor({ pasta: x.pasta }); assert.ok(s2); assert.ok(existsSync(join(x.pasta, 'copias')));
  for (const r of ['/../server.js', '/..%2fserver.js', '/package.json']) assert.equal((await fetch(x.base + r)).status, 404);
});
