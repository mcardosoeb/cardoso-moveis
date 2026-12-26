import { esc, reais, centavos, semana, dia, dias, maisDias, quando, diaSP, plural, progresso, MESES } from '/util.js';
import { procurar, parecidas } from '/busca.js';
import { telaCliente } from '/cliente-tela.js';

const VERSAO = '__VERSAO__';
const ETAPAS = [
  ['Medidas e orçamento', 'Medidas grossas anotadas e valor definido'], ['Aprovação do cliente', 'Cliente aprovou o projeto e o valor'],
  ['Contrato', 'Contrato assinado e entrada paga'], ['Medição final e projeto', 'Cliente aprovou medidas, cores, ferragens e eletrodomésticos'],
  ['Compra do material', 'Tudo conferido na oficina, inclusive ferragens'], ['Corte', 'Todas as peças cortadas e etiquetadas com projeto, móvel e posição'],
  ['Fita, furação e usinagem', 'Peças conferidas com a lista'], ['Pré-montagem e acabamento', 'Fotos feitas, ferragens separadas e segunda parcela paga'],
  ['Transporte e instalação', 'Móveis montados e regulados, vistoria assinada e saldo pago'], ['Silicone e coifa, depois da pedra', 'Acabamentos conferidos com o cliente'],
  ['Pós-venda', 'Ajustes feitos, avaliação pedida e fotos enviadas ao marketing'],
];
const ORCAMENTO = 1, APROVACAO = 2, CONTRATO = 3, POS_VENDA = 11;
// Etapas que um projeto pode não ter, iguais a OPCIONAIS em lib/regras.js.
const OPCIONAIS = [4, 5, 6, 7, 8, 10, 11];
const MODELOS = { completo: ['Completo, com pedra', []], sempedra: ['Sem pedra', [10]], painel: ['Painel, sem pré-montagem e sem pedra', [8, 10]] };
const TIPOS = { MEDICAO: 'Medição', ENTREGA: 'Entrega', PEDRA: 'Pedra', DIARIA: 'Diária fora', FOLGA: 'Folga', OUTRO: 'Outro' };
const FORMAS = { PIX: 'Pix', DINHEIRO: 'Dinheiro', CARTAO: 'Cartão', TRANSFERENCIA: 'Transferência', OUTRO: 'Outra' };
const GASTOS = { MATERIAL: 'Material', TRANSPORTE: 'Transporte', OFICINA: 'Gasto da oficina', RETIRADA: 'Retirada para a casa', IMPOSTO: 'Imposto', OUTRO: 'Outro' };
const NOVIDADES = [['1.8.0', 'Cadastro de clientes', ['Ao criar um projeto, primeiro você escolhe o cliente no cadastro', 'Cliente novo é cadastrado na hora, com WhatsApp e endereço, e o projeto continua em seguida', 'O endereço do cliente fica separado do endereço da obra', 'Cada cliente tem uma ficha com os projetos dele', 'Os clientes dos projetos que já existiam entraram no cadastro. Falta completar o endereço deles']], ['1.7.0', 'Aprovação do cliente antes do contrato', ['Cada projeto tem as suas etapas: escolha o modelo ao criar e mude depois em Escolher etapas', 'Projeto novo não pede mais data: ele fica em Orçamentos até o cliente aprovar', 'Duas etapas novas no começo: medidas e orçamento, e aprovação do cliente', 'Envie o orçamento pelo WhatsApp com a mensagem pronta e veja há quantos dias espera a resposta', 'O cliente pediu mudança? Anote o pedido e o orçamento volta para você acertar', 'Ao aprovar, você escolhe a data de início e os dias de medição, compra, produção e montagem', 'O contrato só abre depois da aprovação', 'Orçamento sem aprovação não ocupa mais os dias da oficina nem entra no valor a receber']], ['1.6.0', 'Calendário do mês na Agenda', ['O mês inteiro em miniatura, com quantas coisas há em cada dia', 'Toque em um dia para ver os processos e os compromissos dele', 'Marcar compromisso direto no dia escolhido', 'Ao criar um projeto, o calendário mostra cada projeto com uma cor, do começo ao fim', 'Toque no dia para ver quais projetos já estão nele', 'Etapa atrasada continua aparecendo na Agenda até ser concluída']], ['1.5.2', 'Fotos antigas na galeria', ['O Claude também pode guardar fotos na galeria, a pedido do administrador']], ['1.5.1', 'Logo nova', ['A logo da Móveis Cardoso no aplicativo e no ícone do celular', 'No iPhone, apague o ícone antigo e adicione de novo à Tela de Início para ver a logo']], ['1.5.0', 'Galeria', ['Todas as fotos do aplicativo em um lugar só, com pesquisa', 'Procure pelo que aparece na foto: cozinha, ripado, painel de TV', 'Descrição e palavras de busca em cada foto, que você pode mudar', 'Guarde também as fotos dos trabalhos antigos', 'Veja as fotos por projeto e as fotos parecidas']], ['1.4.0', 'Calendário com os serviços em andamento', ['Ao criar um projeto, o calendário mostra os dias em que a oficina já está ocupada', 'Toque em um dia para ver qual serviço está nele', 'A previsão de corte e de entrega aparece antes de criar o projeto']], ['1.3.0', 'Tela própria para o computador', ['No computador, menu na lateral, que pode ser recolhido', 'Projetos em lista ou em colunas, por etapa', 'Projeto em duas áreas, com o dinheiro, o cliente e o histórico sempre à vista', 'Telas de orçamentos, clientes e materiais', 'Medidas e peças anotadas no projeto, também pelo celular']], ['1.2.0', 'Contrato guardado no projeto', ['Enviar o contrato assinado, em PDF ou em fotos, e abrir quando precisar', 'Só quem vê o dinheiro abre o contrato', 'Linha de progresso mais limpa, com o número da etapa']], ['1.1.0', 'Recebimentos e observações', ['Lançar recebimento, no projeto e no Mês: qualquer valor, com data, forma e observação', 'Um pagamento parcial abate as parcelas na ordem do contrato', 'Observação e foto ao concluir uma etapa']], ['1.0.1', 'Nome novo', ['O aplicativo agora se chama Marcenaria Cardoso']], ['1.0.0', 'Primeira versão', ['Tarefa do dia em uma tela só', 'Onde parei, com foto e áudio', 'Nove etapas com datas calculadas em dias úteis', 'Aviso antes de começar dois projetos no corte', 'Agenda com a próxima data livre', 'Dinheiro por projeto e fechamento do mês', 'Página para o cliente acompanhar']]];
const IC = {
  orcamentos: '<path d="M6 3h9l4 4v14H6zM14.5 3v5H19M9 12h7M9 16h5"/>', clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.8 3.5 2.7 3.5 5.4"/>', materiais: '<path d="M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"/>',
  galeria: '<path d="M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5"/><circle cx="15.5" cy="9" r="1.5"/>',
  lateral: '<path d="M4 4.5h16v15H4zM9.5 4.5v15"/>', editar: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>',
  hoje: '<path d="M4 7.5h16M8 3v4M16 3v4M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8.5 14l2.5 2.5 4.5-5"/>', projetos: '<path d="M4 4h16v16H4zM4 10h16M12 10v10M9.5 14v2M14.5 14v2"/>',
  agenda: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', mes: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', mais: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>', sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>', lixo: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', voltar: '<path d="M15 5l-7 7 7 7"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), folha = $('#folha');
const guardar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem espaço */ } };
const pegar = k => { try { return localStorage.getItem(k); } catch { return null; } };
// O computador tem telas próprias a partir de 768 px; abaixo disso vale o desenho do celular.
const largo = matchMedia('(min-width: 768px)'), medio = matchMedia('(min-width: 1024px)');
let diaAgenda = null, mesAgenda = null;
let ordem = { k: 'prazo', desce: false };
let D = null, mesVisto = null, modoEntrada = 'entrar', usuarios = null, simulado = null;
let fotos = null, erroFotos = '', filtro = { q: '', tipo: 'TRABALHO', projeto: '', modo: 'fotos', max: 48 };

// ---------- rede ----------
class Erro extends Error { constructor(m, status, x) { super(m); this.status = status; Object.assign(this, x); } }
const rede = {
  async pedir(rota, corpo) {
    let r; const bruto = corpo instanceof Blob;
    try { r = await fetch('/api/' + rota, corpo === undefined ? {} : { method: 'POST', body: bruto ? corpo : JSON.stringify(corpo), headers: { 'Content-Type': bruto ? corpo.type || 'application/octet-stream' : 'application/json' } }); }
    catch { rodarRede(true); throw new Erro('Sem internet. Nada foi perdido: tente de novo quando a conexão voltar.', 0); }
    rodarRede(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Erro(j.erro ?? 'Algo deu errado. Tente de novo.', r.status, { confirmar: j.confirmar });
    return j;
  },
  arquivo: id => '/api/arquivos/' + id,
};
guardar('ultima', null); // cópia do formato antigo, com nove etapas
let fora = !navigator.onLine;
const rodarRede = f => { fora = f; $('#semrede').hidden = !f; const e = $('#estado'); if (e) e.innerHTML = estadoRede(); };
addEventListener('offline', () => rodarRede(true)); addEventListener('online', () => { rodarRede(false); if (D) carregar(); });

async function carregar() {
  try { D = await rede.pedir('tudo' + (mesVisto ? '?mes=' + mesVisto : '')); guardar('copia', JSON.stringify(D)); }
  catch (e) {
    if (e.status === 401) { D = null; guardar('copia', null); return telaEntrar(); }
    if (e.status === 403) return telaSenha(true);
    if (!D) { try { D = JSON.parse(pegar('copia')); } catch { D = null; } }
    if (!D) { app.innerHTML = `<div class="entrada"><section class="cartao"><h1>Não foi possível abrir</h1><p>${esc(e.message)}</p><button class="botao forte" data-a="tentar">Tentar de novo</button></section></div>`; return; }
  }
  desenhar();
}
/** Envia e devolve a resposta; se o servidor pedir confirmação, pergunta e reenvia. Falso quando a pessoa desiste. */
async function enviar(rota, corpo = {}, ok) {
  let r;
  try { r = await rede.pedir(rota, corpo); }
  catch (e) {
    if (e.status === 401) { fechar(); await carregar(); throw e; }
    if (!e.confirmar) throw e;
    if (!await perguntar('Atenção', e.message, e.confirmar)) return false;
    r = await rede.pedir(rota, { ...corpo, confirmar: true });
  }
  await carregar(); if (ok) avisar(ok); return r;
}
let relogioAviso; function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(relogioAviso); relogioAviso = setTimeout(() => a.classList.remove('ver'), 3500); }

// ---------- folhas ----------
let aoFechar = null;
function abrir(titulo, html, { enviar: f, rascunho, depois } = {}) {
  fechar(); folha.innerHTML = `<div class="miolo"><header><h2 id="folha-titulo">${esc(titulo)}</h2><button class="icone" data-a="fechar" aria-label="Fechar">${ic('fechar')}</button></header>${html}</div>`;
  const form = $('form', folha), chave = rascunho && 'rascunho:' + rascunho;
  if (form && chave) {
    try { for (const [k, v] of Object.entries(JSON.parse(pegar(chave)) ?? {})) { const c = form.elements[k]; if (c && c.type !== 'file') c.type === 'checkbox' ? c.checked = v : c.value = v; } } catch { /* sem rascunho */ }
    form.addEventListener('input', () => guardar(chave, JSON.stringify(Object.fromEntries([...form.elements].filter(c => c.name && c.type !== 'file').map(c => [c.name, c.type === 'checkbox' ? c.checked : c.value])))));
  }
  form?.addEventListener('submit', async ev => {
    ev.preventDefault(); const b = $('[type=submit]', form), er = $('.erro', form); er.textContent = ''; b.disabled = true;
    const v = Object.fromEntries([...form.elements].filter(c => c.name).map(c => [c.name, c.type === 'checkbox' ? c.checked : c.type === 'file' ? (c.multiple ? [...c.files] : c.files[0]) : c.inputMode === 'decimal' ? (c.value.trim() ? centavos(c.value) : 0) : c.type === 'number' ? Number(c.value) : c.value]));
    try { const r = await f(v); if (r !== false) { if (chave) guardar(chave, null); if (form.isConnected) fechar(); } } catch (e) { er.textContent = e.message; er.scrollIntoView({ block: 'nearest' }); } finally { b.disabled = false; }
  });
  folha.showModal(); depois?.(form);
}
function fechar() { if (folha.open) folha.close(); aoFechar?.(); aoFechar = null; }
folha.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
folha.addEventListener('click', e => { if (e.target === folha) fechar(); });
/** Pergunta numa folha própria, sem derrubar o formulário que estiver aberto. */
function perguntar(titulo, texto, sim, ruim) {
  return new Promise(r => {
    const d = document.createElement('dialog'); d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="miolo"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="acoes"><button class="botao" value="n">Voltar</button><button class="botao ${ruim ? 'ruim' : 'forte'}" value="s">${esc(sim)}</button></div></div>`;
    const fim = v => { d.close(); d.remove(); r(v); };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); fim(b.value === 's'); } }); d.addEventListener('cancel', e => { e.preventDefault(); fim(false); });
    document.body.append(d); d.showModal();
  });
}
const campo = (nome, rot, { tipo = 'text', valor = '', dica = '', extra = '' } = {}) => `<label class="campo">${rot}${tipo === 'area' ? `<textarea name="${nome}" ${extra}>${esc(valor)}</textarea>` : tipo === 'dinheiro' ? `<input name="${nome}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${valor === '' ? '' : esc((valor / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }))}" ${extra}>` : `<input name="${nome}" type="${tipo}" value="${esc(valor)}" ${extra}>`}${dica ? `<small>${dica}</small>` : ''}</label>`;
const escolha = (nome, rot, ops, v = '') => `<label class="campo">${rot}<select name="${nome}">${Object.entries(ops).map(([k, t]) => `<option value="${esc(k)}" ${k === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const marca = (nome, rot, v) => `<label class="marca"><input type="checkbox" name="${nome}" ${v ? 'checked' : ''}><span>${rot}</span></label>`;
const pe = t => `<p class="erro" role="alert"></p><button class="botao forte cheio grande" type="submit">${t}</button>`;

// ---------- cliente e novo projeto ----------
/** Primeiro passo de todo projeto: de quem é. */
function folhaEscolherCliente() {
  const l = clientesAZ();
  abrir('Novo projeto', `<p>${l.length ? 'Para qual cliente é o projeto?' : 'Nenhum cliente cadastrado. Cadastre o primeiro para criar o projeto.'}</p><button class="botao ${l.length ? '' : 'forte'} cheio" data-a="cliente-do-projeto">Cliente novo</button>
  ${l.length ? `<label class="campo">Procurar no cadastro<input type="search" id="procurar-cliente" autocomplete="off" placeholder="Nome ou telefone"></label><ul class="escolhas" id="escolhas"></ul><p class="mudo" id="sem-cliente" role="status"></p>` : ''}`);
  if (!l.length) return;
  const itens = l.map(c => ({ c, campos: [[c.nome, 2], [c.telefone, 1], [c.telefone.replace(/^55/, ''), 1]] }));
  const mostrar = q => {
    // Número com espaço ou traço vira um termo só, como está gravado.
    const achados = procurar(itens, /^[\d\s()+-]+$/.test(q) ? q.replace(/\D/g, '') : q);
    $('#escolhas').innerHTML = achados.map(({ c }) => `<li><button data-a="novo-projeto" data-x="${c.id}"><strong>${esc(c.nome)}</strong><small>${incompleto(c) ? 'Cadastro incompleto' : esc(c.endereco)}</small></button></li>`).join('');
    $('#sem-cliente').textContent = achados.length ? '' : 'Ninguém com este nome ou telefone. Use Cliente novo.';
  };
  $('#procurar-cliente').oninput = ev => mostrar(ev.target.value); mostrar('');
}
/** Cadastro do cliente. Com `seguir`, volta para o projeto que estava sendo criado. */
function folhaCliente(c, seguir) {
  abrir(c ? 'Editar cadastro' : 'Cliente novo', `<form>${seguir ? '<p class="mudo">Depois de salvar, você continua o projeto deste cliente.</p>' : ''}${campo('nome', 'Nome do cliente', { valor: c?.nome, extra: 'required maxlength="80"' })}${campo('telefone', 'WhatsApp', { tipo: 'tel', valor: c?.telefone, dica: 'Com DDD.', extra: 'required maxlength="20"' })}${campo('endereco', 'Endereço do cliente', { valor: c?.endereco, dica: 'Onde ele mora ou recebe correspondência. O endereço da obra vai no projeto.', extra: 'required maxlength="200"' })}${campo('obs', 'Observação (opcional)', { tipo: 'area', valor: c?.obs, extra: 'maxlength="500"' })}${pe(seguir ? 'Salvar e continuar o projeto' : 'Salvar cliente')}</form>`, {
    rascunho: c ? '' : 'cliente',
    enviar: async v => {
      const r = await enviar('clientes' + (c ? '/' + c.id : ''), v, 'Cliente salvo');
      if (!r) return false;
      if (!c) guardar('rascunho:cliente', null);
      if (seguir) { folhaProjeto(cliente(c?.id ?? r.id)); return false; }
      if (!c) location.hash = 'cliente/' + r.id;
      return r;
    },
  });
}
function folhaProjeto(c) {
  abrir('Novo projeto', `<form><div class="escolhido"><div><span class="mudo">Cliente</span><strong>${esc(c.nome)}</strong></div><button type="button" class="botao" data-a="novo">Trocar</button></div>${incompleto(c) ? `<p class="nota">Falta completar o cadastro deste cliente. <button type="button" class="botao" data-a="completar" data-x="${c.id}">Completar agora</button></p>` : ''}
  ${campo('nome', 'Nome do projeto', { extra: 'required maxlength="60" placeholder="Cozinha da Maria"' })}${campo('endereco', 'Endereço da obra', { dica: 'Onde os móveis vão ser instalados.', extra: 'maxlength="200"' })}${c.endereco ? '<button type="button" class="botao" id="mesmo-endereco">A obra é no endereço do cliente</button>' : ''}${pode('dinheiro') ? campo('valor', 'Valor total', { tipo: 'dinheiro', dica: 'Pode deixar vazio e definir depois. Sem valor, não dá para pedir a aprovação.' }) : ''}${escolha('modelo', 'Etapas', Object.fromEntries(Object.entries(MODELOS).map(([k, [t]]) => [k, t])))}<p class="mudo">Depois, você muda as etapas dentro do projeto.</p><p class="mudo">O projeto entra em Orçamentos. A data de início e os prazos você escolhe quando o cliente aprovar.</p>${pe('Criar projeto')}</form>`, {
    rascunho: 'novo' + c.id,
    depois: form => { const b = $('#mesmo-endereco', form); if (b) b.onclick = () => { form.elements.endereco.value = c.endereco; form.elements.endereco.dispatchEvent(new Event('input', { bubbles: true })); }; },
    enviar: async v => { if (Number.isNaN(v.valor)) throw new Erro('Valor inválido.'); const { id } = await rede.pedir('projetos', { ...v, clienteId: c.id, fora: MODELOS[v.modelo][1] }); await carregar(); avisar('Projeto criado'); fechar(); location.hash = 'projeto/' + id; },
  });
}

// ---------- calendário do novo projeto ----------
const campoCalendario = (nome, rot, valor) => `<div class="campo" id="calendario"><span id="cal-rot">${rot}</span><input type="hidden" name="${nome}" value="${valor}">
  <button type="button" class="cal-abrir" aria-labelledby="cal-rot cal-data" aria-expanded="false" aria-controls="cal-mes"><span id="cal-data"></span>${ic('hoje')}</button>
  <div id="cal-mes" hidden></div><p id="cal-previsao" class="mudo" role="status"></p></div>`;
const CORES = 8;
/** Do primeiro ao último dia de cada projeto aberto, com uma cor e uma linha que não se cruza com as outras. */
function periodos() {
  const oficina = new Set(), faixas = [], livreEm = [];
  for (const o of D.ocupacao ?? []) if (o.oficina) o.dias.forEach(d => oficina.add(d));
  for (const p of D.projetos.filter(p => p.status === 'ATIVO')) {
    const previstos = (D.ocupacao ?? []).filter(o => o.projetoId === p.id).flatMap(o => o.dias), feitos = p.etapas.map(e => e.iniciadaEm ?? e.concluidaEm).filter(Boolean);
    if (previstos.length) faixas.push({ p, cor: faixas.length % CORES, ini: [...previstos, ...feitos].sort()[0], fim: previstos.sort().at(-1) });
  }
  faixas.sort((a, b) => a.ini.localeCompare(b.ini));
  for (const f of faixas) { const n = livreEm.findIndex(d => d < f.ini); f.linha = n < 0 ? livreEm.length : n; livreEm[f.linha] = f.fim; }
  return { faixas, oficina };
}
/** Mostra os dias já tomados pelos projetos abertos e calcula a entrega para o dia escolhido. */
function ligarCalendario(form) {
  const raiz = $('#calendario', form), campoData = $('input', raiz), botao = $('.cal-abrir', raiz), quadro = $('#cal-mes', raiz), previsao = $('#cal-previsao', raiz);
  const { faixas, oficina } = periodos();
  const nomeDia = d => `${semana(d)}, ${dia(d)} de ${d.slice(0, 4)}`, noDia = d => faixas.filter(f => f.ini <= d && f.fim >= d);
  const etapasDe = (f, d) => processosDo(d).filter(x => x.p === f.p).map(x => ETAPAS[x.e.ordem - 1][0].toLowerCase()).join('; ');
  let mesAberto = campoData.value.slice(0, 7), pedido = 0, espera;

  const celula = (d, alturas) => {
    const l = noDia(d), v = d === campoData.value, fechado = D.semProducao.includes(d);
    const barras = Array.from({ length: alturas }, (_, n) => { const f = l.find(x => x.linha === n); return `<i class="${f ? `faixa cor${f.cor} ${f.ini === d ? 'comeca' : ''} ${f.fim === d ? 'termina' : ''}` : ''}"></i>`; }).join('');
    return `<button type="button" data-dia="${d}" tabindex="${v ? 0 : -1}" aria-pressed="${v}" ${d === D.hoje ? 'aria-current="date"' : ''} class="${oficina.has(d) ? 'ocupado' : ''} ${fechado ? 'fechado' : ''}" aria-label="${esc([nomeDia(d), fechado && 'sem produção', oficina.has(d) && 'oficina ocupada', ...l.map(f => f.p.nome)].filter(Boolean).join(', '))}"><span>${Number(d.slice(8))}</span>${barras}</button>`;
  };
  const desenharMes = () => {
    const primeiro = mesAberto + '-01', vazias = new Date(primeiro + 'T00:00:00Z').getUTCDay(), l = [], v = campoData.value;
    for (let d = primeiro; d.startsWith(mesAberto); d = maisDias(d, 1)) l.push(d);
    const doMes = faixas.filter(f => f.ini <= l.at(-1) && f.fim >= primeiro), alturas = Math.max(0, ...doMes.map(f => f.linha + 1));
    const linha = (f, texto) => `<li class="cor${f.cor}"><strong>${esc(f.p.nome)}</strong><span>${texto}</span></li>`;
    quadro.innerHTML = `<div class="cal-topo"><button type="button" class="icone" data-mes="-1" aria-label="Mês anterior">${ic('voltar')}</button><strong aria-live="polite">${mesTexto(mesAberto)}</strong><button type="button" class="icone vira" data-mes="1" aria-label="Próximo mês">${ic('voltar')}</button></div>
      <div class="cal-dias faixas" role="group" aria-label="Dias de ${mesTexto(mesAberto)}">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${'<b></b>'.repeat(vazias)}${l.map(d => celula(d, alturas)).join('')}</div>
      <p class="cal-legenda"><span class="ocupado">Oficina ocupada</span></p>
      <div class="cal-servicos" aria-live="polite"><strong>Em ${semana(v)}, ${dia(v)}</strong>${noDia(v).length ? `<ul>${noDia(v).map(f => linha(f, etapasDe(f, v) || 'nenhuma etapa neste dia')).join('')}</ul>` : '<p class="mudo">Nenhum projeto neste dia.</p>'}</div>
      ${doMes.length ? `<div class="cal-servicos"><strong>Projetos do mês</strong><ul>${doMes.map(f => linha(f, f.ini === f.fim ? dia(f.ini) : `começa ${dia(f.ini)}, termina ${dia(f.fim)}`)).join('')}</ul></div>` : ''}`;
    if (!$('[tabindex="0"]', quadro)) $('[data-dia]', quadro).tabIndex = 0;
  };
  const prever = async () => {
    const n = ++pedido;
    const corpo = { inicio: campoData.value, ...Object.fromEntries(['medicao', 'compra', 'producao', 'instalacao'].map(k => [k, Number(form.elements[k].value)])) };
    let conta = '';
    try { const r = await rede.pedir('simular', corpo); conta = `${r.corte ? `Corte a partir de ${dia(r.corte)} e entrega` : 'Entrega'} em ${dia(r.entrega)}, sem usar os dias ocupados da oficina.`; } catch { /* sem previsão: internet fora ou dias incompletos */ }
    if (n === pedido) previsao.textContent = conta;
  };
  const mostrar = aberto => { quadro.hidden = !aberto; botao.setAttribute('aria-expanded', aberto); if (aberto) { mesAberto = campoData.value.slice(0, 7); desenharMes(); } };
  const escolher = d => {
    campoData.value = d; mesAberto = d.slice(0, 7); $('#cal-data', raiz).textContent = nomeDia(d); desenharMes();
    campoData.dispatchEvent(new Event('input', { bubbles: true }));
  };
  botao.onclick = () => mostrar(quadro.hidden);
  quadro.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.dia) { escolher(b.dataset.dia); $('[aria-pressed=true]', quadro).focus(); return; }
    mesAberto = outroMes(mesAberto, Number(b.dataset.mes)); desenharMes(); $(`[data-mes="${b.dataset.mes}"]`, quadro).focus();
  };
  raiz.onkeydown = ev => {
    if (ev.key === 'Escape' && !quadro.hidden) { ev.preventDefault(); mostrar(false); botao.focus(); return; }
    const q = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key], atual = ev.target.dataset.dia;
    if (!q || !atual) return;
    ev.preventDefault(); const d = maisDias(atual, q);
    if (!d.startsWith(mesAberto)) { mesAberto = d.slice(0, 7); desenharMes(); }
    for (const b of quadro.querySelectorAll('[data-dia]')) b.tabIndex = b.dataset.dia === d ? 0 : -1;
    $(`[data-dia="${d}"]`, quadro).focus();
  };
  form.addEventListener('input', ev => { if (['inicio', 'medicao', 'compra', 'producao', 'instalacao'].includes(ev.target.name)) { clearTimeout(espera); espera = setTimeout(prever, 250); } });
  $('#cal-data', raiz).textContent = nomeDia(campoData.value); prever();
}

// ---------- fotos e áudio ----------
async function reduzir(arq, lado = 1600) {
  const img = await createImageBitmap(arq, { imageOrientation: 'from-image' }).catch(() => { throw new Erro('Não consegui ler esta foto. Tente outra.'); });
  const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Erro('Não consegui preparar a foto.')), 'image/jpeg', .82));
}
// A foto do contrato vai maior, para a letra miúda continuar legível.
const subirContrato = async f => (await rede.pedir('arquivos?tipo=contrato', f.type === 'application/pdf' || /\.pdf$/i.test(f.name) ? f : await reduzir(f, 2400))).id;
const subirFoto = async f => f ? (await rede.pedir('arquivos', await reduzir(f))).id : null;
const campoFoto = `<label class="campo">Foto<input type="file" name="foto" accept="image/*"></label>`;

function folhaRegistro(p) {
  let audio = null, gravador = null, relogio;
  abrir('Onde parei', `<form><p class="mudo">${esc(p.nome)}</p>
    ${campo('proxima', 'Qual é a próxima coisa a fazer?', { tipo: 'area', extra: 'maxlength="300"' })}${campo('texto', 'O que já fez', { tipo: 'area', extra: 'maxlength="1000"' })}${campoFoto}
    <div class="campo">Áudio<button type="button" class="botao" id="gravar">Gravar áudio</button><div id="ouvir"></div></div>
    ${pode('projetos') ? marca('cliente', 'Mostrar a foto na página do cliente') : ''}${pe('Guardar')}</form>`, {
    rascunho: 'reg' + p.id,
    enviar: async v => {
      if (gravador?.state === 'recording') throw new Erro('Pare a gravação antes de guardar.');
      return enviar(`projetos/${p.id}/registros`, { texto: v.texto, proxima: v.proxima, cliente: !!v.cliente, foto: await subirFoto(v.foto), audio: audio ? (await rede.pedir('arquivos', audio)).id : null }, 'Guardado. Pode parar tranquilo.');
    },
  });
  const b = $('#gravar'), parar = () => { clearInterval(relogio); if (gravador?.state === 'recording') gravador.stop(); }; aoFechar = parar;
  if (!navigator.mediaDevices || !window.MediaRecorder) { b.disabled = true; b.textContent = 'Este aparelho não grava por aqui'; return; }
  b.onclick = async () => {
    if (gravador?.state === 'recording') return parar();
    let som; try { som = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { $('.erro', folha).textContent = 'Libere o microfone nas permissões do navegador para gravar.'; return; }
    const pedacos = []; gravador = new MediaRecorder(som, { audioBitsPerSecond: 48000 }); let s = 0;
    gravador.ondataavailable = e => pedacos.push(e.data);
    gravador.onstop = () => { som.getTracks().forEach(t => t.stop()); audio = new Blob(pedacos, { type: gravador.mimeType }); if (!b.isConnected) return; b.textContent = 'Gravar de novo'; b.classList.remove('ruim'); $('#ouvir').innerHTML = `<audio controls src="${URL.createObjectURL(audio)}"></audio>`; };
    gravador.start(); b.classList.add('ruim'); b.textContent = 'Parar (0 s)'; relogio = setInterval(() => { s++; b.textContent = `Parar (${s} s)`; if (s >= 90) parar(); }, 1000);
  };
}

// ---------- peças ----------
const pode = p => D.eu.papel === 'ADMIN' || !!D.eu.permissoes?.[p];
const projeto = id => D.projetos.find(p => p.id === id);
const cliente = id => D.clientes?.find(c => c.id === id);
const clientesAZ = () => [...D.clientes ?? []].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
/** Sem permissão, o endereço nem chega à tela: não é o mesmo que faltar. */
const incompleto = c => pode('projetos') && !(c.telefone && c.endereco);
const etapaAtual = p => p.etapas.find(e => e.id === p.etapaAtual);
const progressoDe = p => progresso(p.etapas.map(e => ({ feita: e.concluidaEm })), p.etapas.findIndex(e => e.id === p.etapaAtual));
/** O lugar da etapa neste projeto; `ordem` é o número fixo dela no processo completo. */
const lugar = (p, e) => p.etapas.indexOf(e) + 1;
const passo = p => `Etapa ${lugar(p, etapaAtual(p))} de ${p.etapas.length}`;
const midia = r => `${r.foto ? `<a href="${esc(rede.arquivo(r.foto))}" target="_blank" rel="noopener"><img class="miniatura" src="${esc(rede.arquivo(r.foto))}" alt="Foto de ${esc(r.por)}" loading="lazy"></a>` : ''}${r.audio ? `<audio controls preload="none" src="${esc(rede.arquivo(r.audio))}"></audio>` : ''}`;
const rodape = () => `<footer class="rodape"><button data-a="reportar">Reporte um erro ou sugestão</button><p>Desenvolvido por __AUTOR__ · v${VERSAO}</p><p>© __ANO__ Marcenaria Cardoso. Todos os direitos reservados.</p></footer>`;
/** Há quantos dias o orçamento está com o cliente. */
const espera = p => { const n = Math.round((Date.parse(D.hoje) - Date.parse(diaSP(p.enviadoEm))) / 864e5); return n < 1 ? 'enviado hoje' : `enviado há ${plural(n, 'dia', 'dias')}`; };
const emAprovacao = p => p.status === 'ATIVO' && etapaAtual(p)?.ordem === APROVACAO;
const botoesAprovacao = (p, k = '') => { const env = pode('dinheiro') ? `<button class="botao ${p.enviadoEm ? '' : 'forte'} ${k}" data-a="enviar-orcamento" data-p="${p.id}">${p.enviadoEm ? 'Enviar de novo' : 'Enviar orçamento'}</button>` : '';
  const resp = pode('projetos') ? `<button class="botao ${p.enviadoEm ? 'forte' : ''} ${k}" data-a="concluir" data-p="${p.id}" data-e="${p.etapaAtual}">Cliente aprovou</button><button class="botao ${k}" data-a="mudanca" data-p="${p.id}">Pediu mudança</button>` : '';
  return p.enviadoEm ? resp + env : env + resp; };
const situacao = p => emAprovacao(p) ? `<span class="etiqueta alerta">${p.enviadoEm ? 'Espera o cliente' : 'Falta enviar'}</span>` : p.status === 'CONCLUIDO' ? '<span class="etiqueta bom">Concluído</span>' : p.status === 'CANCELADO' ? '<span class="etiqueta">Cancelado</span>' : p.atrasada ? '<span class="etiqueta ruim">Atrasado</span>' : p.passouPrazo ? '<span class="etiqueta alerta">Passa do prazo</span>' : !p.aprovado ? '<span class="etiqueta">Orçamento</span>' : '<span class="etiqueta">No prazo</span>';

function telaHoje() {
  const [t, ...resto] = D.tarefas, ag = D.agenda.filter(a => a.data === D.hoje);
  const p = t && projeto(t.projetoId), e = p && etapaAtual(p), r = p?.registros[0], depois = e && e.inicio > D.hoje && !e.iniciadaEm, ap = p && emAprovacao(p);
  return `<div><p class="mudo">${semana(D.hoje)}, ${dia(D.hoje)}</p><h1>${ap ? 'Com o cliente' : depois ? 'Próxima tarefa' : 'Tarefa de hoje'}</h1></div>
  ${ag.length ? `<section class="cartao"><h2>Compromissos de hoje</h2><ul class="lista">${ag.map(a => `<li><div class="corpo">${esc(a.titulo)}<small>${TIPOS[a.tipo]}${a.projetoId && projeto(a.projetoId) ? ', ' + esc(projeto(a.projetoId).nome) : ''}</small></div><span class="valor">${esc(a.hora)}</span></li>`).join('')}</ul></section>` : ''}
  ${p ? `<section class="cartao tarefa"><a class="projeto" href="#projeto/${p.id}">${esc(p.nome)}</a><p class="mudo">${passo(p)}</p><p class="etapa">${ETAPAS[e.ordem - 1][0]}</p>
    <p class="${p.aprovado && e.fim < D.hoje ? 'erro' : 'mudo'}">${!p.aprovado && !ap ? 'Orçamento, ainda sem data' : ap ? (p.enviadoEm ? `Orçamento ${espera(p)}` : 'Falta enviar o orçamento') : e.fim < D.hoje ? `Era para terminar em ${dia(e.fim)}` : depois ? `Começa ${semana(e.inicio)}, ${dia(e.inicio)}` : `Terminar até ${semana(e.fim)}, ${dia(e.fim)}`}</p>${progressoDe(p)}
    ${r ? `<div class="parei"><p class="mudo">${r.final ? `Observação de ${ETAPAS[r.ordem - 1][0].toLowerCase()}` : 'Onde parou'}, ${quando(r.em)}</p>${r.proxima ? `<strong>${esc(r.proxima)}</strong>` : ''}${r.texto ? `<p>${esc(r.texto)}</p>` : ''}${midia(r)}</div>` : ''}
    <p><span class="mudo">Só termina quando:</span> ${ETAPAS[e.ordem - 1][1].toLowerCase()}.</p>
    <div class="acoes">${ap ? botoesAprovacao(p, 'grande') : e.iniciadaEm ? `<button class="botao forte grande" data-a="concluir" data-p="${p.id}" data-e="${e.id}">Terminei esta etapa</button>` : `<button class="botao forte grande" data-a="comecar" data-p="${p.id}" data-e="${e.id}">Começar</button>`}<button class="botao grande" data-a="registrar" data-p="${p.id}">Onde parei</button></div></section>`
    : `<section class="cartao vazio"><h2>Nenhum projeto aberto</h2><p>${pode('projetos') ? 'Crie o primeiro projeto para as etapas aparecerem aqui.' : 'Quando houver um projeto, a tarefa do dia aparece aqui.'}</p>${pode('projetos') ? '<button class="botao forte" data-a="novo">Criar projeto</button>' : ''}</section>`}
  ${resto.length ? `<section class="cartao"><h2>Depois</h2><ul class="lista">${resto.map(x => { const q = projeto(x.projetoId), f = etapaAtual(q); return `<li><div class="corpo"><a href="#projeto/${q.id}">${esc(q.nome)}</a><small>${ETAPAS[f.ordem - 1][0]}, ${q.aprovado ? dias(f.inicio, f.fim) : !emAprovacao(q) ? 'ainda sem data' : q.enviadoEm ? espera(q) : 'falta enviar o orçamento'}</small></div>${q.atrasada || emAprovacao(q) ? situacao(q) : ''}</li>`; }).join('')}</ul></section>` : ''}`;
}
const cartaoProjeto = p => `<a class="cartao pj" href="#projeto/${p.id}"><div class="linha"><h2>${esc(p.nome)}</h2>${situacao(p)}</div>${progressoDe(p)}<div class="linha mudo"><span>${p.etapaAtual ? `${passo(p)}: ${ETAPAS[etapaAtual(p).ordem - 1][0]}` : 'Todas as etapas prontas'}</span><span>${p.status !== 'ATIVO' ? '' : p.aprovado ? 'entrega ' + dia(p.previsao) : p.enviadoEm ? espera(p) : ''}</span></div>${p.dinheiro && !p.valor && p.status === 'ATIVO' ? '<span class="etiqueta alerta">Falta o orçamento</span>' : ''}</a>`;
function telaProjetos() {
  if (largo.matches) return projetosMesa();
  const l = D.projetos.filter(p => p.status === 'ATIVO' && p.aprovado).sort((a, b) => a.previsao.localeCompare(b.previsao)), f = D.projetos.filter(p => p.status !== 'ATIVO' && p.aprovado), pendentes = D.projetos.filter(p => p.status === 'ATIVO' && !p.aprovado).length;
  return `<div class="cab"><h1>Projetos</h1><div class="acoes"><a class="botao" href="#clientes">Clientes</a>${pode('projetos') ? '<button class="botao forte" data-a="novo">Novo projeto</button>' : ''}</div></div>
  <a class="botao cheio" href="#orcamentos">Orçamentos esperando aprovação: ${pendentes}</a>
  ${D.conflitos.map(x => `<p class="nota">${esc(x.nomes)} disputam os mesmos dias a partir de ${dia(x.dia)}. Abra o que começa depois e refaça as datas.</p>`).join('')}
  ${l.length ? `<div class="grade dois">${l.map(cartaoProjeto).join('')}</div>` : '<section class="cartao"><p>Nenhum projeto aberto.</p></section>'}${f.length ? `<h2>Encerrados</h2><div class="grade dois">${f.map(cartaoProjeto).join('')}</div>` : ''}`;
}
const obsDe = (p, e) => { const r = e.concluidaEm && p.registros.find(x => x.final && x.ordem === e.ordem && x.texto); return r ? `<small>Obs.: ${esc(r.texto)}</small>` : ''; };
function telaProjeto(id) {
  const p = projeto(id); if (!p) return '<section class="cartao"><h1>Projeto não encontrado</h1><a href="#projetos">Ver todos</a></section>';
  const ed = pode('projetos'), m = p.dinheiro, ativo = p.status === 'ATIVO', entradas = [...(p.recebimentos ?? [])].sort((a, b) => b.data.localeCompare(a.data)), aberta = m && p.parcelas.find(x => x.valor && !x.pagoEm);
  const etapas = p.etapas.map(e => { const at = e.id === p.etapaAtual && ativo, semData = !p.aprovado, ultima = ed && e.concluidaEm && !p.etapas.some(x => x.ordem > e.ordem && x.concluidaEm);
    return `<li class="${e.concluidaEm ? 'feita' : at ? 'agora' : ''}"><span class="n">${lugar(p, e)}</span><div>${ETAPAS[e.ordem - 1][0]}<small class="${!e.concluidaEm && !semData && ativo && e.fim < D.hoje ? 'atraso' : ''}">${e.concluidaEm ? 'pronta em ' + dia(e.concluidaEm) : !semData ? dias(e.inicio, e.fim) : e.ordem > APROVACAO ? 'data depois da aprovação' : e.ordem === ORCAMENTO ? '' : p.enviadoEm ? espera(p) : at ? 'falta enviar o orçamento' : ''}</small>${obsDe(p, e)}</div>
    ${ultima && p.status !== 'CANCELADO' ? `<button class="botao" data-a="reabrir" data-p="${p.id}" data-e="${e.id}">Reabrir</button>` : ed && ativo && !e.concluidaEm && !semData ? `<button class="botao" data-a="datas" data-p="${p.id}" data-e="${e.id}">Datas</button>` : '<span></span>'}
    ${at && e.ordem === APROVACAO ? `<div class="acoes">${botoesAprovacao(p)}</div>` : at ? `<div class="acoes">${e.iniciadaEm ? '' : `<button class="botao" data-a="comecar" data-p="${p.id}" data-e="${e.id}">Começar</button>`}<button class="botao forte" data-a="concluir" data-p="${p.id}" data-e="${e.id}">Terminei</button></div>` : ''}</li>`; }).join('');
  const s = {
    etapas: `<section class="cartao"><div class="linha"><h2>Etapas</h2><button class="botao" data-a="registrar" data-p="${p.id}">Onde parei</button></div><ol class="etapas">${etapas}</ol>${ed && ativo ? `<div class="acoes"><button class="botao" data-a="escolher-etapas" data-p="${p.id}">Escolher etapas</button>${p.aprovado ? `<button class="botao" data-a="refazer" data-p="${p.id}">Refazer datas a partir de hoje</button>` : ''}</div>` : ''}</section>`,
    contrato: m ? `<section class="cartao"><div class="linha"><h2>Contrato</h2>${p.aprovado ? `<button class="botao" data-a="contrato" data-p="${p.id}">Enviar contrato</button>` : ''}</div>${p.contratos?.length ? `<ul class="lista">${p.contratos.map(x => `<li><div class="corpo"><a href="${esc(rede.arquivo(x.arquivo))}" target="_blank" rel="noopener">${esc(x.nome)}</a><small>${x.arquivo.endsWith('.pdf') ? 'PDF' : 'Foto'}, ${quando(x.em)}, ${esc(x.por)}</small></div><button class="icone" data-a="apagar-contrato" data-p="${p.id}" data-x="${x.id}" aria-label="Apagar ${esc(x.nome)}">${ic('lixo')}</button></li>`).join('')}</ul>` : `<p class="mudo">${p.aprovado ? 'Nenhum contrato guardado. Envie o PDF ou as fotos das páginas assinadas.' : 'O contrato entra depois da aprovação do cliente.'}</p>`}</section>` : '',
    parcelas: m ? `<h2>Parcelas</h2><ul class="lista">${p.parcelas.map(x => `<li><div class="corpo">${esc(x.nome)}<small>${x.pagoEm ? 'recebida em ' + dia(x.pagoEm) : x.recebido ? `recebido ${reais(x.recebido)}, falta ${reais(x.valor - x.recebido)}` : 'a receber'}</small></div><span class="valor ${x.pagoEm ? 'entra' : ''}">${reais(x.valor)}</span>${x === aberta ? `<button class="botao" data-a="receber" data-p="${p.id}" data-x="${x.id}">Recebi</button>` : ''}</li>`).join('')}</ul>` : '',
    contas: m ? `<dl class="contas"><div><dt>Preço</dt><dd>${reais(m.valor)}</dd></div><div><dt>Gastos</dt><dd>${reais(-m.gastos)}</dd></div><div class="total"><dt>Sobra</dt><dd class="${m.sobra < 0 ? 'negativo' : ''}">${reais(m.sobra)}</dd></div><div><dt>Dias trabalhados</dt><dd>${m.dias}</dd></div>${m.porDia !== null ? `<div><dt>Sobra por dia até agora</dt><dd>${reais(m.porDia)}</dd></div>` : ''}<div><dt>Recebido</dt><dd>${reais(m.recebido)}</dd></div><div><dt>Falta receber</dt><dd>${reais(m.aReceber)}</dd></div></dl>` : '',
    recebimentos: m ? `<div class="linha"><h2>Recebimentos</h2><button class="botao" data-a="receber" data-p="${p.id}">Lançar recebimento</button></div>${entradas.length ? `<ul class="lista">${entradas.map(r => `<li><div class="corpo">${esc(r.obs) || 'Recebimento'}<small>${FORMAS[r.forma]}, ${dia(r.data)}</small></div><span class="valor entra">${reais(r.valor)}</span><button class="icone" data-a="apagar-recebimento" data-p="${p.id}" data-x="${r.id}" aria-label="Apagar recebimento de ${reais(r.valor)}">${ic('lixo')}</button></li>`).join('')}</ul>` : '<p class="mudo">Nenhum valor recebido.</p>'}` : '',
    gastos: m ? `<div class="linha"><h2>Gastos</h2><button class="botao" data-a="gasto" data-p="${p.id}">Lançar gasto</button></div>${p.listaGastos.length ? `<ul class="lista">${p.listaGastos.map(g => `<li><div class="corpo">${esc(g.descricao)}<small>${GASTOS[g.categoria]}, ${dia(g.data)}${g.foto ? `, <a href="${esc(rede.arquivo(g.foto))}" target="_blank" rel="noopener">ver nota</a>` : ''}</small></div><span class="valor">${reais(g.valor)}</span><button class="icone" data-a="apagar-gasto" data-x="${g.id}" aria-label="Apagar ${esc(g.descricao)}">${ic('lixo')}</button></li>`).join('')}</ul>` : '<p class="mudo">Nenhum gasto lançado.</p>'}` : '',
    semDinheiro: m ? '' : `<section class="cartao"><h2>Gastos</h2><button class="botao" data-a="gasto" data-p="${p.id}">Lançar gasto</button></section>`,
    valor: `<button class="botao" data-a="valor" data-p="${p.id}">${p.valor ? 'Mudar valor' : 'Definir valor'}</button>`,
    pagina: ed ? `<section class="cartao"><h2>Página do cliente</h2>${p.linkAtivo ? `<p>O link está ligado. Quem tiver o link vê as etapas, a previsão e as fotos liberadas, sem valores.</p><div class="acoes"><button class="botao forte" data-a="copiar" data-p="${p.id}">Enviar o link</button><button class="botao" data-a="ver-cliente" data-p="${p.id}">Ver como o cliente</button><button class="botao" data-a="link" data-v="novo" data-p="${p.id}">Trocar o link</button><button class="botao" data-a="link" data-v="desligar" data-p="${p.id}">Desligar</button></div>` : `<p>O cliente acompanha as etapas por um link, sem ver valores.</p><button class="botao forte" data-a="link" data-v="ligar" data-p="${p.id}">Ligar a página do cliente</button>`}</section>` : '',
    registros: titulo => `<section class="cartao"><div class="linha"><h2>${titulo}</h2>${p.registros.some(r => r.foto) ? `<a href="#galeria/${p.id}">Ver na galeria</a>` : ''}</div>${p.registros.length ? p.registros.map(r => `<article class="registro"><p class="mudo">${quando(r.em)}, ${esc(r.por)}, ${ETAPAS[r.ordem - 1][0].toLowerCase()}</p>${r.proxima ? `<strong>${esc(r.proxima)}</strong>` : ''}${r.texto ? `<p>${esc(r.texto)}</p>` : ''}${midia(r)}${ed ? `<div class="acoes">${r.foto ? `<button class="botao" data-a="mostrar" data-x="${r.id}" data-v="${r.cliente ? '' : '1'}">${r.cliente ? 'Esconder do cliente' : 'Mostrar ao cliente'}</button>` : ''}<button class="botao" data-a="apagar-registro" data-x="${r.id}">Apagar</button></div>` : ''}</article>`).join('') : '<p class="mudo">Nenhum registro ainda.</p>'}</section>`,
    nota: ativo && !p.aprovado ? `<p class="nota">${p.enviadoEm ? `Orçamento ${espera(p)}. Esperando a aprovação do cliente.` : emAprovacao(p) ? 'Orçamento pronto. Falta enviar ao cliente.' : 'Anote as medidas grossas e defina o valor. Depois, envie para o cliente aprovar.'} Quando ele aprovar, você escolhe a data de início e os prazos.</p>` : ativo ? `<p class="nota ${p.atrasada ? 'ruim' : p.passouPrazo ? '' : 'bom'}">Prometido para ${dia(p.prometido)}. Previsão: ${dia(p.previsao)}.${p.atrasada ? ' A etapa atual passou da data.' : ''}</p>` : '',
    pecas: secaoPecas(p),
  };
  return largo.matches ? projetoMesa(p, s) : `<div><a class="botao" href="#${p.aprovado ? 'projetos' : 'orcamentos'}">${ic('voltar')}${p.aprovado ? 'Projetos' : 'Orçamentos'}</a></div>
  <div class="cab"><div><h1>${esc(p.nome)}</h1><p class="mudo">${linkFicha(p)}${p.telefone ? `, ${zap(p)}` : ''}${p.endereco ? '<br>Obra: ' + esc(p.endereco) : ''}</p></div>${situacao(p)}</div>
  ${s.nota}
  ${m && p.status !== 'CANCELADO' ? `<div class="acoes"><button class="botao" data-a="receber" data-p="${p.id}">Lançar recebimento</button><button class="botao" data-a="gasto" data-p="${p.id}">Lançar gasto</button></div>` : ''}
  <div class="grade">${s.etapas}${s.pecas}${s.contrato}
  ${m ? `<section class="cartao"><div class="linha"><h2>Dinheiro</h2>${s.valor}</div>
    ${s.contas}
    ${s.parcelas}
    ${s.recebimentos}
    ${s.gastos}</section>` : s.semDinheiro}
  ${s.pagina}</div>
  ${s.registros('Registros')}
  ${ed ? `<div class="acoes">${acoesProjeto(p)}</div>` : ''}`;
}
const linkFicha = p => p.clienteId ? `<a href="#cliente/${p.clienteId}">${esc(p.cliente)}</a>` : esc(p.cliente);
const zap = p => `<a href="https://wa.me/${p.telefone.length <= 11 ? '55' : ''}${esc(p.telefone)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`;
const acoesProjeto = p => `<button class="botao" data-a="editar" data-p="${p.id}">Editar projeto</button>${p.status === 'CANCELADO' ? `<button class="botao" data-a="status" data-v="ATIVO" data-p="${p.id}">Reativar projeto</button>` : p.status === 'ATIVO' ? `<button class="botao ruim" data-a="status" data-v="CANCELADO" data-p="${p.id}">Cancelar projeto</button>` : ''}`;
const medidas = x => [x.largura, x.altura, x.profundidade].some(Boolean) ? [x.largura, x.altura, x.profundidade].map(v => v || '?').join(' × ') + ' mm' : '';
function secaoPecas(p) {
  const l = p.pecas ?? [], bt = x => `<button class="icone" data-a="peca" data-p="${p.id}" data-x="${x.id}" aria-label="Mudar ${esc(x.nome)}">${ic('editar')}</button><button class="icone" data-a="apagar-peca" data-p="${p.id}" data-x="${x.id}" aria-label="Apagar ${esc(x.nome)}">${ic('lixo')}</button>`;
  const corpo = !l.length ? '<p class="mudo">Nenhuma medida anotada.</p>' : largo.matches
    ? tabela(['Móvel', 'Peça', ['Qtd.', 'num'], ['Largura', 'num'], ['Altura', 'num'], ['Prof.', 'num'], ''], l.map(x => `<tr><td>${esc(x.movel) || '<span class="mudo">Sem móvel</span>'}</td><td>${esc(x.nome)}${x.obs ? `<small>${esc(x.obs)}</small>` : ''}</td><td class="num">${x.qtd}</td>${[x.largura, x.altura, x.profundidade].map(v => `<td class="num">${v || ''}</td>`).join('')}<td class="fim">${bt(x)}</td></tr>`))
    : `<ul class="lista">${l.map(x => `<li><div class="corpo">${x.qtd} × ${esc(x.nome)}<small>${[esc(x.movel), medidas(x), esc(x.obs)].filter(Boolean).join(', ')}</small></div>${bt(x)}</li>`).join('')}</ul>`;
  return `<section class="cartao"><div class="linha"><h2>Medidas e peças</h2><button class="botao" data-a="peca" data-p="${p.id}">Nova medida</button></div>${corpo}${l.length && largo.matches ? '<p class="mudo">Medidas em milímetros.</p>' : ''}</section>`;
}

// ---------- computador ----------
const curta = () => { const v = pegar('lateral'); return v ? v === 'curta' : !medio.matches; };
const estadoRede = () => `<i class="${fora ? 'fora' : ''}"></i><span>${fora ? 'Modo Offline — salvo localmente' : 'Online'}</span>`;
function lateral(ativa) {
  const item = ([k, r]) => `<a href="#${k}" title="${r}" ${k === ativa ? 'aria-current="page"' : ''}>${ic(k)}<span>${r}</span>${k === 'mais' && D.pendentes ? `<b aria-label="${D.pendentes} pendentes">${D.pendentes}</b>` : ''}</a>`;
  const escuro = document.documentElement.dataset.tema === 'escuro', rot = curta() ? 'Abrir o menu' : 'Recolher o menu';
  return `<aside class="lateral"><div class="logo"><img src="/icone.svg" alt=""><strong>Marcenaria Cardoso</strong><button class="icone" data-a="lateral" aria-label="${rot}" title="${rot}" aria-expanded="${!curta()}">${ic('lateral')}</button></div>
  <nav aria-label="Principal">${[['projetos', 'Projetos'], ['orcamentos', 'Orçamentos'], ['clientes', 'Clientes'], ['galeria', 'Galeria'], ...D.mes ? [['materiais', 'Materiais']] : []].map(item).join('')}<hr>${ABAS.filter(([k]) => !['projetos', 'galeria'].includes(k) && (k !== 'mes' || D.mes)).map(item).join('')}</nav>
  <footer><button data-a="tema" title="Trocar entre claro e escuro">${ic(escuro ? 'sol' : 'lua')}<span>${escuro ? 'Tema claro' : 'Tema escuro'}</span></button><p class="quem">${esc(D.eu.nome)}</p><p id="estado" role="status" title="Sem internet, você vê a última cópia guardada neste aparelho. Para gravar, espere a conexão voltar.">${estadoRede()}</p></footer></aside>`;
}
/** Tabela densa. Cada coluna é um texto ou [texto, classe, chave de ordenação]. */
const tabela = (cols, linhas) => `<div class="tabela"><table><thead><tr>${cols.map(c => { const [t, k = '', o] = [].concat(c), v = o && ordem.k === o; return `<th scope="col" class="${k}" ${v ? `aria-sort="${ordem.desce ? 'descending' : 'ascending'}"` : ''}>${o ? `<button data-a="ordenar" data-v="${o}">${t}<i aria-hidden="true">${v ? ordem.desce ? '↓' : '↑' : ''}</i></button>` : t || '<span class="so-leitor">Ações</span>'}</th>`; }).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;
const FASES = [['Contrato', 3, 3], ['Medição e projeto', 4, 4], ['Material', 5, 5], ['Produção', 6, 8], ['Instalação', 9, 10], ['Pós-venda', 11, 11]];
const preco = p => p.valor ? reais(p.valor) : '<span class="etiqueta alerta">Falta o orçamento</span>';
function projetosMesa() {
  const colunas = pegar('visao') === 'colunas', ve = !!D.mes, n = p => etapaAtual(p)?.ordem ?? ETAPAS.length + 1;
  const chave = { cliente: p => p.cliente, nome: p => p.nome, etapa: n, prazo: p => p.previsao, valor: p => p.valor ?? 0, status: p => p.atrasada ? 0 : p.passouPrazo ? 1 : 2 }[ordem.k];
  const l = D.projetos.filter(p => p.aprovado).sort((a, b) => { const x = chave(a), y = chave(b); return (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y) * (ordem.desce ? -1 : 1) || a.previsao.localeCompare(b.previsao); });
  const abertos = l.filter(p => p.status === 'ATIVO'), fim = l.filter(p => p.status !== 'ATIVO');
  const linha = p => `<tr data-a="ir" data-v="projeto/${p.id}"><td>${esc(p.cliente)}</td><td><a href="#projeto/${p.id}">${esc(p.nome)}</a></td><td>${p.etapaAtual ? `<span class="passo">${lugar(p, etapaAtual(p))}/${p.etapas.length}</span> ${ETAPAS[n(p) - 1][0]}` : 'Todas prontas'}</td><td class="num">${dia(p.previsao)}</td>${ve ? `<td class="num">${preco(p)}</td>` : ''}<td>${situacao(p)}</td></tr>`;
  const lista = x => tabela([['Cliente', '', 'cliente'], ['Ambiente/Móvel', '', 'nome'], ['Etapa', '', 'etapa'], ['Prazo', 'num', 'prazo'], ...ve ? [['Valor', 'num', 'valor']] : [], ['Status', '', 'status']], x.map(linha));
  const quadro = () => `<div class="quadro">${FASES.map(([t, a, b]) => { const x = abertos.filter(p => n(p) >= a && n(p) <= b); return `<section><h2>${t}<span class="mudo">${x.length}</span></h2>${x.map(p => `<a href="#projeto/${p.id}"><strong>${esc(p.nome)}</strong><span class="mudo">${esc(p.cliente)}</span>${a === b ? '' : `<span>${ETAPAS[n(p) - 1][0]}</span>`}<span class="linha"><span>${dia(p.previsao)}</span>${ve && p.valor ? `<span>${reais(p.valor)}</span>` : ''}</span><span>${situacao(p)}${ve && !p.valor ? ' ' + preco(p) : ''}</span></a>`).join('')}</section>`; }).join('')}</div>`;
  return `<div class="cab"><h1>Projetos</h1><div class="acoes"><div class="troca" role="group" aria-label="Forma de ver">${[['lista', 'Lista'], ['colunas', 'Colunas']].map(([k, t]) => `<button data-a="visao" data-v="${k}" aria-pressed="${colunas === (k === 'colunas')}">${t}</button>`).join('')}</div>${pode('projetos') ? '<button class="botao forte" data-a="novo">Novo projeto</button>' : ''}</div></div>
  ${D.conflitos.map(x => `<p class="nota">${esc(x.nomes)} disputam os mesmos dias a partir de ${dia(x.dia)}. Abra o que começa depois e refaça as datas.</p>`).join('')}
  ${!abertos.length ? '<section class="cartao"><p>Nenhum projeto aberto.</p></section>' : colunas ? quadro() : lista(abertos)}${fim.length ? `<h2>Encerrados</h2>${lista(fim)}` : ''}`;
}
/** O que aconteceu no projeto, do mais novo para o mais antigo. As anotações ficam na área principal. */
function historicoDe(p) {
  const l = [[diaSP(p.criadoEm), 'Projeto criado'], ...(p.propostas ?? []).flatMap(x => [[diaSP(x.em), `Orçamento de ${reais(x.valor)}`], x.resposta === 'MUDANCA' && [diaSP(x.respondidaEm), 'O cliente pediu mudança']].filter(Boolean)), ...p.etapas.flatMap(e => [e.iniciadaEm && e.ordem !== APROVACAO && e.iniciadaEm !== e.concluidaEm && [e.iniciadaEm, `Começou: ${ETAPAS[e.ordem - 1][0]}`], e.concluidaEm && [e.concluidaEm, `Pronta: ${ETAPAS[e.ordem - 1][0]}`]].filter(Boolean)),
    ...(p.recebimentos ?? []).map(r => [r.data, `Recebeu ${reais(r.valor)}`]), ...(p.listaGastos ?? []).map(g => [g.data, `Gasto: ${g.descricao}, ${reais(g.valor)}`]), ...(p.contratos ?? []).map(c => [diaSP(c.em), `Guardou ${c.nome}`])];
  return l.map((x, i) => [...x, i]).sort((a, b) => b[0].localeCompare(a[0]) || b[2] - a[2]);
}
function projetoMesa(p, s) {
  const m = p.dinheiro, ed = pode('projetos'), item = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
  return `<nav class="trilha" aria-label="Onde você está"><a href="#${p.aprovado ? 'projetos' : 'orcamentos'}">${p.aprovado ? 'Projetos' : 'Orçamentos'}</a><span aria-hidden="true">/</span><span>${esc(p.nome)}</span></nav>
  <div class="cab"><div class="titulo"><h1>${esc(p.nome)}</h1>${situacao(p)}</div><div class="acoes">${m && p.status !== 'CANCELADO' ? `<button class="botao" data-a="receber" data-p="${p.id}">Lançar recebimento</button><button class="botao" data-a="gasto" data-p="${p.id}">Lançar gasto</button>` : ''}${ed ? acoesProjeto(p) : ''}</div></div>
  ${s.nota}
  <div class="doze"><div class="principal">${s.pecas}<div class="par">${s.etapas}${s.registros('Anotações')}</div>
    <div class="par">${m ? `<section class="cartao">${s.recebimentos}</section><section class="cartao">${s.gastos}</section>` : s.semDinheiro}${s.contrato}${s.pagina}</div></div>
  <aside class="painel" aria-label="Resumo do projeto">${m ? `<section class="cartao"><div class="linha"><h2>Resumo financeiro</h2>${s.valor}</div>${s.contas}${s.parcelas}</section>` : ''}
    <section class="cartao"><h2>Cliente</h2><dl class="contas quebra">${item('Nome', linkFicha(p))}${item('Contato', p.telefone && zap(p))}${item('Endereço do cliente', esc(cliente(p.clienteId)?.endereco))}${item('Endereço da obra', esc(p.endereco))}${item('Prometido para', p.aprovado && dia(p.prometido))}${item('Data da pedra', p.pedraEm && dia(p.pedraEm))}</dl></section>
    <section class="cartao"><h2>Histórico</h2><ol class="historico">${historicoDe(p).map(([d, t]) => `<li><time datetime="${d}">${dia(d)}</time><span>${esc(t)}</span></li>`).join('')}</ol></section></aside></div>`;
}
const semValores = t => `<section class="cartao"><h1>${t}</h1><p>Seu acesso não mostra os valores. Peça a permissão ao administrador.</p></section>`;
function telaOrcamentos() {
  const ve = !!D.mes, l = D.projetos.filter(p => p.status !== 'CANCELADO' || !p.aprovado).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)), pendentes = l.filter(p => !p.aprovado);
  const abertos = pendentes.filter(p => p.status === 'ATIVO'), cancelados = pendentes.filter(p => p.status === 'CANCELADO');
  const topo = `<div class="cab"><h1>Orçamentos</h1>${pode('projetos') ? '<button class="botao forte" data-a="novo">Novo projeto</button>' : ''}</div><h2>Esperando aprovação</h2>`, vazio = '<section class="cartao"><p class="mudo">Nenhum orçamento esperando aprovação.</p></section>';
  if (!largo.matches) return `<div><a class="botao" href="#projetos">${ic('voltar')}Projetos</a></div>${topo}${abertos.length ? `<div class="grade dois">${abertos.map(cartaoProjeto).join('')}</div>` : vazio}${cancelados.length ? `<h2>Cancelados</h2><div class="grade dois">${cancelados.map(cartaoProjeto).join('')}</div>` : ''}`;
  const aprovados = ve ? l.filter(p => p.aprovado) : [], fechado = p => !!p.etapas[CONTRATO - 1].concluidaEm, semContrato = aprovados.filter(p => !fechado(p)), fechados = aprovados.filter(fechado);
  const nome = p => `<td>${esc(p.cliente)}</td><td><a href="#projeto/${p.id}">${esc(p.nome)}</a></td>`;
  const acao = p => `${emAprovacao(p) ? p.enviadoEm ? pode('projetos') ? `<button class="botao forte" data-a="concluir" data-p="${p.id}" data-e="${p.etapaAtual}">Cliente aprovou</button> ` : '' : ve ? `<button class="botao forte" data-a="enviar-orcamento" data-p="${p.id}">Enviar orçamento</button> ` : '' : ''}${ve ? `<button class="botao" data-a="valor" data-p="${p.id}">${p.valor ? 'Mudar valor' : 'Definir valor'}</button>` : ''}`;
  return `${topo}
  ${abertos.length ? tabela(['Cliente', 'Ambiente/Móvel', ['Criado em', 'num'], 'Situação', ...ve ? [['Valor', 'num']] : [], ''], abertos.map(p => `<tr>${nome(p)}<td class="num">${dia(diaSP(p.criadoEm))}</td><td>${p.enviadoEm ? 'Orçamento ' + espera(p) : emAprovacao(p) ? 'Falta enviar' : 'Em medidas e orçamento'}</td>${ve ? `<td class="num">${preco(p)}</td>` : ''}<td class="fim">${acao(p)}</td></tr>`)) : vazio}
  ${semContrato.length ? `<h2>Aprovados, esperando contrato</h2>${tabela(['Cliente', 'Ambiente/Móvel', ['Aprovado em', 'num'], ['Valor', 'num']], semContrato.map(p => `<tr>${nome(p)}<td class="num">${dia(p.etapas[APROVACAO - 1].concluidaEm)}</td><td class="num">${preco(p)}</td></tr>`))}` : ''}
  ${fechados.length ? `<h2>Fechados</h2>${tabela(['Cliente', 'Ambiente/Móvel', ['Fechado em', 'num'], ['Valor', 'num'], ['Falta receber', 'num']], fechados.map(p => `<tr>${nome(p)}<td class="num">${dia(p.etapas[CONTRATO - 1].concluidaEm)}</td><td class="num">${reais(p.valor)}</td><td class="num">${reais(p.dinheiro.aReceber)}</td></tr>`))}` : ''}
  ${cancelados.length ? `<h2>Cancelados</h2>${tabela(['Cliente', 'Ambiente/Móvel', ['Criado em', 'num']], cancelados.map(p => `<tr>${nome(p)}<td class="num">${dia(diaSP(p.criadoEm))}</td></tr>`))}` : ''}`;
}
const faltaCadastro = '<span class="etiqueta alerta">Completar cadastro</span>';
function telaClientes() {
  const l = clientesAZ(), de = c => D.projetos.filter(p => p.clienteId === c.id), falta = ps => reais(ps.filter(p => p.status !== 'CANCELADO' && p.aprovado).reduce((t, p) => t + p.dinheiro.aReceber, 0));
  const links = ps => ps.map(p => `<a href="#projeto/${p.id}">${esc(p.nome)}</a>`).join(', ') || '<span class="mudo">Nenhum</span>';
  return `${largo.matches ? '' : `<div><a class="botao" href="#projetos">${ic('voltar')}Projetos</a></div>`}
  <div class="cab"><h1>Clientes</h1>${pode('projetos') ? '<button class="botao forte" data-a="cliente">Cliente novo</button>' : ''}</div>
  ${!l.length ? '<section class="cartao"><p class="mudo">Nenhum cliente cadastrado.</p></section>' : largo.matches
    ? tabela(['Cliente', 'Contato', ...pode('projetos') ? ['Endereço do cliente'] : [], 'Projetos', ...D.mes ? [['Falta receber', 'num']] : []], l.map(c => { const ps = de(c); return `<tr><td><a href="#cliente/${c.id}">${esc(c.nome)}</a></td><td>${c.telefone ? zap(c) : '<span class="mudo">Sem telefone</span>'}</td>${pode('projetos') ? `<td>${esc(c.endereco) || '<span class="mudo">Sem endereço</span>'}</td>` : ''}<td>${links(ps)}</td>${D.mes ? `<td class="num">${falta(ps)}</td>` : ''}</tr>`; }))
    : `<section class="cartao"><ul class="lista">${l.map(c => `<li><div class="corpo"><a href="#cliente/${c.id}">${esc(c.nome)}</a><small>${plural(de(c).length, 'projeto', 'projetos')}</small></div>${incompleto(c) ? faltaCadastro : ''}</li>`).join('')}</ul></section>`}`;
}
function telaFicha(id) {
  const c = cliente(id); if (!c) return '<section class="cartao"><h1>Cliente não encontrado</h1><a href="#clientes">Ver todos</a></section>';
  const ed = pode('projetos'), ps = D.projetos.filter(p => p.clienteId === id).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)), item = (t, v) => `<div><dt>${t}</dt><dd>${v || '<span class="mudo">não informado</span>'}</dd></div>`;
  return `<div><a class="botao" href="#clientes">${ic('voltar')}Clientes</a></div>
  <div class="cab"><h1>${esc(c.nome)}</h1>${ed ? `<div class="acoes"><button class="botao" data-a="cliente" data-x="${c.id}">Editar cadastro</button><button class="botao forte" data-a="novo-projeto" data-x="${c.id}">Novo projeto</button></div>` : ''}</div>
  ${incompleto(c) ? '<p class="nota">Falta completar o cadastro deste cliente. Toque em Editar cadastro.</p>' : ''}
  <div class="grade dois"><section class="cartao"><h2>Cadastro</h2><dl class="contas quebra">${item('Telefone', c.telefone && `${esc(c.telefone)}<br>${zap(c)}`)}${ed ? item('Endereço do cliente', esc(c.endereco)) + (c.obs ? item('Observação', esc(c.obs)) : '') : ''}</dl></section>
  <section class="cartao"><h2>Projetos</h2>${ps.length ? `<ul class="lista">${ps.map(p => `<li><div class="corpo"><a href="#projeto/${p.id}">${esc(p.nome)}</a><small>${p.endereco ? 'Obra: ' + esc(p.endereco) : 'Sem endereço da obra'}</small></div>${situacao(p)}</li>`).join('')}</ul>` : '<p class="mudo">Nenhum projeto ainda.</p>'}</section></div>
  ${ed && !ps.length ? `<div class="acoes"><button class="botao ruim" data-a="apagar-cliente" data-x="${c.id}">Apagar cadastro</button></div>` : ''}`;
}
function telaMateriais() {
  if (!D.mes) return semValores('Materiais');
  const l = D.materiais ?? [];
  return `<div class="cab"><h1>Materiais</h1><button class="botao forte" data-a="gasto" data-v="MATERIAL">Lançar compra</button></div>
  ${l.length ? `<p class="mudo">${plural(l.length, 'compra', 'compras')}, ${reais(l.reduce((s, g) => s + g.valor, 0))} no total</p>${tabela(['Material', 'Projeto', ['Data', 'num'], ['Valor', 'num'], 'Nota'], l.map(g => { const p = projeto(g.projetoId); return `<tr><td>${esc(g.descricao)}</td><td>${p ? `<a href="#projeto/${p.id}">${esc(p.nome)}</a>` : '<span class="mudo">Gasto geral</span>'}</td><td class="num">${dia(g.data)}</td><td class="num">${reais(g.valor)}</td><td>${g.foto ? `<a href="${esc(rede.arquivo(g.foto))}" target="_blank" rel="noopener">Ver nota</a>` : '<span class="mudo">Sem nota</span>'}</td></tr>`; }))}` : '<section class="cartao"><p class="mudo">Nenhuma compra lançada. Os gastos do tipo Material aparecem aqui.</p></section>'}`;
}
/** Dias de cada parte. A parte que o projeto não tem vai escondida, com zero. */
const camposDias = (v = {}, tem = () => true) => `<div class="dupla">${[['medicao', 'Medição e projeto', 2, [4]], ['compra', 'Compra do material', 3, [5]], ['producao', 'Produção', 7, [6, 7, 8]], ['instalacao', 'Entrega e montagem', 3, [9]]].map(([n, r, d, etapas]) => !etapas.some(tem) ? `<input type="hidden" name="${n}" value="0">` : campo(n, r, { tipo: 'number', valor: v[n] || d, extra: 'min="1" max="120" required inputmode="numeric"' })).join('')}</div>`;
/** Os processos de um dia: o que foi feito, no passado, e o que está previsto, de hoje em diante. */
function processosDo(d) {
  const util = ![0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay());
  return D.projetos.filter(p => p.status !== 'CANCELADO').flatMap(p => p.etapas.filter(e => {
    const ini = e.iniciadaEm ?? e.concluidaEm;
    if (e.concluidaEm) return d === ini || d === e.concluidaEm || util && d > ini && d < e.concluidaEm;
    if (d < D.hoje) return !!ini && (d === ini || util && d > ini);
    return D.ocupacao?.some(o => o.projetoId === p.id && o.ordem === e.ordem && o.dias.includes(d));
  }).map(e => ({ p, e })));
}
const itensDoDia = (a, e) => a.map(x => `<li><span><span class="etiqueta ${x.ocupaDia ? 'alerta' : ''}">${TIPOS[x.tipo]}</span> ${x.hora ? esc(x.hora) + ' ' : ''}${esc(x.titulo)}</span><button class="icone" data-a="desmarcar" data-x="${x.id}" aria-label="Desmarcar ${esc(x.titulo)}">${ic('lixo')}</button></li>`).join('') + e.map(x => `<li><span><a href="#projeto/${x.p.id}">${esc(x.p.nome)}</a>: ${ETAPAS[x.e.ordem - 1][0].toLowerCase()}${x.e.concluidaEm ? ' <span class="etiqueta bom">Pronta</span>' : ''}</span></li>`).join('');
/** Mês inteiro em miniatura: o número diz quantas coisas há no dia; tocar mostra quais são. */
function cartaoCalendario() {
  const d = diaAgenda ?? D.hoje, ym = mesAgenda ?? d.slice(0, 7), primeiro = ym + '-01', l = [];
  for (let x = primeiro; x.startsWith(ym); x = maisDias(x, 1)) l.push(x);
  const celula = x => {
    const a = D.agenda.filter(y => y.data === x), e = processosDo(x), n = a.length + e.length, oficina = D.ocupacao?.some(o => o.oficina && o.dias.includes(x)) || a.some(y => y.ocupaDia);
    return `<button data-a="dia-agenda" data-v="${x}" aria-pressed="${x === d}" ${x === D.hoje ? 'aria-current="date"' : ''} class="${oficina && x >= D.hoje ? 'ocupado' : ''} ${x < D.hoje || D.semProducao.includes(x) ? 'fechado' : ''}" aria-label="${semana(x)}, ${dia(x)}, ${n ? plural(n, 'item', 'itens') : 'livre'}">${Number(x.slice(8))}<b>${n || ''}</b></button>`;
  };
  const a = D.agenda.filter(x => x.data === d), e = processosDo(d);
  return `<section class="cartao" id="agenda-mes"><div class="cal-topo"><button class="icone" data-a="mes-agenda" data-v="-1" aria-label="Mês anterior">${ic('voltar')}</button><h2 aria-live="polite">${mesTexto(ym)}</h2><button class="icone vira" data-a="mes-agenda" data-v="1" aria-label="Próximo mês">${ic('voltar')}</button></div>
    <div class="cal-dias conta" role="group" aria-label="Dias de ${mesTexto(ym)}">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${'<i></i>'.repeat(new Date(primeiro + 'T00:00:00Z').getUTCDay())}${l.map(celula).join('')}</div>
    <p class="cal-legenda"><span class="ocupado">Oficina ocupada</span><span class="numero-dia">Quantas coisas há no dia</span></p>
    <div class="do-dia" aria-live="polite"><div class="linha"><h2>${d === D.hoje ? 'Hoje' : semana(d)}, ${dia(d)}</h2><button class="botao" data-a="marcar" data-v="${d}">Marcar neste dia</button></div><ul>${itensDoDia(a, e) || `<li class="mudo">${d < D.hoje ? 'Nada registrado neste dia' : D.semProducao.includes(d) ? 'Sem produção neste dia' : 'Dia livre'}</li>`}</ul></div></section>`;
}
function telaAgenda() {
  const lista = Array.from({ length: 28 }, (_, i) => maisDias(D.hoje, i)).map(d => ({ d, e: processosDo(d).filter(x => !x.e.concluidaEm), a: D.agenda.filter(a => a.data === d) })).filter(x => x.e.length || x.a.length || x.d === D.hoje);
  return `<div class="cab"><h1>Agenda</h1><button class="botao forte" data-a="marcar">Marcar compromisso</button></div>
  <div class="grade dois">${cartaoCalendario()}
  <section class="cartao"><h2>Quando posso entregar?</h2><p class="mudo">Informe os dias úteis de cada parte. O cálculo respeita os projetos abertos, as folgas e os feriados nacionais.</p><form id="simular">${camposDias(simulado?.b)}<p class="erro" role="alert"></p><button class="botao forte" type="submit">Calcular a data</button></form>
  ${simulado ? `<div class="parei"><p>Pode prometer a partir de</p><strong class="numero">${semana(simulado.r.entrega)}, ${dia(simulado.r.entrega)}</strong><p class="mudo">Corte em ${dia(simulado.r.corte)} e instalação em ${dia(simulado.r.instalacao)}, se o contrato fechar hoje.</p></div>` : ''}</section>
  <section class="cartao"><h2>Próximas quatro semanas</h2><div>${lista.map(x => `<div class="dia ${x.d === D.hoje ? 'hoje' : ''}"><time datetime="${x.d}">${dia(x.d)}<small>${x.d === D.hoje ? 'hoje' : semana(x.d)}</small></time><ul>${itensDoDia(x.a, x.e) || `<li class="mudo">${D.semProducao.includes(x.d) ? 'Sem produção neste dia' : 'Dia livre'}</li>`}</ul></div>`).join('')}</div></section></div>`;
}
const mesTexto = ym => `${MESES[ym.slice(5) - 1]} de ${ym.slice(0, 4)}`;
const outroMes = (ym, q) => { const d = new Date(Date.UTC(ym.slice(0, 4), ym.slice(5) - 1 + q, 1)); return d.toISOString().slice(0, 7); };
const barra = (v, t, al) => `<div class="barra ${al ? 'alerta' : ''}" role="img" aria-label="${t ? Math.round(v / t * 100) : 0}%"><i data-w="${t ? Math.max(0, Math.min(100, v / t * 100)) : 0}"></i></div>`;
function telaMes() {
  const m = D.mes; if (!m) return '<section class="cartao"><h1>Mês</h1><p>Seu acesso não mostra os valores. Peça a permissão ao administrador.</p></section>';
  const c = D.config, areceber = D.projetos.filter(p => p.status === 'ATIVO' && p.aprovado).flatMap(p => p.parcelas.filter(x => !x.pagoEm && x.valor).map(x => ({ p, x, quando: p.etapas.find(e => e.ordem === x.etapa).fim }))).sort((a, b) => a.quando.localeCompare(b.quando));
  return `<div class="cab"><h1>${mesTexto(m.ym)}</h1><div class="acoes"><button class="botao forte" data-a="receber">Lançar recebimento</button><button class="botao" data-a="mes" data-v="${outroMes(m.ym, -1)}">Mês anterior</button>${m.ym < D.hoje.slice(0, 7) ? `<button class="botao" data-a="mes" data-v="${outroMes(m.ym, 1)}">Próximo mês</button>` : ''}</div></div>
  <div class="grade tres"><section class="cartao"><h2>Recebido</h2><p class="numero">${reais(m.recebido)}</p>${c.meta ? barra(m.recebido, c.meta) + `<p class="mudo">${m.recebido >= c.meta ? 'Meta alcançada' : `Faltam ${reais(c.meta - m.recebido)} para a meta de ${reais(c.meta)}`}</p>` : '<p class="mudo">Defina a meta do mês em Mais, Ajustes.</p>'}</section>
  <section class="cartao"><h2>Retirada para a casa</h2><p class="numero">${reais(m.retirada)}</p>${c.custoMensal ? barra(m.retirada, c.custoMensal, m.retirada > c.custoMensal) + `<p class="mudo">${m.retirada > c.custoMensal ? `Passou ${reais(m.retirada - c.custoMensal)} do combinado` : `Combinado: ${reais(c.custoMensal)}`}</p>` : '<p class="mudo">Defina o valor combinado nos ajustes.</p>'}</section>
  <section class="cartao"><h2>Em caixa hoje</h2><p class="numero ${m.caixa < 0 ? 'negativo' : ''}">${reais(m.caixa)}</p><p class="mudo">Outros gastos do mês: ${reais(m.gastos)}</p></section></div>
  <div class="grade dois"><section class="cartao"><h2>Ainda a receber</h2>${areceber.length ? `<ul class="lista">${areceber.map(({ p, x, quando: q }) => `<li><div class="corpo"><a href="#projeto/${p.id}">${esc(p.nome)}</a><small>${esc(x.nome)}, previsto para ${dia(q)}</small></div><span class="valor">${reais(x.valor - x.recebido)}</span></li>`).join('')}</ul>` : '<p class="mudo">Nenhuma parcela aberta.</p>'}</section>
  <section class="cartao"><h2>Teto do MEI em ${m.mei.ano}</h2>${barra(m.mei.total, m.mei.teto, m.mei.alerta)}<p>${reais(m.mei.total)} de ${reais(m.mei.teto)}</p>${m.mei.alerta ? '<p class="nota">Chegou ao ponto de aviso. Fale com o contador antes de fechar o próximo contrato.</p>' : ''}<p class="mudo">Soma o que foi recebido no ano. Confirme com o contador o valor oficial.</p></section></div>
  <section class="cartao"><div class="cab"><h2>Lançamentos</h2><div class="acoes"><button class="botao" data-a="gasto">Lançar gasto</button>${D.demo ? '' : `<a class="botao" href="/api/planilha?mes=${m.ym}" download>Baixar planilha</a>`}</div></div>${m.lancamentos.length ? `<ul class="lista">${m.lancamentos.map(l => `<li><div class="corpo">${esc(l.nome)}<small>${dia(l.data)}, ${l.tipo === 'ENTRADA' ? 'recebimento' : GASTOS[l.tipo].toLowerCase()}${l.projeto ? ', ' + esc(l.projeto) : ''}</small></div><span class="valor ${l.valor > 0 ? 'entra' : ''}">${reais(l.valor)}</span>${l.id ? `<button class="icone" data-a="apagar-gasto" data-x="${l.id}" aria-label="Apagar ${esc(l.nome)}">${ic('lixo')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="mudo">Nada lançado neste mês.</p>'}</section>`;
}
function telaMais() {
  const adm = D.eu.papel === 'ADMIN';
  return `<h1>Mais</h1><div class="grade dois"><section class="cartao"><h2>${esc(D.eu.nome)}</h2><p class="mudo">${esc(D.eu.email)}</p><div class="acoes"><button class="botao" data-a="trocar-senha">Trocar senha</button><button class="botao" data-a="sair">Sair</button></div></section>
  <section class="cartao"><h2>Ajuda</h2><div class="acoes"><a class="botao" href="#manual">Como usar</a><a class="botao" href="#novidades">Novidades</a></div></section>
  ${adm ? `<section class="cartao"><div class="linha"><h2>Ajustes da oficina</h2><button class="botao" data-a="ajustes">Mudar</button></div><dl class="contas"><div><dt>Meta do mês</dt><dd>${reais(D.config.meta)}</dd></div><div><dt>Retirada combinada</dt><dd>${reais(D.config.custoMensal)}</dd></div><div><dt>WhatsApp</dt><dd>${esc(D.config.whatsapp) || 'não informado'}</dd></div></dl></section>
  <section class="cartao"><h2>Usuários</h2>${usuarios ? `<ul class="lista">${usuarios.map(u => `<li><div class="corpo">${esc(u.nome)}<small>${esc(u.email)}</small><span class="etiqueta ${u.status === 'PENDENTE' ? 'alerta' : u.status === 'ATIVO' ? '' : 'ruim'}">${u.status === 'PENDENTE' ? 'Espera aprovação' : u.status === 'BLOQUEADO' ? 'Bloqueado' : u.papel === 'ADMIN' ? 'Administrador' : 'Marceneiro'}</span>${u.pediuSenha ? ' <span class="etiqueta alerta">Esqueceu a senha</span>' : ''}</div><button class="botao" data-a="usuario" data-x="${u.id}">Abrir</button></li>`).join('')}</ul>` : '<p class="mudo">Abrindo a lista</p>'}</section>
  ${D.reportes.length ? `<section class="cartao"><h2>Erros e sugestões</h2><ul class="lista">${D.reportes.map(r => `<li><div class="corpo">${esc(r.texto)}<small>${esc(r.por)}, ${quando(r.em)}</small></div></li>`).join('')}</ul></section>` : ''}
  <section class="cartao"><h2>Quem fez o quê</h2>${D.historico.length ? `<ul class="lista">${D.historico.slice(0, 20).map(h => `<li><div class="corpo">${esc(h.oque)}<small>${esc(h.por)}, ${quando(h.em)}</small></div></li>`).join('')}</ul>` : '<p class="mudo">Nenhuma mudança ainda.</p>'}</section>` : ''}</div>`;
}
const telaNovidades = () => `<h1>Novidades</h1>${NOVIDADES.map(([v, t, l]) => `<section class="cartao manual"><h2>v${v}: ${t}</h2><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}`;
const telaManual = () => `<h1>Como usar</h1><section class="cartao manual"><h2>Para quem está na oficina</h2><ol><li>Abra em Hoje. A tarefa do dia aparece em letras grandes.</li><li>Toque em Começar quando for trabalhar nela.</li><li>Vai parar no meio? Toque em Onde parei e deixe foto, áudio ou uma frase com a próxima coisa a fazer.</li><li>Acabou? Toque em Terminei esta etapa e, se quiser, deixe uma observação e uma foto. A próxima aparece sozinha.</li></ol></section>
  <section class="cartao manual"><h2>Para quem cuida da agenda</h2><ol><li>Antes de prometer um prazo, use Agenda, Quando posso entregar?</li><li>Em Agenda, toque em um dia do calendário para ver os processos dele.</li><li>Em Novo projeto, escolha o cliente. Se ele não estiver na lista, toque em Cliente novo e faça o cadastro.</li><li>O endereço do cliente fica na ficha dele. O endereço da obra fica no projeto.</li><li>Crie o projeto e, se já souber, coloque o valor. Ele fica em Orçamentos, sem data. As parcelas de 50%, 30% e 20% saem prontas.</li><li>Escolha o modelo de etapas: um painel não tem pré-montagem nem acabamento depois da pedra. Para mudar, toque em Escolher etapas dentro do projeto.</li><li>Tirou as medidas grossas e definiu o valor? Termine a etapa e toque em Enviar orçamento. A mensagem do WhatsApp vai pronta, e você pode mudar o texto.</li><li>O cliente respondeu? Toque em Cliente aprovou ou em Pediu mudança. Ao aprovar, escolha a data de início e os dias de cada parte: o calendário mostra quando a oficina já está ocupada. Só então o contrato abre.</li><li>Contrato assinado? No projeto, toque em Enviar contrato e escolha o PDF ou as fotos das páginas.</li><li>Tirou as medidas? No projeto, toque em Nova medida e anote cada peça, em milímetros.</li><li>Marque folgas e diárias fora na agenda. Elas saem da conta dos dias livres.</li><li>Se o trabalho atrasar, abra o projeto e toque em Refazer datas a partir de hoje.</li></ol></section>
  <section class="cartao manual"><h2>Dinheiro</h2><ul><li>Entrou dinheiro? Toque em Lançar recebimento, no projeto ou em Mês. Pode ser só uma parte da parcela.</li><li>Lance os gastos no projeto, com a foto da nota.</li><li>O dinheiro que vai para a casa entra em Mês, Lançar gasto, Retirada para a casa.</li><li>Um dia conta como trabalhado quando alguém começa, registra ou termina uma etapa.</li></ul></section>
  <section class="cartao manual"><h2>Galeria</h2><ul><li>Toda foto guardada no aplicativo aparece na Galeria.</li><li>Pesquise pelo que aparece nela, pelo projeto, pelo cliente ou pela etapa.</li><li>Trabalho antigo? Toque em Adicionar fotos e dê um nome ao trabalho.</li><li>Abra a foto para mudar a descrição e as palavras de busca.</li></ul></section>
  <section class="cartao manual"><h2>Página do cliente</h2><p>No projeto, ligue a página e envie o link. O cliente vê as etapas, a previsão (depois que ele aprovar) e só as fotos que você liberar.</p></section>`;

// ---------- galeria ----------
const ORIGENS = { REGISTRO: 'Foto do trabalho', GALERIA: 'Foto do trabalho', NOTA: 'Nota de gasto', CONTRATO: 'Contrato' };
const deTrabalho = f => f.origem === 'REGISTRO' || f.origem === 'GALERIA';
const nomeFoto = f => projeto(f.projetoId)?.nome || f.trabalho || (f.origem === 'NOTA' ? 'Gasto geral' : 'Sem projeto');
const diaFoto = f => { const d = f.em.length === 10 ? f.em : diaSP(f.em); return `${dia(d)} de ${d.slice(0, 4)}`; };
const altFoto = f => f.descricao || [ORIGENS[f.origem], nomeFoto(f), ...f.marcas.slice(0, 4)].join(', ');
/** O que a busca lê em cada foto, com o peso de cada parte. */
const camposFoto = f => { const p = projeto(f.projetoId); return [[f.marcas.join(' '), 4], [f.descricao, 3], [nomeFoto(f), 3], [f.texto, 2], [p?.cliente, 2], [f.ordem ? ETAPAS[f.ordem - 1][0] : '', 1], [ORIGENS[f.origem], 1], [diaFoto(f), 1], [MESES[(f.em.length === 10 ? f.em : diaSP(f.em)).slice(5, 7) - 1], 1]]; };
async function buscarFotos() {
  try { fotos = (await rede.pedir('galeria')).map(f => ({ ...f, campos: camposFoto(f) })); erroFotos = ''; }
  catch (e) { if (e.status === 401) return carregar(); erroFotos = e.message; }
  mostrarFotos();
}
const mostrarFotos = () => { const a = $('#achadas'); if (a) a.innerHTML = achadas(); };
const quadroFotos = l => `<div class="fotos">${l.map(f => `<button data-a="foto" data-x="${esc(f.arquivo)}"><img src="${esc(rede.arquivo(f.arquivo))}" alt="${esc(altFoto(f))}" loading="lazy"><span>${esc(nomeFoto(f))}</span><small>${deTrabalho(f) ? diaFoto(f) : ORIGENS[f.origem]}</small></button>`).join('')}</div>`;
function telaGaleria() {
  const p = projeto(filtro.projeto);
  return `<div class="cab"><h1>Galeria</h1><button class="botao forte" data-a="add-fotos" data-p="${p?.id ?? ''}">Adicionar fotos</button></div>
  <div class="filtros"><label class="campo"><span class="so-leitor">Pesquisar nas fotos</span><input type="search" id="busca-fotos" value="${esc(filtro.q)}" placeholder="Pesquisar: cozinha, ripado, painel de TV" autocomplete="off" enterkeyhint="search"></label>
    <div class="troca" role="group" aria-label="Forma de ver">${[['fotos', 'Fotos'], ['projetos', 'Por projeto']].map(([k, t]) => `<button data-a="modo-fotos" data-v="${k}" aria-pressed="${filtro.modo === k}">${t}</button>`).join('')}</div>
    ${pode('dinheiro') ? `<div class="troca" role="group" aria-label="Tipo de imagem">${[['TRABALHO', 'Trabalhos'], ['NOTA', 'Notas'], ['CONTRATO', 'Contratos'], ['', 'Todas']].map(([k, t]) => `<button data-a="tipo-fotos" data-v="${k}" aria-pressed="${filtro.tipo === k}">${t}</button>`).join('')}</div>` : ''}</div>
  ${p ? `<p>Só fotos de <a href="#projeto/${p.id}">${esc(p.nome)}</a>. <a href="#galeria">Ver todas</a></p>` : ''}
  <div id="achadas" class="grade">${achadas()}</div>`;
}
function achadas() {
  if (!fotos) return `<p class="${erroFotos ? 'erro' : 'mudo'}">${esc(erroFotos) || 'Abrindo as fotos'}</p>`;
  const doTipo = f => !filtro.tipo || (filtro.tipo === 'TRABALHO' ? deTrabalho(f) : f.origem === filtro.tipo);
  const base = filtro.projeto ? fotos.filter(f => f.projetoId === filtro.projeto) : fotos, todas = procurar(base, filtro.q), l = todas.filter(doTipo), fora = todas.length - l.length;
  const outras = filtro.q.trim() && fora ? `<p>${plural(fora, 'outra imagem combina', 'outras imagens combinam')} com a pesquisa em outro tipo. <button class="botao" data-a="tipo-fotos" data-v="">Ver todas</button></p>` : '';
  const aviso = erroFotos ? `<p class="nota">${esc(erroFotos)}</p>` : '';
  if (!l.length) return `${aviso}<section class="cartao vazio"><h2>${filtro.q.trim() ? 'Nenhuma foto encontrada' : 'Nenhuma foto aqui'}</h2><p>${filtro.q.trim() ? 'Tente uma palavra só, como o ambiente, o móvel ou a cor.' : 'As fotos que você guardar no aplicativo aparecem aqui.'}</p></section>${outras}`;
  const conta = new Map(); for (const f of l) for (const m of f.marcas) conta.set(m, (conta.get(m) ?? 0) + 1);
  const chips = [...conta].filter(([m, n]) => n < l.length || !filtro.q).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const topo = `${aviso}${chips.length ? `<div class="chips" role="group" aria-label="Palavras mais usadas">${chips.map(([m, n]) => `<button data-a="marca-foto" data-v="${esc(m)}">${esc(m)} <span class="mudo">${n}</span></button>`).join('')}</div>` : ''}<p class="mudo" role="status">${plural(l.length, 'imagem', 'imagens')}</p>`;
  if (filtro.modo === 'projetos') {
    const g = new Map(); for (const f of l) { const k = f.projetoId ?? '/' + (f.trabalho ?? ''); g.set(k, [...g.get(k) ?? [], f]); }
    return `${topo}${[...g.values()].map(x => `<section class="cartao"><div class="linha"><h2>${projeto(x[0].projetoId) ? `<a href="#projeto/${x[0].projetoId}">${esc(nomeFoto(x[0]))}</a>` : esc(nomeFoto(x[0]))}</h2><span class="mudo">${plural(x.length, 'imagem', 'imagens')}</span></div>${quadroFotos(x)}</section>`).join('')}${outras}`;
  }
  return `${topo}${quadroFotos(l.slice(0, filtro.max))}${l.length > filtro.max ? '<button class="botao" data-a="mais-fotos">Mostrar mais</button>' : ''}${outras}`;
}
app.addEventListener('input', ev => { if (ev.target.id === 'busca-fotos') { filtro.q = ev.target.value; filtro.max = 48; mostrarFotos(); } });
function pesquisar(q) { filtro = { ...filtro, q, max: 48 }; const c = $('#busca-fotos'); if (c) { c.value = q; mostrarFotos(); } }
function folhaFoto(f) {
  const p = projeto(f.projetoId), l = parecidas(f, fotos.filter(deTrabalho)), item = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
  abrir(nomeFoto(f), `<a href="${esc(rede.arquivo(f.arquivo))}" target="_blank" rel="noopener"><img class="foto-grande" src="${esc(rede.arquivo(f.arquivo))}" alt="${esc(altFoto(f))}"></a>
    ${f.descricao ? `<p>${esc(f.descricao)}</p>` : ''}
    ${f.marcas.length ? `<div class="chips" role="group" aria-label="O que aparece na foto">${f.marcas.map(m => `<button data-a="marca-foto" data-v="${esc(m)}" data-so="1">${esc(m)}</button>`).join('')}</div>` : '<p class="mudo">Esta foto ainda não tem descrição.</p>'}
    <dl class="contas quebra">${item('Projeto', p && `<a href="#projeto/${p.id}">${esc(p.nome)}</a>`)}${item('Cliente', esc(p?.cliente))}${item('Tipo', ORIGENS[f.origem])}${item('Etapa', f.ordem && ETAPAS[f.ordem - 1][0])}${item('Anotação', esc(f.texto))}${item('Guardada em', diaFoto(f))}${item('Por', esc(f.por))}</dl>
    <div class="acoes"><button class="botao forte" data-a="editar-foto" data-x="${esc(f.arquivo)}">Mudar informações</button>${f.origem === 'GALERIA' && pode('projetos') ? `<button class="botao ruim" data-a="apagar-foto" data-x="${f.id}">Apagar</button>` : ''}</div>
    ${l.length ? `<h2>Fotos parecidas</h2>${quadroFotos(l)}` : ''}`);
}

// ---------- desenho ----------
const ABAS = [['hoje', 'Hoje'], ['projetos', 'Projetos'], ['galeria', 'Galeria'], ['agenda', 'Agenda'], ['mes', 'Mês'], ['mais', 'Mais']];
let telaAnterior = '';
function desenhar() {
  const [nome = 'hoje', arg] = location.hash.slice(1).split('/'), t = { hoje: telaHoje, projetos: telaProjetos, projeto: () => telaProjeto(arg), galeria: telaGaleria, orcamentos: telaOrcamentos, clientes: telaClientes, cliente: () => telaFicha(arg), materiais: telaMateriais, agenda: telaAgenda, mes: telaMes, mais: telaMais, novidades: telaNovidades, manual: telaManual }[nome || 'hoje'] ?? telaHoje;
  const ativa = nome === 'projeto' && largo.matches && projeto(arg)?.aprovado === false ? 'orcamentos' : nome === 'projeto' || !largo.matches && ['orcamentos', 'clientes', 'cliente', 'materiais'].includes(nome) ? 'projetos' : nome === 'cliente' ? 'clientes' : ['novidades', 'manual'].includes(nome) ? 'mais' : nome || 'hoje', mudou = telaAnterior !== location.hash, y = scrollY, yPainel = $('.painel')?.scrollTop ?? 0, mesa = largo.matches;
  document.body.classList.toggle('mesa', mesa); document.body.classList.toggle('curta', mesa && curta());
  app.innerHTML = mesa ? `${lateral(ativa)}<main class="tela ${['projetos', 'projeto', 'orcamentos', 'clientes', 'materiais', 'galeria'].includes(nome) ? 'larga' : ''}">${t()}${rodape()}</main>` : `<header class="topo"><strong>${esc(D.config.oficina)}</strong><span class="quem">${esc(D.eu.nome)}</span><button class="icone" data-a="tema" aria-label="Trocar entre claro e escuro">${ic(document.documentElement.dataset.tema === 'escuro' ? 'sol' : 'lua')}</button></header>
  <nav class="abas" aria-label="Principal">${ABAS.filter(([k]) => k !== 'mes' || D.mes).map(([k, r]) => `<a href="#${k}" ${k === ativa ? 'aria-current="page"' : ''}>${ic(k)}<span>${r}</span>${k === 'mais' && D.pendentes ? `<b aria-label="${D.pendentes} pendentes">${D.pendentes}</b>` : ''}</a>`).join('')}</nav><main class="tela">${t()}${rodape()}</main>`;
  if (!mudou) { $('main').style.animation = 'none'; scrollTo(0, y); const l = $('.painel'); if (l) l.scrollTop = yPainel; } else scrollTo(0, 0);
  telaAnterior = location.hash; app.querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
  if (nome === 'galeria') buscarFotos();
  document.title = `${$('main h1')?.textContent ?? 'Oficina'} | ${D.config.oficina}`;
  if (ativa === 'mais' && nome === 'mais' && D.eu.papel === 'ADMIN' && !usuarios) rede.pedir('usuarios').then(l => { usuarios = l; if (location.hash === '#mais') desenhar(); }).catch(() => {});
}
for (const q of [largo, medio]) q.addEventListener('change', () => { if (D && $('main.tela')) desenhar(); });
// Troca de tela fecha a folha aberta; `irE` abre a próxima só depois disso.
let aoChegar = null;
const irE = (tela, f) => { if (location.hash === '#' + tela) f(); else { aoChegar = f; location.hash = tela; } };
addEventListener('hashchange', () => { if (!D) return; fechar(); usuarios = null; const [t, p = ''] = location.hash.slice(1).split('/'); if (t === 'galeria') filtro = { ...filtro, projeto: p, modo: p ? 'fotos' : filtro.modo, max: 48 }; desenhar(); aoChegar?.(); aoChegar = null; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && D && !folha.open) carregar(); });

function moldura(html) { document.body.classList.remove('mesa', 'curta'); app.innerHTML = `<div class="entrada"><p class="marca-app"><img src="/icone.svg" alt="">Marcenaria Cardoso</p>${html}${`<footer class="rodape"><p>Desenvolvido por __AUTOR__ · v${VERSAO}</p><p>© __ANO__ Marcenaria Cardoso. Todos os direitos reservados.</p></footer>`}</div>`; }
function formEntrada(f) { const form = $('form', app); form.onsubmit = async ev => { ev.preventDefault(); const b = $('[type=submit]', form); b.disabled = true; $('.erro', form).textContent = ''; try { await f(Object.fromEntries(new FormData(form))); } catch (e) { const x = $('.erro', form); if (x) x.textContent = e.message; } finally { b.disabled = false; } }; }
function telaEntrar(nota = '') {
  const m = modoEntrada, email = campo('email', 'E-mail', { tipo: 'email', extra: 'required autocomplete="username"' }), senha = a => campo('senha', 'Senha', { tipo: 'password', dica: a === 'new-password' ? 'Pelo menos 8 caracteres' : '', extra: `required autocomplete="${a}"` });
  const f = { entrar: ['Entrar', email + senha('current-password'), 'Entrar'], cadastro: ['Pedir acesso', campo('nome', 'Seu nome', { extra: 'required maxlength="60" autocomplete="name"' }) + email + senha('new-password'), 'Enviar pedido'], esqueci: ['Esqueci a senha', '<p class="mudo">O administrador recebe o aviso e passa uma senha provisória para você.</p>' + email, 'Avisar o administrador'] }[m];
  moldura(`<section class="cartao"><h1>${f[0]}</h1>${nota ? `<p class="nota bom">${esc(nota)}</p>` : ''}<form>${f[1]}${pe(f[2])}</form><div class="links">${m === 'entrar' ? '<button data-a="modo" data-v="cadastro">Pedir acesso</button><button data-a="modo" data-v="esqueci">Esqueci a senha</button>' : '<button data-a="modo" data-v="entrar">Voltar para entrar</button>'}</div></section>`);
  formEntrada(async v => { await rede.pedir(m, v); if (m === 'entrar') return carregar(); modoEntrada = 'entrar'; telaEntrar(m === 'cadastro' ? 'Pedido enviado. Assim que o administrador aprovar, você consegue entrar.' : 'Se o e-mail tiver conta, o administrador foi avisado.'); });
}
const camposSenha = campo('atual', 'Senha atual', { tipo: 'password', extra: 'required autocomplete="current-password"' }) + campo('nova', 'Senha nova', { tipo: 'password', dica: 'Pelo menos 8 caracteres', extra: 'required minlength="8" autocomplete="new-password"' });
function telaSenha() { moldura(`<section class="cartao"><h1>Crie a sua senha</h1><p class="mudo">A senha provisória serve só para este primeiro acesso.</p><form>${camposSenha}${pe('Salvar a senha')}</form></section>`); formEntrada(async v => { await rede.pedir('senha', v); await carregar(); }); }

// ---------- ações ----------
const linkCliente = p => rede.link ? rede.link(p) : `${location.origin}/p/${p.token}`;
const acoes = {
  fechar, tentar: carregar, modo: b => { modoEntrada = b.dataset.v; telaEntrar(); },
  tema: () => { const r = document.documentElement, t = r.dataset.tema === 'escuro' ? 'claro' : 'escuro'; r.dataset.tema = t; guardar('tema', t); desenhar(); },
  sair: async () => { await rede.pedir('sair', {}); for (const k of Object.keys(localStorage)) if (!['tema', 'lateral', 'visao'].includes(k)) guardar(k, null); D = usuarios = fotos = null; filtro = { ...filtro, q: '', projeto: '' }; location.hash = ''; modoEntrada = 'entrar'; await carregar(); },
  mes: async b => { mesVisto = b.dataset.v; await carregar(); },
  lateral: () => { guardar('lateral', curta() ? 'aberta' : 'curta'); desenhar(); $('.lateral [data-a=lateral]').focus(); },
  visao: b => { guardar('visao', b.dataset.v); desenhar(); $(`[data-a=visao][data-v=${b.dataset.v}]`).focus(); },
  ordenar: b => { const k = b.dataset.v; ordem = { k, desce: ordem.k === k && !ordem.desce }; desenhar(); $(`[data-a=ordenar][data-v=${k}]`).focus(); },
  ir: (b, ev) => { if (!ev.target.closest('a') && !String(getSelection())) location.hash = b.dataset.v; },
  peca: b => { const p = projeto(b.dataset.p), x = p.pecas?.find(y => y.id === b.dataset.x), mm = (n, r) => campo(n, r, { tipo: 'number', valor: x?.[n] || '', extra: 'min="0" max="20000" inputmode="numeric"' });
    abrir(x ? 'Mudar medida' : 'Nova medida', `<form><p class="mudo">${esc(p.nome)}</p>${campo('movel', 'Móvel ou ambiente (opcional)', { valor: x?.movel ?? p.pecas?.at(-1)?.movel, extra: 'maxlength="60" placeholder="Armário aéreo"' })}<div class="dupla">${campo('nome', 'Peça', { valor: x?.nome, extra: 'required maxlength="80" placeholder="Porta"' })}${campo('qtd', 'Quantidade', { tipo: 'number', valor: x?.qtd ?? 1, extra: 'min="1" max="999" required inputmode="numeric"' })}</div><p class="mudo">Medidas em milímetros:</p><div class="dupla tripla">${mm('largura', 'Largura')}${mm('altura', 'Altura')}${mm('profundidade', 'Profundidade')}</div>${campo('obs', 'Observação (opcional)', { valor: x?.obs, extra: 'maxlength="200"' })}${pe('Salvar medida')}</form>`, { enviar: v => enviar(`projetos/${p.id}/pecas${x ? '/' + x.id : ''}`, v, 'Medida salva') }); },
  'apagar-peca': async b => { if (await perguntar('Apagar esta medida?', 'A peça sai da lista do projeto.', 'Apagar', true)) await enviar(`projetos/${b.dataset.p}/pecas/${b.dataset.x}/apagar`, {}, 'Medida apagada'); },
  comecar: b => enviar(`projetos/${b.dataset.p}/etapas/${b.dataset.e}/comecar`, {}, 'Bom trabalho'),
  concluir: b => { const p = projeto(b.dataset.p), e = p.etapas.find(x => x.id === b.dataset.e), [nome, so] = ETAPAS[e.ordem - 1];
    if (e.ordem === APROVACAO) { const antes = p.etapas[CONTRATO - 1].inicio, inicio = antes > D.hoje ? antes : D.hoje; let escolheu = false; return abrir('Cliente aprovou', `<form><p><strong>${esc(p.nome)}</strong>${p.valor ? `<br>Valor aprovado: ${reais(p.valor)}` : ''}</p>${campoCalendario('inicio', 'Data de início', inicio)}<p class="mudo">Dias úteis de cada parte:</p>${camposDias(p.duracoes ?? undefined, o => p.etapas.some(x => x.ordem === o))}${campo('texto', 'Observação (opcional)', { tipo: 'area', dica: 'Como ele aprovou, ou o que ficou combinado. O cliente não vê.', extra: 'maxlength="1000"' })}${pe('Confirmar aprovação')}</form>`, {
      // O calendário já abre, e o dia precisa ser tocado: a data é uma escolha, não o padrão.
      depois: f => { ligarCalendario(f); f.addEventListener('click', ev => { if (ev.target.closest('[data-dia]')) escolheu = true; }, true); $('.cal-abrir', f).click(); },
      enviar: async v => { if (!escolheu) throw new Erro('Toque no dia em que o projeto começa.'); const r = await enviar(`projetos/${p.id}/etapas/${e.id}/concluir`, { texto: v.texto, inicio: v.inicio, medicao: Number(v.medicao), compra: Number(v.compra), producao: Number(v.producao), instalacao: v.instalacao }, 'Aprovado. Agora é o contrato.'); if (r) location.hash = 'projeto/' + p.id; return r; },
    }); }
    abrir('Concluir etapa', `<form><p><strong>${nome}</strong><br><span class="mudo">${esc(p.nome)}</span></p><p>Confira antes: ${so.toLowerCase()}.</p>${e.ordem === CONTRATO && p.contratos && !p.contratos.length ? '<p class="nota">O contrato assinado ainda não foi guardado neste projeto.</p>' : ''}${campo('texto', 'Observação (opcional)', { tipo: 'area', dica: 'O que sobrou, o que mudou, o que lembrar depois. O cliente não vê.', extra: 'maxlength="1000"' })}${campoFoto.replace('Foto', 'Foto (opcional)')}${pode('projetos') ? marca('cliente', 'Mostrar a foto na página do cliente') : ''}${pe('Concluir etapa')}</form>`, { rascunho: 'fim' + e.id, enviar: async v => enviar(`projetos/${p.id}/etapas/${e.id}/concluir`, { texto: v.texto, cliente: !!v.cliente, foto: await subirFoto(v.foto) }, 'Etapa concluída') }); },
  'enviar-orcamento': b => { const p = projeto(b.dataset.p), numero = p.telefone ? (p.telefone.length <= 11 ? '55' : '') + p.telefone : '';
    const mensagem = `Olá, ${p.cliente.split(' ')[0]}! Aqui é da ${D.config.oficina}.\n\nO orçamento inicial do projeto "${p.nome}" ficou em ${reais(p.valor)}, com as medidas que tiramos. A medição final é feita depois do contrato.\n\nPosso seguir com o projeto? Se quiser mudar alguma coisa, me diga por aqui.`;
    abrir('Enviar orçamento', `<form><p class="mudo">${esc(p.nome)}</p>${campo('mensagem', 'Mensagem para o cliente', { tipo: 'area', valor: mensagem, dica: numero ? 'O WhatsApp abre na conversa do cliente. Confira e envie por lá.' : 'O projeto está sem WhatsApp: escolha o contato quando ele abrir.', extra: 'required maxlength="1500" rows="9"' })}${marca('outro', 'Já enviei de outro jeito, só marcar como enviado')}${pe('Abrir o WhatsApp')}</form>`, {
      depois: f => { f.elements.outro.onchange = ev => { $('[type=submit]', f).textContent = ev.target.checked ? 'Marcar como enviado' : 'Abrir o WhatsApp'; }; },
      // A janela abre antes do pedido: depois dele, o celular bloqueia.
      enviar: v => { if (!v.outro) open(`https://wa.me/${numero}?text=${encodeURIComponent(v.mensagem)}`, '_blank', 'noopener'); return enviar(`projetos/${p.id}/orcamento/enviar`, {}, 'Agora é esperar a resposta do cliente'); },
    }); },
  mudanca: b => { const p = projeto(b.dataset.p); abrir('Cliente pediu mudança', `<form><p class="mudo">${esc(p.nome)}</p>${campo('texto', 'O que ele pediu?', { tipo: 'area', extra: 'required maxlength="300"' })}<p class="mudo">O projeto volta para Medidas e orçamento. Acerte e envie de novo.</p>${pe('Guardar pedido')}</form>`, { rascunho: 'mudanca' + p.id, enviar: v => enviar(`projetos/${p.id}/orcamento/mudanca`, { texto: v.texto }, 'Pedido guardado') }); },
  reabrir: async b => { if (await perguntar('Reabrir etapa?', 'Ela volta a ser a etapa atual do projeto.', 'Reabrir')) await enviar(`projetos/${b.dataset.p}/etapas/${b.dataset.e}/reabrir`, {}, 'Etapa reaberta'); },
  registrar: b => folhaRegistro(projeto(b.dataset.p)),
  'escolher-etapas': b => { const p = projeto(b.dataset.p), tem = o => p.etapas.find(e => e.ordem === o), ultima = Math.max(0, ...p.etapas.filter(e => e.concluidaEm).map(e => e.ordem));
    abrir('Escolher etapas', `<form><p class="mudo">${esc(p.nome)}</p><p>Desmarque o que este projeto não tem.</p>${ETAPAS.map(([nome], i) => { const o = i + 1, presa = !OPCIONAIS.includes(o) || o <= ultima; return `<label class="marca"><input type="checkbox" name="e${o}" ${tem(o) ? 'checked' : ''} ${presa ? 'disabled' : ''}><span>${nome}</span></label>`; }).join('')}<p class="mudo">Medidas, aprovação, contrato e instalação valem para todos. Etapa pronta não sai mais.</p>${p.aprovado ? '<p class="mudo">As datas das outras etapas ficam como estão. Se precisar, acerte em Datas.</p>' : ''}${pe('Salvar etapas')}</form>`, {
      enviar: v => enviar(`projetos/${p.id}/etapas`, { fora: OPCIONAIS.filter(o => !v['e' + o]) }, 'Etapas salvas') }); },
  refazer: async b => { if (await perguntar('Refazer as datas?', 'As etapas abertas que ficaram para trás passam a contar de hoje. O prazo prometido não muda.', 'Refazer')) await enviar(`projetos/${b.dataset.p}/refazer`, {}, 'Datas refeitas'); },
  datas: b => { const p = projeto(b.dataset.p), e = p.etapas.find(x => x.id === b.dataset.e); abrir(ETAPAS[e.ordem - 1][0], `<form><div class="dupla">${campo('inicio', 'Início', { tipo: 'date', valor: e.inicio, extra: 'required' })}${campo('fim', 'Fim', { tipo: 'date', valor: e.fim, extra: 'required' })}</div>${pe('Salvar datas')}</form>`, { enviar: v => enviar(`projetos/${p.id}/etapas/${e.id}/datas`, v, 'Datas salvas') }); },
  novo: folhaEscolherCliente,
  'novo-projeto': b => folhaProjeto(cliente(b.dataset.x)),
  'cliente-do-projeto': () => irE('clientes', () => folhaCliente(null, true)),
  cliente: b => folhaCliente(cliente(b.dataset.x)),
  completar: b => folhaCliente(cliente(b.dataset.x), true),
  'apagar-cliente': async b => { if (await perguntar('Apagar este cadastro?', 'O cliente sai da lista. Só dá para apagar quem não tem projeto.', 'Apagar', true)) { await enviar(`clientes/${b.dataset.x}/apagar`, {}, 'Cadastro apagado'); location.hash = 'clientes'; } },
  editar: b => { const p = projeto(b.dataset.p); abrir('Editar projeto', `<form>${campo('nome', 'Nome do projeto', { valor: p.nome, extra: 'required maxlength="60"' })}${escolha('clienteId', 'Cliente', Object.fromEntries(clientesAZ().map(c => [c.id, c.nome])), p.clienteId)}${campo('endereco', 'Endereço da obra', { valor: p.endereco, dica: 'Telefone e endereço do cliente mudam na ficha dele.', extra: 'maxlength="200"' })}${p.aprovado ? campo('prometido', 'Prazo prometido ao cliente', { tipo: 'date', valor: p.prometido, extra: 'required' }) : ''}${p.etapas.some(e => e.ordem === 10) ? campo('pedraEm', 'Data da pedra', { tipo: 'date', valor: p.pedraEm ?? '', dica: 'Os acabamentos ficam para o dia útil seguinte.' }) : ''}${pe('Salvar')}</form>`, { enviar: v => enviar('projetos/' + p.id, v, 'Projeto salvo') }); },
  valor: b => { const p = projeto(b.dataset.p); abrir('Valor do projeto', `<form>${campo('valor', 'Valor total', { tipo: 'dinheiro', valor: p.valor || '', dica: 'As parcelas abertas são recalculadas: 50%, 30% e 20%.', extra: 'required' })}${pe('Salvar valor')}</form>`, { enviar: v => enviar(`projetos/${p.id}/valor`, v, 'Valor salvo') }); },
  status: async b => { const c = b.dataset.v === 'CANCELADO'; if (await perguntar(c ? 'Cancelar o projeto?' : 'Reativar o projeto?', c ? 'Ele sai da agenda e a página do cliente é desligada. O dinheiro lançado continua na conta.' : 'Ele volta para a agenda com as datas antigas. Refaça as datas depois.', c ? 'Cancelar projeto' : 'Reativar', c)) await enviar(`projetos/${b.dataset.p}/status`, { status: b.dataset.v }); },
  receber: b => { const l = D.projetos.filter(x => x.status !== 'CANCELADO'), p = b.dataset.p && projeto(b.dataset.p); if (!p && !l.length) return avisar('Crie um projeto antes de lançar o recebimento.');
    const x = p?.parcelas.find(y => y.id === b.dataset.x);
    abrir('Lançar recebimento', `<form>${p ? `<p><strong>${esc(p.nome)}</strong>${p.valor ? `<br><span class="mudo">Falta receber ${reais(p.dinheiro.aReceber)}</span>` : ''}</p>` : escolha('projetoId', 'Projeto', Object.fromEntries(l.map(y => [y.id, y.nome])))}${campo('valor', 'Valor recebido', { tipo: 'dinheiro', valor: x ? x.valor - x.recebido : '', dica: 'Pode ser só uma parte da parcela.', extra: 'required' })}<div class="dupla">${campo('data', 'Recebido em', { tipo: 'date', valor: D.hoje, extra: `required max="${D.hoje}"` })}${escolha('forma', 'Forma', FORMAS)}</div>${campo('obs', 'Observação (opcional)', { extra: 'maxlength="200"' })}${pe('Lançar recebimento')}</form>`, { enviar: v => { if (!(v.valor > 0)) throw new Erro('Informe o valor recebido.'); return enviar(`projetos/${p?.id ?? v.projetoId}/recebimentos`, { valor: v.valor, data: v.data, forma: v.forma, obs: v.obs }, 'Recebimento lançado'); } }); },
  'apagar-recebimento': async b => { if (await perguntar('Apagar este recebimento?', 'O valor volta a ficar em aberto no projeto e sai do mês.', 'Apagar', true)) await enviar(`projetos/${b.dataset.p}/recebimentos/${b.dataset.x}/apagar`, {}, 'Recebimento apagado'); },
  contrato: b => { const p = projeto(b.dataset.p); abrir('Enviar contrato', `<form><p class="mudo">${esc(p.nome)}</p><label class="campo">Arquivo<input type="file" name="arquivos" accept="application/pdf,image/*" multiple required><small>PDF de até 20 MB, ou uma foto de cada página.</small></label>${campo('nome', 'Nome', { valor: 'Contrato assinado', extra: 'required maxlength="60"' })}<p class="mudo">Só quem vê o dinheiro abre este arquivo. O cliente não vê.</p>${pe('Guardar contrato')}</form>`, { enviar: async v => {
    const l = v.arquivos; if (l.length > 30) throw new Erro('Envie até 30 arquivos por vez.');
    if (l.some(f => f.size > 20e6 && !f.type.startsWith('image/'))) throw new Erro('O arquivo passa de 20 MB. Diminua o PDF ou envie fotos das páginas.');
    const ids = []; for (const f of l) ids.push(await subirContrato(f));
    return enviar(`projetos/${p.id}/contratos`, { arquivos: ids, nome: v.nome }, 'Contrato guardado');
  } }); },
  'apagar-contrato': async b => { if (await perguntar('Apagar este documento?', 'Ele sai do projeto e não abre mais no aplicativo.', 'Apagar', true)) await enviar(`projetos/${b.dataset.p}/contratos/${b.dataset.x}/apagar`, {}, 'Documento apagado'); },
  gasto: b => { const p = b.dataset.p && projeto(b.dataset.p); abrir('Lançar gasto', `<form>${p ? `<p class="mudo">${esc(p.nome)}</p>` : escolha('projetoId', 'Projeto', { '': 'Nenhum, é gasto geral', ...Object.fromEntries(D.projetos.filter(x => x.status === 'ATIVO').map(x => [x.id, x.nome])) })}${escolha('categoria', 'Tipo', GASTOS, p ? 'MATERIAL' : 'RETIRADA')}${campo('descricao', 'O que foi', { extra: 'required maxlength="120"' })}${campo('valor', 'Valor', { tipo: 'dinheiro', extra: 'required' })}${campo('data', 'Data', { tipo: 'date', valor: D.hoje, extra: `required max="${D.hoje}"` })}${campoFoto.replace('Foto', 'Foto da nota')}${pe('Lançar')}</form>`, { rascunho: 'gasto' + (p?.id ?? ''), enviar: async v => enviar('gastos', { ...v, projetoId: p?.id ?? v.projetoId, foto: await subirFoto(v.foto) }, 'Gasto lançado') }); },
  'apagar-gasto': async b => { if (await perguntar('Apagar este gasto?', 'Ele sai do projeto e do mês.', 'Apagar', true)) await enviar(`gastos/${b.dataset.x}/apagar`, {}, 'Gasto apagado'); },
  'dia-agenda': b => { diaAgenda = b.dataset.v; mesAgenda = null; $('#agenda-mes').outerHTML = cartaoCalendario(); $('#agenda-mes [aria-pressed=true]').focus(); },
  'mes-agenda': b => { mesAgenda = outroMes(mesAgenda ?? (diaAgenda ?? D.hoje).slice(0, 7), Number(b.dataset.v)); $('#agenda-mes').outerHTML = cartaoCalendario(); $(`[data-a=mes-agenda][data-v="${b.dataset.v}"]`).focus(); },
  marcar: b => abrir('Marcar compromisso', `<form>${escolha('tipo', 'Tipo', TIPOS)}${campo('titulo', 'O que é', { extra: 'required maxlength="80"' })}<div class="dupla">${campo('data', 'Dia', { tipo: 'date', valor: b.dataset.v ?? D.hoje, extra: 'required' })}${campo('hora', 'Hora', { tipo: 'time' })}</div>${escolha('projetoId', 'Projeto', { '': 'Nenhum', ...Object.fromEntries(D.projetos.filter(x => x.status === 'ATIVO').map(x => [x.id, x.nome])) })}${marca('ocupaDia', 'Ocupa o dia inteiro da oficina')}<p class="mudo">Folga e diária fora sempre ocupam o dia.</p>${pe('Marcar')}</form>`, { rascunho: b.dataset.v ? '' : 'agenda', enviar: v => enviar('agenda', v, 'Marcado') }),
  desmarcar: async b => { if (await perguntar('Desmarcar?', 'O compromisso sai da agenda.', 'Desmarcar', true)) await enviar(`agenda/${b.dataset.x}/apagar`, {}, 'Desmarcado'); },
  link: async b => { const v = b.dataset.v; if (v !== 'ligar' && !await perguntar(v === 'novo' ? 'Trocar o link?' : 'Desligar a página?', 'O link que o cliente tem para de funcionar.', v === 'novo' ? 'Trocar' : 'Desligar', true)) return; await enviar(`projetos/${b.dataset.p}/link`, { ativo: v !== 'desligar', novo: v === 'novo' }, v === 'desligar' ? 'Página desligada' : 'Link pronto para enviar'); },
  copiar: async b => { const p = projeto(b.dataset.p), url = linkCliente(p); try { if (navigator.share) await navigator.share({ title: p.nome, text: `Acompanhe o seu projeto: ${p.nome}`, url }); else { await navigator.clipboard.writeText(url); avisar('Link copiado'); } } catch (e) { if (e.name !== 'AbortError') abrir('Link do cliente', `<label class="campo">Copie e envie<input readonly value="${esc(url)}"></label>`); } },
  'ver-cliente': async b => { const p = projeto(b.dataset.p), d = await rede.pedir('publico/' + p.token); abrir('Como o cliente vê', telaCliente(d, f => rede.arquivo(f))); },
  mostrar: b => enviar(`registros/${b.dataset.x}/cliente`, { cliente: !!b.dataset.v }, b.dataset.v ? 'O cliente já pode ver' : 'Foto escondida'),
  'apagar-registro': async b => { if (await perguntar('Apagar este registro?', 'A anotação, a foto e o áudio somem do projeto.', 'Apagar', true)) await enviar(`registros/${b.dataset.x}/apagar`, {}, 'Registro apagado'); },
  foto: b => { const f = fotos?.find(x => x.arquivo === b.dataset.x); if (f) folhaFoto(f); },
  'modo-fotos': b => { filtro.modo = b.dataset.v; desenhar(); $(`[data-a=modo-fotos][data-v=${b.dataset.v}]`).focus(); },
  'tipo-fotos': b => { filtro = { ...filtro, tipo: b.dataset.v, max: 48 }; desenhar(); $(`.troca [data-a=tipo-fotos][data-v="${b.dataset.v}"]`).focus(); },
  'marca-foto': b => { fechar(); pesquisar(b.dataset.so || !filtro.q.trim() ? b.dataset.v : `${filtro.q.trim()} ${b.dataset.v}`); scrollTo(0, 0); },
  'mais-fotos': () => { filtro.max += 48; mostrarFotos(); },
  'editar-foto': b => { const f = fotos.find(x => x.arquivo === b.dataset.x); abrir('Informações da foto', `<form>${campo('descricao', 'Descrição', { tipo: 'area', valor: f.descricao, extra: 'maxlength="500"' })}${campo('marcas', 'O que aparece na foto', { tipo: 'area', valor: f.marcas.join(', '), dica: 'Separe com vírgulas: ambiente, móvel, material, cor.', extra: 'maxlength="1300"' })}${pe('Salvar')}</form>`, { enviar: v => enviar('imagens', { arquivo: f.arquivo, descricao: v.descricao, marcas: v.marcas }, 'Informações salvas') }); },
  'apagar-foto': async b => { if (await perguntar('Apagar esta foto?', 'Ela sai da galeria.', 'Apagar', true)) { await enviar(`galeria/${b.dataset.x}/apagar`, {}, 'Foto apagada'); fechar(); } },
  'add-fotos': b => abrir('Adicionar fotos', `<form><label class="campo">Fotos<input type="file" name="arquivos" accept="image/*" multiple required><small>Até 30 por vez.</small></label>${escolha('projetoId', 'Projeto', { '': 'Nenhum, é um trabalho antigo', ...Object.fromEntries(D.projetos.map(x => [x.id, x.nome])) }, b.dataset.p)}${campo('trabalho', 'Nome do trabalho antigo (opcional)', { dica: 'Junta as fotos do mesmo trabalho. Só vale sem projeto.', extra: 'maxlength="60" placeholder="Cozinha com ilha"' })}${pe('Guardar fotos')}</form>`, { enviar: async v => {
    if (v.arquivos.length > 30) throw new Erro('Envie até 30 fotos por vez.');
    const ids = [], bt = $('[type=submit]', folha);
    try { for (const f of v.arquivos) { bt.textContent = `Enviando ${ids.length + 1} de ${v.arquivos.length}`; ids.push(await subirFoto(f)); } return await enviar('galeria', { arquivos: ids, projetoId: v.projetoId, trabalho: v.trabalho }, 'Fotos guardadas'); }
    finally { bt.textContent = 'Guardar fotos'; }
  } }),
  reportar: () => abrir('Erro ou sugestão', `<form>${campo('texto', 'O que aconteceu, ou o que pode melhorar', { tipo: 'area', extra: 'required maxlength="1000"' })}${pe('Enviar')}</form>`, { rascunho: 'reporte', enviar: v => enviar('reportes', v, 'Enviado ao administrador') }),
  'trocar-senha': () => abrir('Trocar senha', `<form>${camposSenha}${pe('Salvar a senha')}</form>`, { enviar: async v => { await rede.pedir('senha', v); avisar('Senha trocada. Os outros aparelhos foram desconectados.'); } }),
  ajustes: () => { const c = D.config, dl = { 0: 'Nenhum', 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta' }; abrir('Ajustes da oficina', `<form>${campo('oficina', 'Nome da oficina', { valor: c.oficina, extra: 'required maxlength="60"' })}${campo('whatsapp', 'WhatsApp da oficina', { tipo: 'tel', valor: c.whatsapp, dica: 'Com 55 e DDD. Aparece na página do cliente.' })}${campo('meta', 'Meta de recebimento no mês', { tipo: 'dinheiro', valor: c.meta })}${campo('custoMensal', 'Retirada combinada para a casa, por mês', { tipo: 'dinheiro', valor: c.custoMensal })}${campo('caixaInicial', 'Dinheiro em caixa ao começar a usar', { tipo: 'dinheiro', valor: c.caixaInicial })}${campo('alertaMei', 'Avisar quando o ano chegar a', { tipo: 'dinheiro', valor: c.alertaMei })}<div class="dupla">${campo('anteriorAno', 'Recebido antes do aplicativo, no ano', { tipo: 'number', valor: c.anteriorAno })}${campo('anteriorValor', 'Valor', { tipo: 'dinheiro', valor: c.anteriorValor })}</div>${escolha('diaLivre', 'Dia da semana sem produção', dl, c.diaLivre)}<p class="mudo">Serve para visitas, consertos e imprevistos. Vale para os projetos criados daqui em diante.</p>${pe('Salvar ajustes')}</form>`, { enviar: v => enviar('config', { ...v, diaLivre: Number(v.diaLivre) }, 'Ajustes salvos') }); },
  usuario: b => { const u = usuarios.find(x => x.id === b.dataset.x), eu = u.id === D.eu.id, bt = (ac, t, k = '') => `<button class="botao ${k}" data-a="usuario-acao" data-x="${u.id}" data-v="${ac}">${t}</button>`;
    abrir(u.nome, `<p class="mudo">${esc(u.email)}</p>${eu ? '' : u.status === 'PENDENTE' ? `<div class="acoes">${bt('aprovar', 'Aprovar acesso', 'forte')}${bt('apagar', 'Recusar', 'ruim')}</div>` : ''}<form>${campo('nome', 'Nome', { valor: u.nome, extra: 'required maxlength="60"' })}${eu || u.papel === 'ADMIN' ? '' : marca('dinheiro', 'Vê e lança o dinheiro', u.permissoes?.dinheiro) + marca('projetos', 'Cria e edita projetos', u.permissoes?.projetos)}${pe('Salvar')}</form>${eu || u.status === 'PENDENTE' ? '' : `<div class="acoes">${bt('redefinir', 'Gerar senha provisória')}${u.papel === 'ADMIN' ? bt('marceneiro', 'Tirar de administrador') : bt('admin', 'Tornar administrador')}${u.status === 'ATIVO' ? bt('bloquear', 'Bloquear', 'ruim') : bt('aprovar', 'Desbloquear')}</div>`}`,
      { enviar: async v => { if (v.nome !== u.nome) await rede.pedir('usuarios/' + u.id, { acao: 'renomear', nome: v.nome }); if (!eu && u.papel !== 'ADMIN') await rede.pedir('usuarios/' + u.id, { acao: 'permissoes', dinheiro: v.dinheiro, projetos: v.projetos }); usuarios = null; await carregar(); avisar('Usuário salvo'); } }); },
  'usuario-acao': async b => { const v = b.dataset.v; if (v !== 'aprovar' && !await perguntar('Confirmar?', { bloquear: 'A pessoa sai na hora e não entra mais.', apagar: 'O pedido de acesso é apagado.', redefinir: 'A senha atual deixa de valer.', admin: 'A pessoa passa a ver e mudar tudo.', marceneiro: 'A pessoa perde o acesso de administrador.' }[v], 'Confirmar', v === 'bloquear' || v === 'apagar')) return; const r = await rede.pedir('usuarios/' + b.dataset.x, v === 'admin' ? { acao: 'papel', papel: 'ADMIN' } : v === 'marceneiro' ? { acao: 'papel', papel: 'MARCENEIRO' } : { acao: v }); usuarios = null; fechar(); await carregar(); if (r.senha) abrir('Senha provisória', `<p>Passe esta senha para a pessoa. Ela só aparece agora e precisa ser trocada no primeiro acesso.</p><p class="numero">${esc(r.senha)}</p>`); else avisar('Pronto'); },
};
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
  b.disabled = true; try { await acoes[b.dataset.a](b, ev); } catch (e) { avisar(e.message); if (!(e instanceof Erro)) console.error(e); } finally { b.disabled = false; }
});
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'simular') return; ev.preventDefault(); const b = Object.fromEntries([...new FormData(ev.target)].map(([k, v]) => [k, Number(v)]));
  try { simulado = { b, r: await rede.pedir('simular', b) }; desenhar(); } catch (e) { $('.erro', ev.target).textContent = e.message; }
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
carregar();
