// Dados fictícios da demonstração. Nenhum nome ou valor daqui é real.
import { estadoNovo, executar } from './nucleo.js';
import { somaDias, calendario } from './regras.js';

export function estadoDemo(hoje, id, token) {
  const st = estadoNovo(), u = { nome: 'Demonstração', papel: 'ADMIN' };
  const cal = calendario();
  const antes = q => { let d = hoje; while (q > 0) { d = somaDias(d, -1); if (cal.util(d)) q--; } return d; };
  const faz = (dia, rota, b = {}) => executar(st, '/api/' + rota, { confirmar: true, ...b }, { u, hoje: dia, agora: dia + 'T13:00:00.000Z', id, token });
  const etapa = (p, ordem, acao, dia) => faz(dia, `projetos/${p.id}/etapas/${p.etapas[ordem - 1].id}/${acao}`);
  const novo = (dia, { cliente, telefone, casa, ...b }) => { const clienteId = faz(dia, 'clientes', { nome: cliente, telefone, endereco: casa }).id, r = faz(dia, 'projetos', { clienteId, endereco: '', ...b }); return st.projetos.find(p => p.id === r.id); };
  Object.assign(st.config, { oficina: 'Oficina Exemplo', whatsapp: '5547900000000', caixaInicial: 350000, meta: 2000000, custoMensal: 800000 });
  const aprovar = (p, dia, b = {}) => { etapa(p, 1, 'concluir', dia); faz(dia, `projetos/${p.id}/orcamento/enviar`); faz(dia, `projetos/${p.id}/etapas/${p.etapas[1].id}/concluir`, { inicio: dia, medicao: 2, compra: 3, producao: 7, instalacao: 3, ...b }); };

  const a = novo(antes(9), { nome: 'Cozinha da Ana', cliente: 'Ana Exemplo', telefone: '5547900000001', casa: 'Avenida Modelo, 25, apto 12', endereco: 'Rua do Exemplo, 100', valor: 2400000 });
  faz(antes(9), `projetos/${a.id}/recebimentos`, { valor: 1200000, data: antes(9), forma: 'PIX', obs: 'Entrada' });
  aprovar(a, antes(9)); etapa(a, 3, 'concluir', antes(9)); etapa(a, 4, 'concluir', antes(8));
  faz(antes(7), 'gastos', { projetoId: a.id, descricao: 'Chapas de MDF', categoria: 'MATERIAL', valor: 640000, data: antes(7) });
  faz(antes(6), 'gastos', { projetoId: a.id, descricao: 'Ferragens e corrediças', categoria: 'MATERIAL', valor: 185000, data: antes(6) });
  etapa(a, 5, 'concluir', antes(5)); etapa(a, 6, 'comecar', antes(4)); faz(antes(2), `projetos/${a.id}/etapas/${a.etapas[5].id}/concluir`, { texto: 'Sobrou meia chapa branca. Guardei atrás da porta.' }); etapa(a, 7, 'comecar', antes(1));
  faz(antes(1), `projetos/${a.id}/registros`, { texto: 'Fita passada em todas as portas do aéreo. Faltam as gavetas.', proxima: 'Passar fita nas frentes das 4 gavetas da ilha' });

  for (const [movel, nome, qtd, largura, altura, profundidade] of [['Armário aéreo', 'Porta', 6, 397, 717, 18], ['Armário aéreo', 'Lateral', 4, 330, 720, 18], ['Ilha', 'Frente de gaveta', 4, 597, 177, 18], ['Ilha', 'Tampo', 1, 1800, 25, 900]])
    faz(antes(8), `projetos/${a.id}/pecas`, { movel, nome, qtd, largura, altura, profundidade, obs: nome === 'Tampo' ? 'Conferir depois da pedra' : '' });

  const b = novo(antes(3), { nome: 'Lavanderia do Bruno', cliente: 'Bruno Exemplo', telefone: '5547900000002', casa: 'Rua Fictícia, 8', endereco: 'Rua Fictícia, 8', valor: 900000 });
  faz(antes(3), `projetos/${b.id}/recebimentos`, { valor: 300000, data: antes(3), forma: 'DINHEIRO', obs: 'Parte da entrada' });
  aprovar(b, antes(3), { producao: 3, instalacao: 1 }); etapa(b, 3, 'concluir', antes(3)); etapa(b, 4, 'comecar', antes(1));
  novo(hoje, { nome: 'Rack da Carla', cliente: 'Carla Exemplo', telefone: '5547900000003', casa: 'Travessa Amostra, 310', valor: 0 });
  const d = novo(antes(4), { nome: 'Painel do Davi', fora: [8, 10], cliente: 'Davi Exemplo', telefone: '5547900000004', casa: 'Alameda Teste, 44', valor: 1250000 });
  etapa(d, 1, 'concluir', antes(3)); faz(antes(3), `projetos/${d.id}/orcamento/enviar`);

  faz(antes(5), 'gastos', { descricao: 'Retirada da semana', categoria: 'RETIRADA', valor: 250000, data: antes(5) });
  faz(antes(4), 'gastos', { descricao: 'Energia da oficina', categoria: 'OFICINA', valor: 38000, data: antes(4) });
  faz(hoje, 'agenda', { tipo: 'MEDICAO', titulo: 'Medir a lavanderia do Bruno', data: cal.proximo(hoje), hora: '14:00', projetoId: b.id });
  faz(hoje, 'agenda', { tipo: 'PEDRA', titulo: 'Pedra da cozinha da Ana', data: cal.soma(hoje, 11), hora: '09:00', projetoId: a.id });
  faz(hoje, `projetos/${a.id}/link`, { ativo: true });
  return st;
}
