import { telaCliente } from '/cliente-tela.js';
import { esc } from '/util.js';
const app = document.getElementById('app'), token = location.pathname.split('/')[2], api = '/api/publico/' + token;
const rodape = '<footer class="rodape"><p>Desenvolvido por __AUTOR__ · v__VERSAO__</p><p>© __ANO__ Marcenaria Cardoso. Todos os direitos reservados.</p></footer>';
async function abrir() {
  try {
    const r = await fetch(api), d = await r.json();
    app.innerHTML = (r.ok ? telaCliente(d, f => `${api}/${f}`) : `<section class="cartao vazio"><h1>Página indisponível</h1><p>${esc(d.erro)}</p></section>`) + rodape;
  } catch { app.innerHTML = '<section class="cartao vazio"><h1>Sem internet</h1><p>Confira a conexão e abra o link de novo.</p></section>' + rodape; }
}
abrir();
addEventListener('online', abrir);
document.addEventListener('visibilitychange', () => { if (!document.hidden) abrir(); });
