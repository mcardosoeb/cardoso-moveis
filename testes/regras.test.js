import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../lib/regras.js';
import { estadoNovo, executar, visao, mes, paginaCliente, dinheiroDo, simular, Falha } from '../lib/nucleo.js';
import { estadoDemo } from '../lib/demo.js';

let k = 0;
const id = () => 'id' + ++k, token = () => 'token' + String(++k).padStart(40, '0');
const admin = { nome: 'Adm', papel: 'ADMIN' }, marc = { nome: 'Marc', papel: 'MARCENEIRO', permissoes: {} };
const faz = (st, rota, b = {}, hoje = '2027-03-01', u = admin) => executar(st, '/api/' + rota, b, { u, hoje, agora: hoje + 'T12:00:00.000Z', id, token });
const cozinha = { nome: 'Cozinha', valor: 3400000, medicao: 2, compra: 3, producao: 7, instalacao: 3, inicio: '2027-03-01' };
const ana = { nome: 'Ana Souza', telefone: '47999990000', endereco: 'Rua da Ana, 1' };
const novo = (st, b = {}, h) => { const clienteId = st.clientes[0]?.id ?? faz(st, 'clientes', ana, h).id, r = faz(st, 'projetos', { ...cozinha, clienteId, ...b }, h); return st.projetos.find(p => p.id === r.id); };
/** Projeto já aprovado pelo cliente, pronto para o contrato. */
const criar = (st, b, h) => { const p = novo(st, b, h); if (p.valor) { et(st, p, 1, 'concluir', {}, h); aprovar(st, p, b, h); } return p; };
const aprovar = (st, p, b, h) => et(st, p, 2, 'concluir', { ...cozinha, ...b }, h);
const et = (st, p, o, acao, b, h, u) => faz(st, `projetos/${p.id}/etapas/${p.etapas[o - 1].id}/${acao}`, b, h, u);
const entrada = { valor: 1700000, data: '2027-03-01', forma: 'PIX' };
const status = s => e => e instanceof Falha && e.status === s;

test('cozinha de referência cabe em 15 dias úteis', () => {
  const c = R.calendario(), x = R.planejar(cozinha, '2027-03-01', c);
  assert.equal(c.dias('2027-03-01', x[8].fim).length, 15);
  assert.deepEqual(x.slice(5, 9).map(e => c.dias(e.inicio, e.fim).length), [2, 2, 3, 3]);
  assert.equal(x[8].fim, '2027-03-19');
});
test('feriados nacionais e folgas não contam', () => {
  assert.ok(R.feriado('2027-03-26')); // Sexta-feira Santa
  assert.ok(R.feriado('2026-12-25'));
  assert.equal(R.calendario().proximo('2026-12-25'), '2026-12-28');
  assert.equal(R.calendario(new Set(['2027-03-02'])).soma('2027-03-01', 1), '2027-03-03');
  assert.equal(R.calendario(new Set(), 5).proximo('2027-03-05'), '2027-03-08');
});
test('produção curta não gera etapa vazia', () => {
  for (let p = 1; p < 15; p++) for (const e of R.planejar({ ...cozinha, producao: p }, '2027-03-01', R.calendario())) assert.ok(e.fim >= e.inicio, `${p}`);
});
test('segundo projeto espera a produção e a instalação do primeiro', () => {
  const st = estadoNovo(), a = criar(st), b = criar(st, { nome: 'Rack' });
  assert.ok(b.etapas[5].inicio > a.etapas[8].fim);
  assert.equal(visao(st, admin, '2027-03-01').conflitos.length, 0);
  const s = simular(st, cozinha, '2027-03-01');
  assert.ok(s.corte > b.etapas[8].fim);
});
test('diária fora empurra a próxima data livre', () => {
  const st = estadoNovo(), antes = simular(st, cozinha, '2027-03-01').entrega;
  faz(st, 'agenda', { tipo: 'DIARIA', titulo: 'Diária', data: '2027-03-10' });
  assert.ok(simular(st, cozinha, '2027-03-01').entrega > antes);
});
test('não conclui o contrato sem orçamento e avisa entrada não paga', () => {
  const st = estadoNovo(), s = novo(st, { valor: 0 });
  assert.throws(() => et(st, s, 1, 'concluir', { confirmar: true }), status(409));
  const p = criar(st);
  assert.throws(() => et(st, p, 3, 'concluir'), e => e.extra.confirmar === 'Concluir mesmo assim');
  faz(st, `projetos/${p.id}/recebimentos`, entrada);
  et(st, p, 3, 'concluir'); assert.equal(p.etapas[2].concluidaEm, '2027-03-01');
});
test('trava de produção alerta antes do segundo corte', () => {
  const st = estadoNovo(), a = criar(st), b = criar(st, { nome: 'Rack' });
  for (const p of [a, b]) for (const o of [3, 4, 5]) et(st, p, o, 'concluir', { confirmar: true });
  et(st, a, 6, 'comecar');
  assert.throws(() => et(st, b, 6, 'comecar'), e => e.status === 409 && !!e.extra.confirmar);
  for (const o of [6, 7, 8]) et(st, a, o, 'concluir', { confirmar: true });
  et(st, b, 6, 'comecar');
});
test('etapas seguem a ordem; atraso empurra as próximas e acusa o prazo', () => {
  const st = estadoNovo(), p = criar(st);
  assert.throws(() => et(st, p, 5, 'concluir', { confirmar: true }), status(409));
  et(st, p, 3, 'concluir', { confirmar: true }); et(st, p, 4, 'concluir', { confirmar: true }, '2027-03-10');
  assert.equal(p.etapas[4].inicio, '2027-03-11');
  for (let i = 5; i < 9; i++) assert.ok(p.etapas[i].inicio > p.etapas[i - 1].fim);
  assert.ok(visao(st, admin, '2027-03-10').projetos[0].passouPrazo);
});
test('concluir tudo no prazo mantém as datas e fecha o projeto', () => {
  const st = estadoNovo(), p = criar(st), datas = p.etapas.map(e => e.fim);
  for (let o = 3; o <= 11; o++) et(st, p, o, 'concluir', { confirmar: true }, datas[o - 1]);
  assert.deepEqual(p.etapas.map(e => e.fim), datas); assert.equal(p.status, 'CONCLUIDO');
});
test('parcelas 50/30/20 somam o total e a sobra por dia sai certa', () => {
  assert.deepEqual(R.parcelasDe(3400000).map(x => x.valor), [1700000, 1020000, 680000]);
  assert.equal(R.parcelasDe(100001).reduce((s, x) => s + x.valor, 0), 100001);
  const st = estadoNovo(), p = novo(st);
  faz(st, 'gastos', { projetoId: p.id, descricao: 'MDF', categoria: 'MATERIAL', valor: 1200000, data: '2027-03-01' });
  faz(st, 'gastos', { projetoId: p.id, descricao: 'Gasolina', categoria: 'TRANSPORTE', valor: 100000, data: '2027-03-01' });
  for (let i = 0; i < 12; i++) st.dias.push({ projetoId: p.id, data: 'd' + i });
  const d = dinheiroDo(st, p); assert.equal(d.sobra, 2100000); assert.equal(d.porDia, 175000);
});
test('mudar o valor respeita o que já foi pago', () => {
  const st = estadoNovo(), p = criar(st);
  faz(st, `projetos/${p.id}/recebimentos`, entrada);
  faz(st, `projetos/${p.id}/valor`, { valor: 4000000, confirmar: true });
  assert.equal(p.parcelas[0].valor, 1700000); assert.equal(p.parcelas.reduce((s, x) => s + x.valor, 0), 4000000);
  assert.throws(() => faz(st, `projetos/${p.id}/valor`, { valor: 1000 }), status(400));
});
test('mês: caixa, retirada e teto do MEI', () => {
  const st = estadoNovo(); st.config.anteriorValor = 3400000;
  const p = criar(st);
  faz(st, `projetos/${p.id}/recebimentos`, entrada);
  faz(st, 'gastos', { descricao: 'Casa', categoria: 'RETIRADA', valor: 1000000, data: '2027-03-01' });
  const m = mes(st, '2027-03', '2027-03-31');
  assert.equal(m.recebido, 1700000); assert.equal(m.retirada, 1000000); assert.equal(m.gastos, 0); assert.equal(m.caixa, 700000);
  assert.equal(m.mei.teto, 11000000); assert.equal(m.mei.total, 1700000);
  assert.equal(mes(st, '2026-12', '2026-12-31').mei.total, 3400000);
});
test('sem permissão não vê nem mexe no dinheiro', () => {
  const st = estadoNovo(), p = criar(st), v = visao(st, marc, '2027-03-01');
  assert.equal(v.mes, null); assert.ok(!/3400000|"parcelas"|"recebimentos"|"meta"/.test(JSON.stringify(v)));
  assert.throws(() => faz(st, `projetos/${p.id}/recebimentos`, entrada, '2027-03-01', marc), status(403));
  assert.throws(() => faz(st, 'gastos', { descricao: 'x', categoria: 'OUTRO', valor: 1, data: '2027-03-01' }, '2027-03-01', marc), status(403));
  assert.throws(() => faz(st, 'config', {}, '2027-03-01', marc), status(403));
  assert.throws(() => faz(st, 'projetos', cozinha, '2027-03-01', marc), status(403));
  faz(st, `projetos/${p.id}/registros`, { texto: 'cortei' }, '2027-03-01', marc);
});
test('página do cliente só abre ligada e não mostra custos nem notas', () => {
  const st = estadoNovo(), p = criar(st, { endereco: 'Rua X' });
  assert.throws(() => paginaCliente(st, p.token), status(404));
  faz(st, `projetos/${p.id}/registros`, { texto: 'nota interna', foto: 'f' + 'a'.repeat(32) + '.jpg' });
  faz(st, `projetos/${p.id}/link`, { ativo: true });
  let j = JSON.stringify(paginaCliente(st, p.token));
  assert.ok(!/3400000|1700000|nota interna|99990000|Rua X|Rua da Ana|Souza/.test(j)); assert.equal(JSON.parse(j).fotos.length, 0);
  faz(st, `registros/${st.registros[0].id}/cliente`, { cliente: true });
  assert.equal(paginaCliente(st, p.token).fotos.length, 1);
  const velho = p.token; faz(st, `projetos/${p.id}/link`, { ativo: true, novo: true });
  assert.throws(() => paginaCliente(st, velho), status(404));
});
test('agenda sabe os dias sem produção', () => {
  const v = visao(estadoNovo(), admin, '2026-12-23');
  for (const d of ['2026-12-25', '2026-12-26', '2027-01-01']) assert.ok(v.semProducao.includes(d));
  assert.ok(!v.semProducao.includes('2026-12-28'));
});
test('demonstração monta em qualquer dia do ano', () => {
  for (let i = 0; i < 366; i += 5) { const h = R.somaDias('2026-12-20', i); const st = estadoDemo(h, id, token); assert.equal(st.projetos.length, 4); assert.ok(visao(st, admin, h).tarefas.length); }
});

test('recebimento parcial cobre as parcelas na ordem e pode ser apagado', () => {
  const st = estadoNovo(), p = criar(st), ver = () => visao(st, admin, '2027-03-05').projetos[0];
  const receber = (valor, dia, b) => faz(st, `projetos/${p.id}/recebimentos`, { valor, data: dia, forma: 'PIX', ...b }, '2027-03-05');
  receber(1000000, '2027-03-01', { obs: 'Sinal' });
  assert.equal(ver().parcelas[0].pagoEm, null); assert.equal(ver().parcelas[0].recebido, 1000000); assert.equal(ver().dinheiro.aReceber, 2400000);
  assert.throws(() => et(st, p, 3, 'concluir'), /por inteiro/);
  receber(900000, '2027-03-03');
  assert.deepEqual(ver().parcelas.map(x => [x.pagoEm, x.recebido]), [['2027-03-03', 1700000], [null, 200000], [null, 0]]);
  assert.throws(() => receber(1600000, '2027-03-04'), e => e.extra.confirmar === 'Lançar mesmo assim');
  assert.throws(() => receber(1, '2027-03-06'), status(400)); assert.throws(() => receber(0, '2027-03-04'), status(400));
  assert.throws(() => faz(st, `projetos/${p.id}/valor`, { valor: 1800000 }), status(400));
  faz(st, `projetos/${p.id}/valor`, { valor: 4000000, confirmar: true });
  assert.equal(ver().parcelas[0].valor, 1700000); assert.equal(ver().dinheiro.aReceber, 2100000);
  assert.equal(mes(st, '2027-03', '2027-03-31').recebido, 1900000);
  faz(st, `projetos/${p.id}/recebimentos/${p.recebimentos[1].id}/apagar`, {});
  assert.equal(ver().dinheiro.recebido, 1000000);
  assert.throws(() => faz(st, `projetos/${p.id}/recebimentos/${p.recebimentos[0].id}/apagar`, {}, '2027-03-05', marc), status(403));
});
test('projeto sem valor aceita sinal', () => {
  const st = estadoNovo(), p = criar(st, { valor: 0 });
  faz(st, `projetos/${p.id}/recebimentos`, { ...entrada, valor: 50000 });
  const v = visao(st, admin, '2027-03-01').projetos[0]; assert.equal(v.dinheiro.recebido, 50000); assert.equal(v.dinheiro.aReceber, 0); assert.ok(v.parcelas.every(x => !x.pagoEm));
});
test('observação ao concluir fica na etapa certa e não vai para o cliente', () => {
  const st = estadoNovo(), p = criar(st);
  faz(st, `projetos/${p.id}/link`, { ativo: true });
  assert.throws(() => et(st, p, 3, 'concluir', { texto: 'recado interno' }), status(409)); assert.equal(st.registros.length, 0);
  et(st, p, 3, 'concluir', { texto: 'recado interno', foto: 'f' + 'b'.repeat(32) + '.jpg', cliente: true, confirmar: true }, '2027-03-01', marc);
  assert.equal(st.registros[0].ordem, 3); assert.equal(st.registros[0].final, true); assert.equal(st.registros[0].cliente, false);
  assert.ok(!/recado interno/.test(JSON.stringify(paginaCliente(st, p.token))));
  et(st, p, 4, 'concluir'); assert.equal(st.registros.length, 1);
});
test('medidas: qualquer um anota, muda e apaga; o cliente nunca vê', () => {
  const st = estadoNovo(), p = criar(st), h = '2027-03-01';
  const { nome, qtd } = { nome: 'Porta secreta', qtd: 2 };
  faz(st, `projetos/${p.id}/pecas`, { movel: 'Aéreo', nome, qtd, largura: 397, altura: 717, profundidade: 18 }, h, marc);
  const x = p.pecas[0]; assert.equal(x.largura, 397); assert.equal(x.obs, '');
  for (const b of [{ nome: '' }, { nome, qtd: 0 }, { nome, largura: 1.5 }, { nome, altura: -1 }]) assert.throws(() => faz(st, `projetos/${p.id}/pecas`, b), status(400));
  faz(st, `projetos/${p.id}/pecas/${x.id}`, { nome, qtd: 3 }, h, marc); assert.equal(p.pecas[0].qtd, 3); assert.equal(p.pecas[0].id, x.id);
  faz(st, `projetos/${p.id}/link`, { ativo: true }); assert.ok(!/secreta|Aéreo/.test(JSON.stringify(paginaCliente(st, p.token))));
  faz(st, `projetos/${p.id}/pecas/${x.id}/apagar`, {}, h, marc); assert.equal(p.pecas.length, 0);
  assert.throws(() => faz(st, `projetos/${p.id}/pecas/${x.id}/apagar`), status(404));
});
test('lista de materiais só para quem vê o dinheiro', () => {
  const st = estadoNovo(), h = '2027-03-01';
  faz(st, 'gastos', { descricao: 'Chapa', categoria: 'MATERIAL', valor: 100, data: h }); faz(st, 'gastos', { descricao: 'Frete', categoria: 'TRANSPORTE', valor: 100, data: h });
  assert.deepEqual(visao(st, admin, h).materiais.map(g => g.descricao), ['Chapa']); assert.equal(visao(st, marc, h).materiais, null);
});
test('ocupação mostra os dias de cada projeto e bate com o cálculo da entrega', () => {
  const st = estadoNovo(), h = '2027-03-01', p = criar(st), v = visao(st, marc, h);
  const dias = o => v.ocupacao.find(x => x.projetoId === p.id && x.ordem === o)?.dias;
  assert.deepEqual(dias(4), ['2027-03-01', '2027-03-02']); assert.deepEqual(dias(9), ['2027-03-17', '2027-03-18', '2027-03-19']); assert.equal(dias(11), undefined);
  const s = simular(st, { ...cozinha, inicio: h }, h); assert.equal(s.corte, '2027-03-22');
  assert.ok(!v.ocupacao.some(x => x.ordem >= 6 && x.ordem <= 9 && x.dias.includes(s.corte)));
  assert.deepEqual(visao(st, marc, '2027-03-06').ocupacao.find(x => x.ordem === 4).dias, ['2027-03-08']); // atrasada: passa para o próximo dia útil
  faz(st, `projetos/${p.id}/status`, { status: 'CANCELADO' }); assert.deepEqual(visao(st, admin, h).ocupacao, []);
});

const rota = (st, p, r, b, h, u) => faz(st, `projetos/${p.id}/orcamento/${r}`, b, h, u);
test('contrato só entra depois da aprovação do cliente', () => {
  const st = estadoNovo(), p = novo(st), doc = { nome: 'Contrato', arquivos: ['d' + 'a'.repeat(32) + '.pdf'] }, ver = h => visao(st, admin, h).projetos[0];
  assert.throws(() => rota(st, p, 'enviar'), /Conclua antes: Medidas/);
  et(st, p, 1, 'concluir'); assert.throws(() => et(st, p, 3, 'concluir', { confirmar: true }), /Conclua antes: Aprovação/);
  assert.throws(() => faz(st, `projetos/${p.id}/contratos`, doc), status(409)); assert.throws(() => et(st, p, 2, 'comecar'), status(409));
  assert.throws(() => rota(st, p, 'enviar', {}, '2027-03-01', marc), status(403)); assert.throws(() => et(st, p, 2, 'concluir', {}, '2027-03-01', marc), status(403));
  rota(st, p, 'enviar'); assert.ok(ver('2027-03-09').enviadoEm); assert.equal(ver('2027-03-09').atrasada, false);
  assert.equal(p.etapas[2].inicio, null); assert.throws(() => et(st, p, 2, 'concluir'), /Data de início/); assert.throws(() => aprovar(st, p, { producao: 0 }), /produção/);
  aprovar(st, p, { inicio: '2027-03-10' }, '2027-03-10');
  assert.equal(p.propostas[0].resposta, 'APROVADA'); assert.equal(ver('2027-03-10').enviadoEm, null);
  assert.equal(p.etapas[2].inicio, '2027-03-10'); assert.equal(p.prometido, p.etapas[8].fim); assert.equal(ver('2027-03-10').passouPrazo, false);
  faz(st, `projetos/${p.id}/contratos`, doc); assert.equal(p.contratos.length, 1);
});
test('orçamento sem aprovação não ocupa a oficina; ao aprovar, pega os dias livres', () => {
  const st = estadoNovo(), a = novo(st), livre = simular(st, cozinha, '2027-03-01').corte, b = criar(st, { nome: 'Rack' });
  assert.equal(b.etapas[5].inicio, livre);
  et(st, a, 1, 'concluir'); aprovar(st, a);
  assert.ok(a.etapas[5].inicio > b.etapas[8].fim); assert.equal(visao(st, admin, '2027-03-01').conflitos.length, 0);
});
test('pedido de mudança e valor novo pedem outra aprovação', () => {
  const st = estadoNovo(), p = novo(st), valor = (v, b) => faz(st, `projetos/${p.id}/valor`, { valor: v, ...b });
  et(st, p, 1, 'concluir'); rota(st, p, 'enviar'); assert.throws(() => rota(st, p, 'mudanca', {}), status(400));
  rota(st, p, 'mudanca', { texto: 'Trocar a cor' });
  assert.equal(p.etapas[0].concluidaEm, null); assert.equal(p.propostas[0].resposta, 'MUDANCA'); assert.equal(st.registros[0].proxima, 'Trocar a cor');
  valor(3000000); et(st, p, 1, 'concluir'); rota(st, p, 'enviar');
  valor(3100000); assert.equal(visao(st, admin, '2027-03-01').projetos[0].enviadoEm, null);
  aprovar(st, p); assert.equal(p.propostas.at(-1).valor, 3100000);
  assert.throws(() => valor(2900000), e => e.extra.confirmar === 'Mudar o valor'); valor(2900000, { confirmar: true });
  assert.equal(p.etapas[1].concluidaEm, null); aprovar(st, p); et(st, p, 3, 'concluir', { confirmar: true });
  valor(3000000); assert.ok(p.etapas[1].concluidaEm);
});
test('valor enviado e pedido de mudança não aparecem para o cliente nem para quem não vê o dinheiro', () => {
  const st = estadoNovo(), p = novo(st);
  et(st, p, 1, 'concluir'); rota(st, p, 'enviar'); faz(st, `projetos/${p.id}/link`, { ativo: true });
  assert.ok(!/3400000|propostas/.test(JSON.stringify(visao(st, marc, '2027-03-01'))));
  const c = paginaCliente(st, p.token); assert.equal(c.previsao, null); assert.ok(!/3400000/.test(JSON.stringify(c)));
  rota(st, p, 'mudanca', { texto: 'pedido interno' }); assert.ok(!/pedido interno/.test(JSON.stringify(paginaCliente(st, p.token))));
});
test('orçamento é criado sem data e pode ser editado sem prazo', () => {
  const st = estadoNovo(), clienteId = faz(st, 'clientes', ana).id, r = faz(st, 'projetos', { nome: 'Rack', clienteId }), p = st.projetos[0], h = '2027-04-01', v = visao(st, admin, h);
  assert.equal(p.id, r.id); assert.equal(p.prometido, null); assert.equal(v.projetos[0].previsao, null); assert.equal(v.projetos[0].atrasada, false); assert.deepEqual(v.ocupacao, []);
  faz(st, `projetos/${p.id}`, { nome: 'Rack', clienteId, pedraEm: '2027-05-03' }); assert.equal(p.etapas[9].inicio, null);
  for (const x of ['refazer', `etapas/${p.etapas[0].id}/datas`]) assert.throws(() => faz(st, `projetos/${p.id}/${x}`, { inicio: h, fim: h }), status(409));
  faz(st, `projetos/${p.id}/status`, { status: 'CANCELADO' }); visao(st, admin, h);
});

test('cada projeto tem as suas etapas: painel sem pré-montagem nem pedra', () => {
  const st = estadoNovo(), p = novo(st, { fora: [8, 10] }), ver = () => visao(st, admin, '2027-03-01').projetos[0];
  assert.deepEqual(ver().etapas.map(e => e.ordem), [1, 2, 3, 4, 5, 6, 7, 9, 11]); assert.equal(ver().parcelas[1].etapa, 7);
  et(st, p, 1, 'concluir'); aprovar(st, p); faz(st, `projetos/${p.id}/link`, { ativo: true });
  assert.equal(p.etapas[7].inicio, null); assert.equal(p.etapas[8].fim, '2027-03-19'); assert.equal(paginaCliente(st, p.token).etapas.length, 9);
  assert.equal(R.somaDias(p.etapas[6].fim, 1), p.etapas[8].inicio); // corte e fita ocupam a produção inteira
  for (const o of [3, 4, 5, 6]) et(st, p, o, 'concluir', { confirmar: true });
  assert.ok(R.produzindo(p)); faz(st, `projetos/${p.id}/recebimentos`, entrada);
  assert.throws(() => et(st, p, 7, 'concluir'), /Móveis prontos/); et(st, p, 7, 'concluir', { confirmar: true }); assert.ok(!R.produzindo(p));
  assert.throws(() => et(st, p, 8, 'concluir'), /não tem esta etapa/);
  for (const o of [9, 11]) et(st, p, o, 'concluir', { confirmar: true }); assert.equal(p.status, 'CONCLUIDO');
});
test('tirar e incluir etapas depois de criar', () => {
  const st = estadoNovo(), p = criar(st), mudar = (fora, u) => faz(st, `projetos/${p.id}/etapas`, { fora }, '2027-03-01', u);
  assert.throws(() => mudar([9]), status(400)); assert.throws(() => mudar([8], marc), status(403));
  const antes = p.etapas[8].inicio; mudar([4, 8, 10]); assert.equal(p.etapas[8].inicio, antes);
  et(st, p, 3, 'concluir', { confirmar: true }); et(st, p, 5, 'concluir');
  assert.throws(() => mudar([5, 8, 10]), /já foi concluída/); assert.throws(() => mudar([8, 10]), /vem antes/);
  mudar([4]); const v = visao(st, admin, '2027-03-01').projetos[0].etapas;
  assert.ok(v.every(e => e.inicio && e.fim)); for (let i = 2; i < v.length - 1; i++) assert.ok(v[i].inicio > v[i - 1].fim || i < 4, `${v[i].ordem}`);
  assert.equal(p.prometido, '2027-03-19');
});
test('todas as combinações de etapas dão datas válidas e um projeto que termina', () => {
  for (let m = 0; m < 128; m++) {
    const fora = R.OPCIONAIS.filter((_, i) => m >> i & 1), st = estadoNovo(), p = criar(st, { fora }); visao(st, admin, '2027-03-01');
    const l = R.valem(p); assert.ok(l.slice(2).every(e => e.fim >= e.inicio), `${fora}`);
    for (const e of l.slice(2)) et(st, p, e.ordem, 'concluir', { confirmar: true }); assert.equal(p.status, 'CONCLUIDO', `${fora}`);
  }
});
test('projeto só nasce com cliente cadastrado', () => {
  const st = estadoNovo(), h = '2027-03-01';
  for (const clienteId of [undefined, 'x', '__proto__']) assert.throws(() => faz(st, 'projetos', { ...cozinha, cliente: 'Ana', clienteId }), /cliente cadastrado/);
  for (const b of [{ nome: '' }, { telefone: '' }, { telefone: '9999' }, { endereco: '' }]) assert.throws(() => faz(st, 'clientes', { ...ana, ...b }), status(400));
  assert.throws(() => faz(st, 'clientes', ana, h, marc), status(403)); assert.equal(st.clientes.length, 0);

  const p = criar(st, { endereco: 'Rua da Obra, 9' }), v = visao(st, admin, h);
  assert.equal(v.projetos[0].cliente, 'Ana Souza'); assert.equal(v.projetos[0].telefone, '47999990000');
  assert.equal(v.projetos[0].endereco, 'Rua da Obra, 9'); assert.equal(v.clientes[0].endereco, 'Rua da Ana, 1');
  assert.ok(!JSON.stringify(visao(st, marc, h)).includes('Rua da Ana'));

  faz(st, `clientes/${p.clienteId}`, { ...ana, nome: 'Ana Lima' }); assert.equal(visao(st, admin, h).projetos[0].cliente, 'Ana Lima');
  assert.throws(() => faz(st, `clientes/${p.clienteId}/apagar`), status(409));
});
test('cliente repetido pede confirmação e projeto pode trocar de cliente', () => {
  const st = estadoNovo(), p = criar(st);
  for (const b of [{ nome: 'ana  souza', telefone: '4733330000' }, { nome: 'Outra', telefone: '+55 47 99999-0000' }]) assert.throws(() => faz(st, 'clientes', { ...ana, ...b }), e => e.status === 409 && !!e.extra.confirmar);
  const { id: outro } = faz(st, 'clientes', { ...ana, confirmar: true }), antigo = p.clienteId;
  assert.throws(() => faz(st, `projetos/${p.id}`, { ...p, clienteId: 'x' }), status(400)); assert.equal(p.clienteId, antigo);
  faz(st, `projetos/${p.id}`, { ...p, clienteId: outro }); assert.equal(p.clienteId, outro);
  faz(st, `clientes/${antigo}/apagar`); assert.deepEqual(st.clientes.map(c => c.id), [outro]);
});
