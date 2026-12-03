# Estrutura Digital Free

Área de membros, checkout com Mercado Pago, rastreamento e painel Meta Ads. O painel geral acompanha vendas, receita e clientes. O painel de anúncios mostra desempenho por conta e período. Em **Anúncios → Campanhas**, consulte o funil de conversão atribuído pela Meta e filtre pelo nome da campanha.

[Veja as telas da Estrutura Digital Free](docs/GUIA-VISUAL.md).

## Instalar com um agente

Envie esta instrução ao agente junto do link do repositório.

> Instale a Estrutura Digital Free seguindo o AGENTS.md. Abra o painel e me guie na conexão do Resend e do Brevo.

Cada instalação começa com banco vazio. O titular cria o primeiro administrador e conecta suas próprias contas de anúncios, pagamentos e e-mail.

## Rodar localmente

Use Git, Node.js 22.15 ou superior, Java 21 ou superior para o emulador e Firebase CLI disponível como `firebase`.

```sh
npm ci
npm ci --prefix backend
npm run setup
```

Em terminais separados, rode `npm run emulators` e `npm run dev:api`. Quando a API estiver disponível, rode `npm run admin:init` em um terminal interativo. Depois, rode `npm run dev` e abra `http://localhost:5173/admin/login`.

O setup gera chaves locais e preserva configurações existentes. Para guardar dados entre sessões, inicie o emulador com `npm run emulators -- --export-on-exit=.firebase-data`. Nas sessões seguintes, acrescente `--import=.firebase-data`.

O [AGENTS.md](AGENTS.md) contém a sequência para o agente. O [guia de integrações](docs/INTEGRACOES.md) cobre hospedagem, Mercado Pago, rastreamento, Meta Ads, Resend e Brevo.
