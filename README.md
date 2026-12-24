# Marcenaria Cardoso

Aplicativo web para marcenaria sob medida: a tarefa do dia, as nove etapas de cada projeto, a agenda, o dinheiro e uma página para o cliente acompanhar.

## Rodar no computador

Precisa do Node 22 ou mais novo. Não há dependências para instalar.

```
npm run demo     # dados fictícios em http://localhost:3000 (demo@exemplo.com / demonstracao)
npm test         # regras, segurança e servidor
ADMIN_EMAIL=voce@exemplo.com ADMIN_SENHA=provisoria npm start
```

## Variáveis de ambiente

Estão em `.env.example`. Nunca coloque valores reais no repositório.

## Publicar no Railway

1. Crie um projeto e um serviço ligado a este repositório, ramo `main`.
2. Adicione um volume montado em `/data`.
3. Defina `NODE_ENV=production`, `DATA_DIR=/data`, `ADMIN_EMAIL` e `ADMIN_SENHA`.
4. Use `/saude` como verificação de saúde e gere um domínio.
5. Entre, troque a senha provisória e apague `ADMIN_SENHA` do Railway.

Cada envio para `main` publica de novo. Use sempre **uma** réplica: os dados ficam em um arquivo no volume.

## Descrever as fotos da galeria

Com `CHAVE_FOTOS` definida, um pedido com `Authorization: Bearer <chave>` guarda fotos novas e alcança só as fotos de trabalho que ainda não têm descrição nem palavras de busca:

- `GET /api/descrever`: `{ "faltam": ["f....jpg"] }`
- `GET /api/descrever/<arquivo>`: a foto
- `POST /api/descrever/nova?trabalho=<nome>`, com a foto no corpo: guarda na galeria e devolve `{ "arquivo" }`. A mesma foto duas vezes responde 409
- `POST /api/descrever`: `{ "arquivo", "descricao", "marcas": ["cozinha", "painel ripado"] }`

Uma foto já descrita nunca é alterada por aqui, e notas e contratos não aparecem. Para refazer uma, apague as informações dela na galeria.

## Dados e cópias

- `dados.json`: tudo, menos as fotos, os áudios e os contratos. A gravação é atômica.
- `copias/`: uma cópia por dia de uso, dos últimos 14 dias.
- `arquivos/`: fotos, áudios e contratos.

Para voltar a uma cópia, pare o serviço, troque `dados.json` pelo arquivo do dia e inicie de novo. As cópias ficam no mesmo volume; guarde uma fora dele de vez em quando.
