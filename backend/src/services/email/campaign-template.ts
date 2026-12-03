/**
 * Layout de e-mail de CAMPANHA (Email Marketing do Estrutura Digital Ads).
 *
 * O admin escreve só o conteúdo (TipTap → HTML) + botão/imagem opcionais; aqui
 * embrulhamos no mesmo visual dos templates transacionais (header escuro com
 * logo, card 580px, rodapé com razão social) e acrescentamos o link de
 * descadastro — obrigatório em e-mail de marketing para não queimar o domínio.
 *
 * O HTML retornado ainda contém placeholders {{...}} (student_name, magic_link,
 * unsubscribe_url, logo_url, tenant_name, SELLER_*) — o chamador renderiza por
 * destinatário com renderTemplate(), reaproveitando o mini-Handlebars existente.
 */

export interface CampaignMessageContent {
  subject: string;
  preheader?: string;
  /** HTML do corpo escrito pelo admin (TipTap). Pode conter {{variáveis}}. */
  contentHtml: string;
  /** URL pública (GCS) de uma imagem de destaque opcional, exibida acima do texto. */
  imageUrl?: string;
  buttonText?: string;
  /** URL do botão. Aceita {{magic_link}} para link de acesso do aluno. */
  buttonUrl?: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildCampaignHtml(msg: CampaignMessageContent): string {
  const imageBlock = msg.imageUrl
    ? `<img class="hero-image" src="${esc(msg.imageUrl)}" alt="" style="width: 100%; border-radius: 12px; display: block; margin-bottom: 24px;" />`
    : '';

  // O href pode ser {{magic_link}} — o esc() não toca em chaves/underscores.
  const buttonAnchor = msg.buttonText && msg.buttonUrl
    ? `<a href="${esc(msg.buttonUrl)}" class="cta-button">${esc(msg.buttonText)}</a>`
    : '';

  // Posicionamento do botão: o admin pode marcar {{botao}} na copy para o botão
  // renderizar EXATAMENTE ali; sem marcador, ele vai centralizado no fim do corpo.
  let contentHtml = msg.contentHtml || '';
  const hasToken = /\{\{botao\}\}/.test(contentHtml);
  if (hasToken) {
    contentHtml = contentHtml.replace(
      /\{\{botao\}\}/g,
      buttonAnchor ? `<span class="cta-inline" style="display:inline-block;margin:8px 0;">${buttonAnchor}</span>` : ''
    );
  }
  const buttonBlock = !hasToken && buttonAnchor
    ? `
      <div class="cta-section" style="text-align: center; margin: 30px 0 14px;">
        ${buttonAnchor}
      </div>`
    : '';

  const preheaderBlock = msg.preheader
    ? `<span style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${esc(msg.preheader)}</span>`
    : '';

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${esc(msg.subject)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { color-scheme: light; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #ECEEF2; font-family: 'Plus Jakarta Sans', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .email-wrapper { width: 100%; background-color: #ECEEF2; padding: 36px 16px; }
    .email-container { max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 32px rgba(0,0,0,0.09); }
    .header { background: linear-gradient(135deg, #1A1A2E 0%, #16213E 60%, #0F3460 100%); padding: 26px 40px; text-align: center; position: relative; overflow: hidden; }
    .header::before { content: ''; position: absolute; top: -50px; right: -50px; width: 180px; height: 180px; background: radial-gradient(circle, rgba(99,179,237,0.13) 0%, transparent 70%); border-radius: 50%; }
    .header::after { content: ''; position: absolute; bottom: -36px; left: -36px; width: 140px; height: 140px; background: radial-gradient(circle, rgba(154,117,234,0.10) 0%, transparent 70%); border-radius: 50%; }
    .project-logo { display: inline-block; position: relative; z-index: 1; }
    .project-logo-img { max-height: 34px; max-width: 160px; object-fit: contain; }
    .project-logo-text { font-size: 19px; font-weight: 800; color: #ffffff !important; letter-spacing: -0.3px; text-decoration: none; }
    .body { padding: 38px 48px 34px; }
    .cc { font-size: 14px; color: #334155; line-height: 1.75; }
    .cc p { margin-bottom: 14px; }
    .cc h2 { font-size: 19px; font-weight: 700; color: #0F172A; letter-spacing: -0.2px; margin: 22px 0 12px; line-height: 1.35; }
    .cc h3 { font-size: 16px; font-weight: 700; color: #1E293B; margin: 18px 0 10px; line-height: 1.4; }
    .cc ul, .cc ol { margin: 0 0 14px 22px; }
    .cc li { margin-bottom: 6px; }
    .cc a { color: #2563EB; font-weight: 600; text-decoration: none; }
    .cc strong { color: #0F172A; }
    .cc blockquote { border-left: 3px solid #C7D2FE; padding: 4px 0 4px 14px; margin: 0 0 14px; color: #475569; font-style: italic; }
    .cc code { background: #F1F5F9; border-radius: 4px; padding: 1px 6px; font-size: 13px; }
    .cc hr { border: none; border-top: 1px solid #E2E8F0; margin: 18px 0; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(37,99,235,0.30); }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; }
    .footer-unsub { font-size: 12px; color: #94A3B8; margin-top: 8px; }
    .footer-unsub a { color: #64748B; text-decoration: underline; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .body { padding: 28px 22px 22px; }
      .seller-section { padding: 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
    }
  </style>
</head>
<body>
${preheaderBlock}
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="body">
      ${imageBlock}
      <div class="cc">
${contentHtml}
      </div>
      ${buttonBlock}
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Enviado por</div>
      <div class="seller-name">{{SELLER_RAZAO_SOCIAL}}</div>
      {{#if SELLER_CNPJ}}<div class="seller-cnpj">CNPJ: {{SELLER_CNPJ}}</div>{{/if}}
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">Feito com ♥ por Estrutura Digital</div>
      <div class="footer-unsub">Não quer mais receber estes e-mails? <a href="{{unsubscribe_url}}">Descadastre-se aqui</a>.</div>
    </div>
  </div>
</div>
</body>
</html>
`;
}
