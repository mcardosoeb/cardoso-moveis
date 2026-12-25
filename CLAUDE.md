# Marcenaria Cardoso

Aplicativo de gestão da marcenaria. Interface e textos em português do Brasil, frases curtas.

## Comandos
- `npm test`: todos os testes. `npm run demo`: dados fictícios na porta 3000.

## Onde fica
- `lib/regras.js`: datas, etapas, parcelas e trava de produção (puro). `lib/nucleo.js`: ações, permissões e o que cada um vê (puro). `lib/demo.js`: dados fictícios.
- `servidor/`: gravação e login. `public/busca.js`: busca da galeria (puro). `server.js`: rede, arquivos e segurança. `public/`: telas.

## Regras
- Dinheiro em centavos inteiros. Datas `AAAA-MM-DD` no fuso `America/Sao_Paulo`.
- Todo texto vindo do usuário passa por `esc()` antes de ir para a tela. A CSP proíbe script e estilo embutidos.
- A página do cliente nunca mostra valores, telefone, endereço ou anotações: mude só `paginaCliente` e mantenha o teste.
- A lista de etapas existe em `lib/regras.js` e em `public/app.js`: mude as duas.
- Este repositório é público: nada de nomes de clientes, valores reais, e-mails ou senhas em código, testes ou commits.
- A versão sai do `package.json`. A cada entrega, suba a versão e acrescente em `NOVIDADES` no `public/app.js`.

## Decisões (dezembro de 2026, pedido do dono)
- Um projeto por vez entre corte e pré-montagem; o segundo só com confirmação.
- Parcelas de 50% no contrato, 30% com os móveis prontos e 20% no fim da instalação.
- O processo começa em Medidas e orçamento e Aprovação do cliente; só depois vem o contrato (11 etapas, constantes em `lib/regras.js`). Sem aprovação, o projeto não ocupa a oficina, não tem data prometida e não aceita contrato; ele fica na tela Orçamentos, e a criação não pede data. Ao aprovar, é obrigatório escolher a data de início e os dias de medição, compra, produção e montagem. Mudar o valor antes do contrato pede nova aprovação. `propostas` guarda os envios, com valor: só com a permissão `dinheiro`, nunca na página do cliente.
- Cada projeto tem as suas etapas: `fora` na etapa tira ela do projeto, mas `ordem` é sempre o número fixo. Percorra `valem(p)`, nunca a posição na lista; só medidas, aprovação, contrato e instalação valem para todos. Sem pré-montagem, a parcela de 30% vence na última etapa da oficina.
- A pedra não é serviço da oficina: os acabamentos ficam para o dia útil seguinte a ela.
- Página do cliente na primeira versão. Fora dela: nota fiscal, plano de corte, estoque e cobrança automática.
- Contrato guardado (`contratos` no projeto, arquivo com letra `d`) só abre para quem tem a permissão `dinheiro`; nunca vai para a página do cliente.
- Recebimento tem valor livre (`recebimentos` no projeto) e abate as parcelas na ordem; `pagoEm` da parcela é calculado, nunca gravado.
- Duas interfaces no mesmo `public/app.js` (corte em 768 px, `largo`): o celular fica como está; o computador usa menu lateral, tabelas e projeto em 12 colunas, com estilos na classe `mesa`. Mudou uma tela, confira as duas.
- Medidas e peças (`pecas` no projeto, milímetros) são só anotação, não plano de corte, e nunca vão para a página do cliente. Materiais é a lista de compras lançadas, não estoque.
- Todo projeto aponta para um cliente do cadastro (`clientes`, por `clienteId`). Nome e telefone ficam só no cadastro; `endereco` do projeto é o da obra, `endereco` do cliente é o dele. Endereço e observação do cliente só para quem tem a permissão `projetos`.
- Galeria reúne todas as imagens (registros, notas, contratos e fotos avulsas em `galeria`). O que aparece em cada uma fica em `imagens`, por nome de arquivo. Nada disso vai para a página do cliente; notas e contratos só com a permissão `dinheiro` e nunca saem por `/api/descrever`.
- As descrições são feitas uma vez por semana pelo Claude, a pedido do dono, por `/api/descrever` (passos no README), só nas fotos sem nada escrito. O aplicativo não chama nenhuma inteligência artificial.
