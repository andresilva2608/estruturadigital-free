# Integrar suas contas na Estrutura Digital Free

## Firebase e hospedagem

1. Crie um Firebase próprio, com Firestore em modo nativo. Publique `firestore.rules` e `firestore.indexes.json` no projeto. Configure os buckets da instalação se usar uploads.
2. Use as credenciais de serviço do próprio projeto no backend. Use `backend/.env.example` como modelo e preencha as variáveis em `backend/.env`, incluindo `GOOGLE_PROJECT_ID`, `FRONTEND_URL`, `PUBLIC_API_ORIGIN` e `ALLOWED_ORIGINS`. Gere chaves exclusivas para sessão e criptografia. Em produção, configure as variáveis no ambiente protegido do servidor e deixe `FIRESTORE_EMULATOR_HOST` ausente.
3. Rode `npm ci --prefix backend`, `npm --prefix backend run build -- --noEmitOnError` e `NODE_ENV=production npm --prefix backend start`. Crie o administrador com `npm run admin:init` usando a configuração dessa instância.
4. Rode `npm ci` e `npm run build`. Hospede `dist/` como site estático, com fallback para `index.html` nas rotas do aplicativo. Se usar um único domínio, encaminhe `/api/` ao backend. Em domínios separados, compile com `VITE_API_BASE_URL` apontando para a URL HTTPS da API terminada em `/api/v1` e autorize a origem do painel no backend.

## Resend e Brevo

As duas conexões podem ficar salvas. O provedor ativo envia e-mails de acesso e recuperação de senha. A troca é feita no painel.

- **Resend.** Adicione um domínio ou subdomínio seu, publique os registros DNS indicados e espere pelo status verificado. Gere uma chave com permissão **Sending access**. Em **Integrações → E-mail transacional → Resend**, preencha a chave, o nome e um e-mail do domínio verificado. Clique em **Salvar** e **Enviar teste**. O teste vai para o e-mail do administrador logado. [Domínios no Resend](https://resend.com/docs/dashboard/domains/introduction) · [Chaves no Resend](https://resend.com/docs/dashboard/api-keys/introduction)
- **Brevo.** Autentique o domínio e cadastre o endereço como remetente no Brevo. Em **SMTP & API → API Keys**, gere uma chave. Em **Integrações → E-mail transacional → Brevo**, preencha a chave, o nome e o e-mail do remetente cadastrado. Clique em **Salvar** e **Enviar teste**. [Remetentes no Brevo](https://developers.brevo.com/docs/getting-started-with-senders-and-domains) · [Chaves no Brevo](https://developers.brevo.com/docs/api-key-authentication)

Confira os dois testes na caixa de entrada do administrador e clique em **Usar para envios** no provedor escolhido. Faça uma compra de teste para confirmar o envio do acesso que o aluno receberá. O aluno entra pelo link recebido. Em **Meu Perfil → Segurança**, pode criar uma senha para os próximos logins.

## Checkout do Mercado Pago

1. Crie uma aplicação na sua conta do Mercado Pago Developers. Comece no ambiente de teste, com a Public Key e o Access Token dessa aplicação.
2. Abra **Integrações → Mercado Pago**. Preencha as chaves, marque **Ambiente de teste** e clique em **Testar e salvar**.
3. Cadastre a **URL de notificações** exibida no painel na sua aplicação do Mercado Pago. Configure `MP_WEBHOOK_SIGNING_SECRET` no backend com a chave de assinatura da aplicação. [Webhooks do Checkout Transparente](https://www.mercadopago.com.br/developers/en/docs/checkout-api-payments/additional-content/your-integrations/notifications/webhooks)
4. Em **Projetos** e **Produtos**, cadastre seu conteúdo, crie uma oferta e abra o checkout. Faça uma compra de teste e confirme o pedido, o webhook e o acesso na área do aluno.

## Checkout da Stripe

Cada instalação começa desconectada. Use a sua própria conta e comece pelo ambiente de testes. A Stripe recebe os dados do cartão no [formulário incorporado](https://docs.stripe.com/payments/checkout/custom-success-page?payment-ui=embedded-page). O servidor calcula o valor em reais a partir da oferta.

1. Configure `PUBLIC_API_ORIGIN` com a origem HTTPS pública da API. Em **Admin → Integrações → Stripe**, copie a URL de notificações.
2. No painel da Stripe, crie um [destino de eventos](https://docs.stripe.com/webhooks) para essa URL. Use eventos completos da conta e a versão de API `2026-12-16.endive` usada pelo SDK deste projeto. Selecione `checkout.session.completed`, `checkout.session.expired` e `invoice.paid`. Para confirmação assíncrona de sessões externas, inclua `checkout.session.async_payment_succeeded` e `checkout.session.async_payment_failed`.
3. Em **Integrações → Stripe**, informe a chave publicável, a chave secreta e o segredo de assinatura do destino, todos do mesmo ambiente e da mesma conta. Clique em **Validar chave secreta e salvar**. A consulta valida a chave secreta. A compra de teste verifica a chave publicável e a entrega do webhook.
4. Em **Produtos → Checkout → Pagamento**, selecione **Stripe** como gateway principal e salve. Crie uma oferta ativa. A opção de cartão cobra o valor integral da oferta. Para Pix, boleto ou parcelamento pelo checkout, escolha Mercado Pago.
5. Faça uma [compra de teste](https://docs.stripe.com/testing) e confira a entrega do evento, o pedido pago, a matrícula e o e-mail de acesso. Configure antes o [provedor de e-mail](#resend-e-brevo). Sem confirmação do webhook, o pedido fica pendente. Para produção, repita a configuração com as chaves e o destino de produção.

**Assinaturas.** O período pode ser mensal, trimestral, semestral ou anual. A renovação automática usa a assinatura da Stripe. Um período grátis libera acesso temporário quando a assinatura entra em teste. Cada [fatura de renovação paga](https://docs.stripe.com/billing/subscriptions/webhooks) atualiza a validade. Na renovação manual, a cobrança é avulsa e o acesso vale pelo período contratado. Gerencie cancelamentos e reembolsos na Stripe. Este fluxo não revoga automaticamente matrículas por reembolso.

**Instalações anteriores.** Cadastre novamente as três chaves no painel. O checkout usa apenas as credenciais da empresa salvas nessa instalação. Para compras avulsas externas, a sessão paga deve estar em reais e conter os metadados `projectId`, `productId` e `offerId` de uma oferta da empresa com o mesmo valor. Reserve `orderId` para as sessões iniciadas pelo checkout interno.

**Desconectar.** Use **Integrações → Stripe → Desconectar** para remover as chaves da instalação. Isso interrompe novas cobranças pelo checkout e o recebimento de confirmações. Assinaturas já criadas continuam na Stripe até serem canceladas. Remova também o destino de eventos na conta se encerrar a integração.

**Teste local sem credenciais.** Com um emulador Firestore descartável e vazio em `127.0.0.1:8081`, execute `STRIPE_TEST_EMULATOR=127.0.0.1:8081 npm --prefix backend test`. O teste usa o projeto de demonstração, chaves fictícias, eventos assinados localmente e respostas simuladas da Stripe.

## Criar o app e conectar o Meta Ads

O agente deve abrir os painéis e executar os passos abaixo com os acessos autorizados. O titular assume a tela quando a Meta exigir login, código de verificação, consentimento, acesso ao portfólio ou revisão da empresa. Retome a partir da última etapa concluída. Oriente por uma ação de cada vez quando precisar da pessoa.

1. Abra o [painel de criação de apps da Meta](https://developers.facebook.com/apps/creation/) com o titular já autenticado. Confira o portfólio empresarial que tem as contas de anúncios. Se o acesso estiver bloqueado, deixe aberta a tela para entrar ou liberar a função necessária ao perfil. Crie o app nesse portfólio com o caso de uso de anúncios que habilita a Marketing API. Use o contato do titular e configure o login disponível para o app. [Criação do app na Meta](https://developers.facebook.com/documentation/development/create-an-app)
2. No painel do app, confirme as permissões `ads_read` e `business_management`, solicitadas por esta edição para ler métricas e listar os ativos empresariais. Em **Configurações do OAuth**, cadastre como redirecionamento válido a URL HTTPS pública da API terminada em `/api/v1/skyads/meta/callback`. Use a URL exata da instalação em `META_REDIRECT_URI`. Se a Meta exigir revisão ou acesso adicional para o perfil que vai operar, avance no que estiver disponível e deixe para o titular a confirmação exigida. [Redirecionamento OAuth na Meta](https://developers.facebook.com/docs/facebook-business-extension/fbe/get-started/business-login/)
3. Copie o App ID e o App Secret do painel da Meta diretamente para `META_APP_ID` e `META_APP_SECRET` no ambiente protegido do backend. Use a chave `META_TOKEN_ENCRYPTION_KEY` local gerada pelo setup. Preserve o segredo fora do chat, dos arquivos rastreados, do frontend e das saídas do terminal. Reinicie a API e confira `/health`.
4. Abra **Anúncios → Contas → Conectar com Meta Ads**. Prepare o popup para o titular entrar e aprovar as permissões. Quando o browser voltar ao painel, selecione as contas correspondentes ao portfólio daquela instalação, sincronize e carregue **Anúncios → Dashboard**. O servidor recebe o token de anúncios após a autorização OAuth e o guarda criptografado. A caixa de login da Meta é o único ponto de entrada para essa autorização. [Marketing API](https://developers.facebook.com/documentation/ads-commerce/marketing-api)
5. Se a conta não aparecer, confira no portfólio se o perfil que fez login tem acesso ao ativo. Se a conexão falhar, confira a URL de retorno, o estado do app e as permissões antes de tentar novamente. Informe ao titular só a etapa de aprovação que estiver pendente. Valide conta, período e métricas após sincronizar.

## Rastreamento e token do Pixel

1. Em **Projetos**, abra o menu do projeto e selecione **Tracking**. Copie o script para a página de vendas e configure as URLs com UTMs. Use o diagnóstico da tela de tracking para testar a coleta.
2. Para enviar eventos pela API de Conversões, abra o **Gerenciador de Eventos** com a permissão do titular. Selecione o Pixel do projeto, abra **Configurações → API de Conversões → Configurar manualmente** e gere o token de acesso. Preencha **Tracking → Pixels** com o ID do Pixel e o token da API de Conversões. Esse token serve para eventos do Pixel. A autorização OAuth da seção de anúncios é feita separadamente pelo botão **Conectar com Meta Ads**. [Token da API de Conversões](https://developers.facebook.com/documentation/ads-commerce/conversions-api/get-started)
3. Salve e teste um evento real de validação em uma página ou oferta de teste autorizada. Confira a chegada no Gerenciador de Eventos e informe o resultado, sem incluir o token.

## Funil de campanhas na Meta

Em **Anúncios → Campanhas**, selecione a conta e o período. Clique no nome da campanha na tabela para abrir seu funil individual. O painel usa o relatório de anúncios da Meta e a configuração de rastreamento da conta. Os eventos disponíveis dependem do Pixel ou da API de Conversões configurados para os anúncios. [Insights da Meta](https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights)

O funil mostra impressões, cliques no link, visualizações da página de destino, visualizações de conteúdo, adições ao carrinho, inícios de checkout, dados de pagamento adicionados e compras atribuídas. Os cartões mostram gasto, receita atribuída, ROAS, CTR do link, chegada à página, conversão do checkout e CPA. As taxas dividem as contagens de eventos do período. O consolidado monetário exige contas na mesma moeda.

## Conversões do checkout na Meta

Em **Projetos → Tracking → Pixels**, salve o Pixel e o token da API de Conversões do projeto. Abra **Testar eventos** no Gerenciador de Eventos da Meta, copie o código e use **Testar conexão com a Meta** no painel. A tela confirma o recebimento de um evento de diagnóstico.

O checkout associa os eventos do navegador e do servidor por ID. A confirmação do pagamento gera a compra no servidor. Para ativar a correspondência avançada, use **Configurações do projeto → Checkout → Correspondência avançada na Meta**. A API de Conversões pode usar dados de contato com hash no início do checkout e no evento de lead. O lead usa o mesmo ID no Pixel e na API de Conversões. O Pixel pode usá-los na compra confirmada. A configuração respeita o uso limitado de dados, Global Privacy Control e Do Not Track. [Parâmetros da API de Conversões](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/)

Em **Últimas Vendas**, o diagnóstico mostra se o navegador chamou o Pixel e quais campos foram usados. Confira o recebimento no Gerenciador de Eventos da Meta.

Se a página de vendas gerencia os próprios eventos da Meta, configure o script de tracking com `data-meta-mode="external"`. Nesse modo o script registra a atividade apenas para a instância e deixa os envios à Meta com a página. Para delegar apenas o evento de 50% de rolagem ao script, adicione também `data-scroll-pixel="script"`. A página deve manter o Pixel configurado para o mesmo projeto.

## Domínio público do checkout

Abra **Admin → Projetos → Configurações → Domínios** e salve o subdomínio de pagamentos da sua empresa depois de configurar DNS e HTTPS. `pay.estruturadigital-free.example.invalid` é um exemplo reservado. Troque-o pelo endereço real da sua instalação. Autorize esse endereço em `ALLOWED_ORIGINS` se o backend estiver em outro domínio.

Sirva os arquivos do build também no domínio de pagamento. Encaminhe `/checkout/:id` ao backend para gerar a prévia de compartilhamento. O backend usa `FRONTEND_URL` para carregar o HTML do build. Teste primeiro com uma oferta inexistente. A página deve informar que o checkout está indisponível e mostrar apenas a identidade padrão do Estrutura Digital Free. Cadastre seu próprio produto e oferta e confirme que só essa oferta fornece a imagem, o nome e a descrição da prévia.
