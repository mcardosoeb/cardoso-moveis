import { esc, dia, semana, plural, progresso } from '/util.js';

export function telaCliente(d, foto) {
  const atual = d.etapas.findIndex(e => !e.feitaEm);
  return `<header class="cli-topo"><p>${esc(d.oficina)}</p><h1>${esc(d.projeto)}</h1></header>
  <section class="cartao">
    <p class="mudo">Olá, ${esc(d.cliente)}.</p>
    <p class="cli-previsao">${d.instalado ? `Móveis instalados em <strong>${dia(d.previsao)}</strong>` : d.previsao ? `Instalação prevista até <strong>${semana(d.previsao)}, ${dia(d.previsao)}</strong>` : 'A data da instalação sai depois da sua aprovação'}</p>
    ${progresso(d.etapas.map(e => ({ feita: e.feitaEm })), atual)}
    <p class="mudo">${d.faltam ? `${plural(d.feitas, 'etapa pronta', 'etapas prontas')}, ${d.faltam === 1 ? 'falta' : 'faltam'} ${d.faltam}` : 'Todas as etapas foram concluídas'}</p>
  </section>
  <section class="cartao"><h2>Etapas</h2><ol class="cli-etapas">${d.etapas.map((e, i) => `<li class="${e.feitaEm ? 'feita' : i === atual ? 'agora' : ''}"><span>${esc(e.nome)}</span><small>${e.feitaEm ? `pronta em ${dia(e.feitaEm)}` : i === atual ? (e.agora ? 'em andamento' : 'é a próxima') : ''}</small></li>`).join('')}</ol></section>
  ${d.fotos.length ? `<section class="cartao"><h2>Fotos</h2><div class="fotos">${d.fotos.map(f => `<figure><img src="${esc(foto(f.id))}" alt="Foto da etapa ${esc(f.etapa)}" loading="lazy"><figcaption>${esc(f.etapa)}, ${dia(f.em)}</figcaption></figure>`).join('')}</div></section>` : ''}
  ${d.whatsapp ? `<a class="botao cheio" href="https://wa.me/${esc(d.whatsapp)}" rel="noopener noreferrer" target="_blank">Falar no WhatsApp</a>` : ''}`;
}
