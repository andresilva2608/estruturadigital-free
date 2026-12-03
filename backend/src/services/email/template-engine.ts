import { EmailEvent, EmailTemplate } from './types';
import { getDb } from '../../config/firebase';

/**
 * Default system templates used when no custom template is configured.
 */
const DEFAULT_TEMPLATES: Record<EmailEvent, EmailTemplate> = {
  welcome: {
    subject: 'Bem-vindo(a) ao {{product_name}}! 🚀',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Bem-vindo! Seu acesso está pronto 🎉</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { color-scheme: light; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #ECEEF2; font-family: 'Plus Jakarta Sans', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .email-wrapper { width: 100%; background-color: #ECEEF2; padding: 36px 16px; }
    .email-container { max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 32px rgba(0, 0, 0, 0.09); }
    .header { background: linear-gradient(135deg, #1A1A2E 0%, #16213E 60%, #0F3460 100%); padding: 26px 40px; text-align: center; position: relative; overflow: hidden; }
    .header::before { content: ''; position: absolute; top: -50px; right: -50px; width: 180px; height: 180px; background: radial-gradient(circle, rgba(99,179,237,0.13) 0%, transparent 70%); border-radius: 50%; }
    .header::after { content: ''; position: absolute; bottom: -36px; left: -36px; width: 140px; height: 140px; background: radial-gradient(circle, rgba(154,117,234,0.10) 0%, transparent 70%); border-radius: 50%; }
    .project-logo { display: inline-block; position: relative; z-index: 1; }
    .project-logo-img { max-height: 34px; max-width: 160px; object-fit: contain; }
    .project-logo-text { font-size: 19px; font-weight: 800; color: #ffffff !important; letter-spacing: -0.3px; text-decoration: none; }
    .body { padding: 38px 48px 34px; }
    .greeting-badge { display: inline-flex; align-items: center; gap: 6px; background: #EEF6FF; color: #2563EB; font-size: 11px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; padding: 5px 13px; border-radius: 100px; margin-bottom: 16px; }
    .headline { font-size: 19px; font-weight: 700; color: #0F172A; line-height: 1.35; margin-bottom: 20px; letter-spacing: -0.2px; }
    .headline em { font-style: normal; color: #2563EB; }
    .intro-text { font-size: 14px; color: #475569; font-weight: 400; line-height: 1.7; margin-bottom: 26px; }
    .intro-text p + p { margin-top: 12px; }
    .section-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 10px; }
    .products-list { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; margin-bottom: 26px; }
    .product-item { display: flex; align-items: center; gap: 12px; padding: 13px 16px; border-bottom: 1px solid #E2E8F0; }
    .product-item:last-child { border-bottom: none; }
    .product-icon { width: 32px; height: 32px; background: linear-gradient(135deg, #DBEAFE, #EDE9FE); border-radius: 8px; display: none; align-items: center; justify-content: center; font-size: 14px; flex-shrink: 0; }
    .product-name { font-size: 14px; font-weight: 600; color: #1E293B; flex: 1; }
    .product-check { width: 20px; height: 20px; background: #22C55E; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: 700; flex-shrink: 0; }
    .cta-section { text-align: center; margin-bottom: 10px; }
    .cta-label { font-size: 13px; color: #475569; margin-bottom: 14px; line-height: 1.5; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(37, 99, 235, 0.30); }
    .password-notice { text-align: center; margin-top: 12px; font-size: 12px; color: #64748B; font-style: italic; }
    .password-section { text-align: center; margin-top: 28px; margin-bottom: 24px; }
    .password-hint { font-size: 14px; color: #475569; margin-bottom: 14px; line-height: 1.6; }
    .password-box { display: inline-block; background: linear-gradient(135deg, #EFF6FF, #EEF2FF); border: 2px dashed #93C5FD; border-radius: 12px; padding: 13px 36px; }
    .password-label { font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #2563EB; margin-bottom: 5px; }
    .password-value { font-size: 21px; font-weight: 800; color: #1D4ED8; letter-spacing: 0.3px; }
    .thanks-section { text-align: center; margin-bottom: 20px; }
    .thanks-text { font-size: 14px; color: #334155; line-height: 1.75; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; display: flex; align-items: center; justify-content: center; gap: 5px; flex-wrap: wrap; }
    .footer-heart { color: #F43F5E; font-size: 13px; }
    .footer-logo { display: inline-flex; align-items: center; text-decoration: none; vertical-align: middle; }
    .footer-logo img { height: 16px; object-fit: contain; vertical-align: middle; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .body { padding: 28px 22px 22px; }
      .headline { font-size: 16px; }
      .seller-section { padding: 22px 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
      .password-box { padding: 12px 20px; width: 100%; }
      .thanks-section { padding: 18px 16px; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="body">
      <div class="greeting-badge">🎉 Acesso liberado</div>
      <h1 class="headline">
        Olá, <em>{{student_name}}</em>!<br />
        Seja muito bem-vindo(a) a <em>{{tenant_name}}</em>.
      </h1>
      <div class="intro-text">
        <p>Estamos felizes em tê-lo(a) aqui.</p>
        <p>Seu acesso foi criado com sucesso e os conteúdos abaixo já estão disponíveis para você explorar:</p>
      </div>
      <div class="section-label">Sua compra inclui</div>
      <div class="products-list">
        <div class="product-item">
          <div class="product-icon"></div>
          <span class="product-name">{{product_name}}</span>
          <div class="product-check">✓</div>
        </div>
      </div>
      <div class="cta-section">
        <p class="cta-label">Clique abaixo para entrar diretamente na plataforma, sem precisar de senha:</p>
        <a href="{{magic_link}}" class="cta-button">Acessar minha conta agora</a>
      </div>
      <div class="password-section">
        <p class="password-hint">Prefere entrar com e-mail e senha? Use o e-mail informado na compra e sua <strong>senha padrão</strong> abaixo:</p>
        <div class="password-box">
          <div class="password-label">Senha de acesso</div>
          <div class="password-value">{{student_password}}</div>
        </div>
        <div class="password-notice">
          ⚠️ Recomendamos que você altere sua senha no primeiro acesso, na área do perfil.
        </div>
      </div>
      <div class="thanks-section">
        <p class="thanks-text">
          Aproveite ao máximo tudo o que preparamos para você. Cada conteúdo foi pensado com cuidado para transformar sua experiência. Bons estudos e bem-vindo(a) a esta jornada! 🚀
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Vendido por</div>
      <div class="seller-name">{{tenant_name}}</div>
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Feito com</span>
        <span class="footer-heart">♥</span>
        <span>por</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  manual_access: {
    subject: 'Seu acesso foi liberado — {{tenant_name}}',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Seu acesso foi liberado — {{tenant_name}}</title>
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
    .greeting-badge { display: inline-flex; align-items: center; gap: 6px; background: #F0FDF4; color: #16A34A; font-size: 11px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; padding: 5px 13px; border-radius: 100px; margin-bottom: 16px; }
    .headline { font-size: 19px; font-weight: 700; color: #0F172A; line-height: 1.35; margin-bottom: 20px; letter-spacing: -0.2px; }
    .headline em { font-style: normal; color: #2563EB; }
    .intro-text { font-size: 14px; color: #475569; line-height: 1.7; margin-bottom: 28px; }
    .product-highlight { display: flex; align-items: center; gap: 14px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 18px; margin-bottom: 30px; }
    .product-highlight-icon { width: 42px; height: 42px; background: linear-gradient(135deg, #DBEAFE, #EDE9FE); border-radius: 10px; display: none; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
    .product-highlight-info { flex: 1; }
    .product-highlight-label { font-size: 10px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; color: #64748B; margin-bottom: 3px; }
    .product-highlight-name { font-size: 15px; font-weight: 700; color: #1E293B; }
    .cta-section { text-align: center; margin-bottom: 10px; }
    .cta-label { font-size: 13px; color: #475569; margin-bottom: 14px; line-height: 1.5; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(37,99,235,0.30); }
    .password-section { text-align: center; margin-top: 28px; margin-bottom: 24px; }
    .password-hint { font-size: 14px; color: #475569; margin-bottom: 14px; line-height: 1.6; }
    .password-box { display: inline-block; background: linear-gradient(135deg, #EFF6FF, #EEF2FF); border: 2px dashed #93C5FD; border-radius: 12px; padding: 13px 36px; }
    .password-label { font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #2563EB; margin-bottom: 5px; }
    .password-value { font-size: 21px; font-weight: 800; color: #1D4ED8; letter-spacing: 0.3px; }
    .password-notice { text-align: center; margin-top: 12px; font-size: 12px; color: #64748B; font-style: italic; }
    .closing-section { text-align: center; margin-bottom: 20px; }
    .closing-text { font-size: 14px; color: #334155; line-height: 1.75; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; display: flex; align-items: center; justify-content: center; gap: 5px; flex-wrap: wrap; }
    .footer-heart { color: #F43F5E; font-size: 13px; }
    .footer-logo { display: inline-flex; align-items: center; text-decoration: none; vertical-align: middle; }
    .footer-logo img { height: 16px; object-fit: contain; vertical-align: middle; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .body { padding: 28px 22px 22px; }
      .headline { font-size: 16px; }
      .seller-section { padding: 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
      .password-box { padding: 12px 20px; width: 100%; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="body">
      <div class="greeting-badge">✅ Acesso liberado</div>
      <h1 class="headline">
        Olá, <em>{{student_name}}</em>!<br />
        Seu acesso foi liberado pelo administrador.
      </h1>
      <div class="intro-text">
        Você recebeu acesso aos seguintes produtos em <strong>{{tenant_name}}</strong>. Clique no botão abaixo para começar agora mesmo!
      </div>
      {{#each products}}
      <div class="product-highlight">
        <div class="product-highlight-icon"></div>
        <div class="product-highlight-info">
          <div class="product-highlight-label">Produto liberado</div>
          <div class="product-highlight-name">{{this}}</div>
        </div>
      </div>
      {{/each}}
      {{^if products}}
      <div class="product-highlight">
        <div class="product-highlight-icon"></div>
        <div class="product-highlight-info">
          <div class="product-highlight-label">Produto liberado</div>
          <div class="product-highlight-name">{{product_name}}</div>
        </div>
      </div>
      {{/if}}
      <div class="cta-section">
        <p class="cta-label">Clique abaixo para entrar diretamente, sem precisar de senha:</p>
        <a href="{{magic_link}}" class="cta-button">Acessar minha conta agora</a>
      </div>
      {{#if student_password}}
      <div class="password-section">
        <p class="password-hint">Prefere entrar com e-mail e senha? Acesse <a href="{{login_url}}" style="color: #2563EB; font-weight: 700; text-decoration: none; word-break: break-all;">{{login_url}}</a> e use o e-mail informado no cadastro com a <strong>senha padrão</strong> abaixo:</p>
        <div class="password-box">
          <div class="password-label">Senha de acesso</div>
          <div class="password-value">{{student_password}}</div>
        </div>
        <div class="password-notice">
          ⚠️ Recomendamos que você altere sua senha no primeiro acesso, na área do perfil.
        </div>
      </div>
      {{/if}}
      {{^if student_password}}
      <div class="password-section">
        <p class="password-hint">Prefere entrar com e-mail e senha? Acesse <a href="{{login_url}}" style="color: #2563EB; font-weight: 700; text-decoration: none; word-break: break-all;">{{login_url}}</a> e use o e-mail do cadastro com a <strong>senha que você já cadastrou</strong>. Esqueceu? Use o botão acima para entrar sem senha e redefina em Perfil → Segurança.</p>
      </div>
      {{/if}}
      <div class="closing-section">
        <p class="closing-text">
          Bom aprendizado! Estamos torcendo pelo seu progresso. 🚀
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Vendido por</div>
      <div class="seller-name">{{SELLER_RAZAO_SOCIAL}}</div>
      <div class="seller-cnpj">CNPJ: {{SELLER_CNPJ}}</div>
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Feito com</span>
        <span class="footer-heart">♥</span>
        <span>por</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  password_reset: {
    subject: 'Redefinição de senha - {{tenant_name}}',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Recupere seu acesso — {{tenant_name}}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { color-scheme: light; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #ECEEF2; font-family: 'Plus Jakarta Sans', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .email-wrapper { width: 100%; background-color: #ECEEF2; padding: 36px 16px; }
    .email-container { max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 32px rgba(0, 0, 0, 0.09); }
    .header { background: linear-gradient(135deg, #1A1A2E 0%, #16213E 60%, #0F3460 100%); padding: 26px 40px; text-align: center; position: relative; overflow: hidden; }
    .header::before { content: ''; position: absolute; top: -50px; right: -50px; width: 180px; height: 180px; background: radial-gradient(circle, rgba(99,179,237,0.13) 0%, transparent 70%); border-radius: 50%; }
    .header::after { content: ''; position: absolute; bottom: -36px; left: -36px; width: 140px; height: 140px; background: radial-gradient(circle, rgba(154,117,234,0.10) 0%, transparent 70%); border-radius: 50%; }
    .project-logo { display: inline-block; position: relative; z-index: 1; }
    .project-logo-img { max-height: 34px; max-width: 160px; object-fit: contain; }
    .project-logo-text { font-size: 19px; font-weight: 800; color: #ffffff !important; letter-spacing: -0.3px; text-decoration: none; }
    .body { padding: 38px 48px 34px; }
    .greeting-badge { display: inline-flex; align-items: center; gap: 6px; background: #FFF7ED; color: #EA580C; font-size: 11px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; padding: 5px 13px; border-radius: 100px; margin-bottom: 16px; }
    .headline { font-size: 19px; font-weight: 700; color: #0F172A; line-height: 1.35; margin-bottom: 20px; letter-spacing: -0.2px; }
    .headline em { font-style: normal; color: #2563EB; }
    .intro-text { font-size: 14px; color: #475569; font-weight: 400; line-height: 1.7; margin-bottom: 30px; }
    .intro-text p + p { margin-top: 12px; }
    .security-notice { display: flex; align-items: flex-start; gap: 12px; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 12px; padding: 14px 16px; margin-bottom: 28px; }
    .security-icon { font-size: 18px; flex-shrink: 0; margin-top: 1px; }
    .security-text { font-size: 13px; color: #92400E; line-height: 1.6; }
    .cta-section { text-align: center; margin-bottom: 10px; }
    .cta-label { font-size: 13px; color: #475569; margin-bottom: 14px; line-height: 1.5; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(37, 99, 235, 0.30); }
    .password-notice { text-align: center; margin-top: 12px; font-size: 12px; color: #64748B; font-style: italic; }
    .password-section { text-align: center; margin-top: 28px; margin-bottom: 24px; }
    .password-hint { font-size: 14px; color: #475569; margin-bottom: 14px; line-height: 1.6; }
    .password-box { display: inline-block; background: linear-gradient(135deg, #EFF6FF, #EEF2FF); border: 2px dashed #93C5FD; border-radius: 12px; padding: 13px 36px; }
    .password-label { font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #2563EB; margin-bottom: 5px; }
    .password-value { font-size: 21px; font-weight: 800; color: #1D4ED8; letter-spacing: 0.3px; }
    .closing-section { text-align: center; margin-bottom: 20px; }
    .closing-text { font-size: 14px; color: #334155; line-height: 1.75; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; display: flex; align-items: center; justify-content: center; gap: 5px; flex-wrap: wrap; }
    .footer-heart { color: #F43F5E; font-size: 13px; }
    .footer-logo { display: inline-flex; align-items: center; text-decoration: none; vertical-align: middle; }
    .footer-logo img { height: 16px; object-fit: contain; vertical-align: middle; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .body { padding: 28px 22px 22px; }
      .headline { font-size: 16px; }
      .seller-section { padding: 22px 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
      .password-box { padding: 12px 20px; width: 100%; }
      .security-notice { flex-direction: column; gap: 8px; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="body">
      <div class="greeting-badge">🔐 Recuperação de acesso</div>
      <h1 class="headline">
        Olá, <em>{{student_name}}</em>!<br />
        Recebemos uma solicitação para redefinir seu acesso.
      </h1>
      <div class="intro-text">
        <p>Não se preocupe, acontece com todo mundo. Preparamos duas formas para você entrar na plataforma agora mesmo.</p>
      </div>
      <div class="security-notice">
        <span class="security-icon">⚠️</span>
        <span class="security-text">Se você não solicitou a recuperação de acesso, ignore este e-mail. Sua conta permanece segura.</span>
      </div>
      <div class="cta-section">
        <p class="cta-label">A forma mais rápida: clique no botão abaixo para entrar diretamente, sem precisar de senha:</p>
        <a href="{{magic_link}}" class="cta-button">Acessar minha conta agora</a>
      </div>
      {{#if student_password}}
      <div class="password-section">
        <p class="password-hint">Prefere entrar com e-mail e senha? Use o e-mail informado na compra com a <strong>senha padrão</strong> abaixo:</p>
        <div class="password-box">
          <div class="password-label">Senha de acesso</div>
          <div class="password-value">{{student_password}}</div>
        </div>
        <div class="password-notice">
          ⚠️ Recomendamos que você altere sua senha no primeiro acesso, na área do perfil.
        </div>
      </div>
      {{/if}}
      {{^if student_password}}
      <div class="password-section">
        <p class="password-hint">Use o botão acima para entrar sem senha e, se quiser, defina uma nova senha em Perfil → Segurança. Sua senha anterior continua válida.</p>
      </div>
      {{/if}}
      <div class="closing-section">
        <p class="closing-text">
          Qualquer dúvida, entre em contato com o suporte da plataforma. Estamos aqui para ajudar! 💙
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Vendido por</div>
      <div class="seller-name">{{SELLER_RAZAO_SOCIAL}}</div>
      <div class="seller-cnpj">CNPJ: {{SELLER_CNPJ}}</div>
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Feito com</span>
        <span class="footer-heart">♥</span>
        <span>por</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  admin_welcome: {
    subject: 'Bem-vindo(a) à Estrutura Digital - {{tenant_name}}',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Bem-vindo(a) à Estrutura Digital!</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #F8FAFC; font-family: 'Plus Jakarta Sans', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .email-wrapper { width: 100%; background-color: #F8FAFC; padding: 40px 16px; }
    .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06); border: 1px solid #E2E8F0; }
    .header { background: #ffffff; padding: 32px 48px 0; text-align: center; }
    .project-logo-img { height: 40px; object-fit: contain; }
    .body { padding: 40px 48px; }
    .greeting-badge { display: inline-flex; align-items: center; gap: 8px; background: #EEF2FF; color: #4F46E5; font-size: 12px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; padding: 6px 16px; border-radius: 100px; margin-bottom: 24px; }
    .headline { font-size: 24px; font-weight: 800; color: #0F172A; line-height: 1.3; margin-bottom: 24px; letter-spacing: -0.5px; }
    .headline em { font-style: normal; color: #4F46E5; }
    .intro-text { font-size: 16px; color: #475569; font-weight: 400; line-height: 1.6; margin-bottom: 32px; }
    .intro-text p + p { margin-top: 16px; }
    .cta-section { text-align: center; margin-bottom: 40px; }
    .cta-label { font-size: 14px; color: #64748B; margin-bottom: 16px; }
    .cta-button { display: inline-block; background: #4F46E5; color: #ffffff !important; text-decoration: none; font-size: 16px; font-weight: 600; padding: 16px 40px; border-radius: 12px; transition: background 0.2s; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.2); }
    .login-info { background: #F8FAFC; border-radius: 16px; padding: 24px; margin-bottom: 16px; border: 1px solid #E2E8F0; }
    .login-label { font-size: 12px; font-weight: 600; text-transform: uppercase; color: #64748B; letter-spacing: 0.5px; margin-bottom: 8px; }
    .login-value { font-family: monospace; font-size: 16px; color: #0F172A; background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #E2E8F0; }
    .login-link { color: #4F46E5; word-break: break-all; font-size: 14px; text-decoration: none; }
    .support-box { background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 16px; padding: 24px; margin-top: 32px; }
    .support-title { font-weight: 700; color: #9A3412; margin-bottom: 8px; font-size: 16px; }
    .support-text { font-size: 14px; color: #9A3412; line-height: 1.6; }
    .closing-section { text-align: center; margin-top: 40px; }
    .closing-text { font-size: 16px; color: #334155; font-weight: 500; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .footer { background: #F8FAFC; padding: 32px 48px; text-align: center; }
    .footer-made { font-size: 14px; color: #64748B; margin-bottom: 16px; display: flex; align-items: center; justify-content: center; gap: 6px; }
    .footer-logo { font-weight: 700; color: #0F172A; text-decoration: none; }
    .footer-address { font-size: 12px; color: #94A3B8; line-height: 1.5; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 0; }
      .email-container { border-radius: 0; border: none; }
      .header { padding: 32px 24px 0; }
      .body { padding: 32px 24px; }
      .headline { font-size: 20px; }
      .footer { padding: 32px 24px; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        <img src="${process.env.FRONTEND_URL || 'http://localhost:5173'}/estrutura-icon-512.png" alt="Estrutura Digital" class="project-logo-img" />
      </div>
    </div>
    <div class="body">
      <div class="greeting-badge">🚀 Bem-vindo a bordo</div>
      <h1 class="headline">
        Olá, <em>{{admin_name}}</em>!<br />
        Sua plataforma <em>{{tenant_name}}</em> foi criada com sucesso.
      </h1>
      <div class="intro-text">
        <p>Estamos muito felizes em ter você conosco.</p>
        <p>Agora você tem em mãos uma ferramenta poderosa para gerenciar seus membros, conteúdos e vendas. Tudo pronto para começar?</p>
      </div>
      <div class="cta-section">
        <p class="cta-label">Clique no botão abaixo para acessar seu painel administrativo:</p>
        <a href="{{magic_link}}" class="cta-button">Acessar meu Painel</a>
      </div>
      <div class="login-info">
        <div class="login-label">Seu link de acesso direto:</div>
        <a href="{{magic_link}}" class="login-link">{{magic_link}}</a>
      </div>
      <div class="login-info">
        <div class="login-label">Seu e-mail de login:</div>
        <div class="login-value">{{admin_email}}</div>
      </div>
      <div class="login-info">
        <div class="login-label">Sua senha temporária:</div>
        <div class="login-value">{{admin_password}}</div>
      </div>
      <div class="support-box">
        <div class="support-title">Precisa de ajuda?</div>
        <p class="support-text">
          Nossa equipe de sucesso do cliente está pronta para te apoiar.
          <br />Acesse nossa <a href="http://localhost:5173" style="color: #2563EB; text-decoration: none; font-weight: 600;">Central de Ajuda</a> ou responda a este e-mail.
        </p>
      </div>
      <div class="closing-section">
        <p class="closing-text">
          Vamos construir algo incrível juntos! 🚀
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Enviado com carinho pela equipe</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
      <div class="footer-address">
        Estrutura Digital Tecnologia Ltda.<br />
        São Paulo, SP - Brasil
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  comment_reply: {
    subject: 'Novo comentário respondido - {{product_name}}',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Seu comentário recebeu uma resposta — {{tenant_name}}</title>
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
    .greeting-badge { display: inline-flex; align-items: center; gap: 6px; background: #FFF7ED; color: #EA580C; font-size: 11px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; padding: 5px 13px; border-radius: 100px; margin-bottom: 16px; }
    .headline { font-size: 19px; font-weight: 700; color: #0F172A; line-height: 1.35; margin-bottom: 20px; letter-spacing: -0.2px; }
    .headline em { font-style: normal; color: #2563EB; }
    .intro-text { font-size: 14px; color: #475569; line-height: 1.7; margin-bottom: 28px; }
    .context-card { background: #F8FAFC; border: 1px solid #E2E8F0; border-left: 4px solid #2563EB; border-radius: 12px; padding: 16px 18px; margin-bottom: 30px; }
    .context-label { font-size: 10px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; color: #64748B; margin-bottom: 4px; }
    .context-value { font-size: 15px; font-weight: 700; color: #1E293B; }
    .cta-section { text-align: center; margin-bottom: 20px; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(37,99,235,0.30); }
    .closing-section { text-align: center; margin-bottom: 20px; }
    .closing-text { font-size: 14px; color: #334155; line-height: 1.75; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; display: flex; align-items: center; justify-content: center; gap: 5px; flex-wrap: wrap; }
    .footer-heart { color: #F43F5E; font-size: 13px; }
    .footer-logo { display: inline-flex; align-items: center; text-decoration: none; vertical-align: middle; }
    .footer-logo img { height: 16px; object-fit: contain; vertical-align: middle; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .body { padding: 28px 22px 22px; }
      .headline { font-size: 16px; }
      .seller-section { padding: 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="body">
      <div class="greeting-badge">💬 Nova resposta</div>
      <h1 class="headline">
        Olá, <em>{{student_name}}</em>!<br />
        Seu comentário recebeu uma resposta.
      </h1>
      <div class="intro-text">
        Alguém respondeu ao seu comentário no produto abaixo. Clique no botão para ver a resposta completa e continuar a conversa!
      </div>
      <div class="context-card">
        <div class="context-label">Produto</div>
        <div class="context-value">{{product_name}}</div>
      </div>
      <div class="cta-section">
        <a href="{{magic_link}}" class="cta-button">Ver resposta agora</a>
      </div>
      <div class="closing-section">
        <p class="closing-text">
          Troca de ideias é parte do aprendizado. Bom estudo! 💙
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Vendido por</div>
      <div class="seller-name">{{SELLER_RAZAO_SOCIAL}}</div>
      <div class="seller-cnpj">CNPJ: {{SELLER_CNPJ}}</div>
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Feito com</span>
        <span class="footer-heart">♥</span>
        <span>por</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  certificate_issued: {
    subject: 'Seu certificado está pronto — {{tenant_name}}',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Seu certificado está pronto — {{tenant_name}}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { color-scheme: light; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #ECEEF2; font-family: 'Plus Jakarta Sans', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .email-wrapper { width: 100%; background-color: #ECEEF2; padding: 36px 16px; }
    .email-container { max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 32px rgba(0,0,0,0.09); }
    .header { background: linear-gradient(135deg, #1C1400 0%, #2D2000 55%, #3D2E00 100%); padding: 26px 40px; text-align: center; position: relative; overflow: hidden; }
    .header::before { content: ''; position: absolute; top: -50px; right: -50px; width: 180px; height: 180px; background: radial-gradient(circle, rgba(250,204,21,0.15) 0%, transparent 70%); border-radius: 50%; }
    .header::after { content: ''; position: absolute; bottom: -36px; left: -36px; width: 140px; height: 140px; background: radial-gradient(circle, rgba(251,146,60,0.12) 0%, transparent 70%); border-radius: 50%; }
    .project-logo { display: inline-block; position: relative; z-index: 1; }
    .project-logo-img { max-height: 34px; max-width: 160px; object-fit: contain; }
    .project-logo-text { font-size: 19px; font-weight: 800; color: #ffffff !important; letter-spacing: -0.3px; text-decoration: none; }
    .trophy-section { text-align: center; padding: 36px 48px 0; }
    .trophy-icon { font-size: 56px; line-height: 1; margin-bottom: 8px; display: block; }
    .confetti-strip { font-size: 20px; letter-spacing: 4px; opacity: 0.7; }
    .body { padding: 24px 48px 34px; }
    .greeting-badge { display: inline-flex; align-items: center; gap: 6px; background: #FEFCE8; color: #A16207; font-size: 11px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; padding: 5px 13px; border-radius: 100px; margin-bottom: 16px; }
    .headline { font-size: 21px; font-weight: 800; color: #0F172A; line-height: 1.3; margin-bottom: 20px; letter-spacing: -0.3px; }
    .headline em { font-style: normal; color: #2563EB; }
    .intro-text { font-size: 14px; color: #475569; line-height: 1.7; margin-bottom: 28px; }
    .achievement-card { background: linear-gradient(135deg, #FEFCE8, #FFF7ED); border: 1px solid #FDE68A; border-radius: 14px; padding: 18px 20px; margin-bottom: 30px; display: flex; align-items: center; gap: 14px; }
    .achievement-icon { width: 46px; height: 46px; background: linear-gradient(135deg, #FDE68A, #FED7AA); border-radius: 12px; display: none; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0; }
    .achievement-info { flex: 1; }
    .achievement-label { font-size: 10px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase; color: #92400E; margin-bottom: 3px; }
    .achievement-name { font-size: 15px; font-weight: 700; color: #1E293B; }
    .achievement-badge { background: #22C55E; color: white; font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 20px; letter-spacing: 0.5px; white-space: nowrap; flex-shrink: 0; }
    .cta-section { text-align: center; margin-bottom: 20px; }
    .cta-label { font-size: 13px; color: #475569; margin-bottom: 14px; line-height: 1.5; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #D97706 0%, #EA580C 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; letter-spacing: 0.1px; box-shadow: 0 4px 18px rgba(217,119,6,0.35); }
    .closing-section { text-align: center; margin-bottom: 20px; }
    .closing-text { font-size: 14px; color: #334155; line-height: 1.75; }
    .divider { border: none; border-top: 1px solid #E2E8F0; }
    .seller-section { padding: 26px 48px; text-align: center; }
    .seller-label { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #64748B; margin-bottom: 8px; }
    .seller-name { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 3px; }
    .seller-cnpj { font-size: 13px; color: #475569; margin-bottom: 4px; }
    .seller-project { font-size: 13px; font-weight: 600; color: #2563EB; }
    .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 40px; text-align: center; }
    .footer-made { font-size: 12px; color: #64748B; display: flex; align-items: center; justify-content: center; gap: 5px; flex-wrap: wrap; }
    .footer-heart { color: #F43F5E; font-size: 13px; }
    .footer-logo { display: inline-flex; align-items: center; text-decoration: none; vertical-align: middle; }
    .footer-logo img { height: 16px; object-fit: contain; vertical-align: middle; }
    @media only screen and (max-width: 600px) {
      .email-wrapper { padding: 20px 10px; }
      .header { padding: 20px 22px; }
      .trophy-section { padding: 28px 22px 0; }
      .body { padding: 20px 22px 24px; }
      .headline { font-size: 17px; }
      .achievement-card { flex-direction: column; text-align: center; }
      .seller-section { padding: 22px; }
      .footer { padding: 18px 22px; }
      .cta-button { display: block; text-align: center; padding: 14px 20px; }
    }
  </style>
</head>
<body>
<div class="email-wrapper">
  <div class="email-container">
    <div class="header">
      <div class="project-logo">
        {{#if logo_url}}<img class="project-logo-img" src="{{logo_url}}" alt="{{tenant_name}}" style="max-height: 46px; max-width: 206px; object-fit: contain; display: inline-block;" />{{/if}}{{^if logo_url}}<span class="project-logo-text" style="color: #ffffff !important; text-decoration: none;">{{tenant_name}}</span>{{/if}}
      </div>
    </div>
    <div class="trophy-section">
      <span class="trophy-icon">🏆</span>
      <div class="confetti-strip">🎉 🎊 🎉</div>
    </div>
    <div class="body">
      <div class="greeting-badge">🎓 Certificado disponível</div>
      <h1 class="headline">
        Parabéns, <em>{{student_name}}</em>!<br />
        Você concluiu o curso com sucesso.
      </h1>
      <div class="intro-text">
        Seu esforço e dedicação valeram a pena! Seu certificado de conclusão já está disponível e pronto para ser baixado ou compartilhado.
      </div>
      <div class="achievement-card">
        <div class="achievement-icon"></div>
        <div class="achievement-info">
          <div class="achievement-label">Curso concluído</div>
          <div class="achievement-name">{{product_name}}</div>
        </div>
        <div class="achievement-badge">✓ Concluído</div>
      </div>
      <div class="cta-section">
        <p class="cta-label">Seu certificado está esperando por você:</p>
        <a href="{{magic_link}}" class="cta-button">🎓 Acessar meu certificado</a>
      </div>
      <div class="closing-section">
        <p class="closing-text">
          Essa conquista é sua. Continue aprendendo, crescendo e inspirando as pessoas ao redor! ⭐
        </p>
      </div>
    </div>
    <div class="divider"></div>
    <div class="seller-section">
      <div class="seller-label">Vendido por</div>
      <div class="seller-name">{{SELLER_RAZAO_SOCIAL}}</div>
      <div class="seller-cnpj">CNPJ: {{SELLER_CNPJ}}</div>
      <div class="seller-project">{{tenant_name}}</div>
      {{#if support_email}}<div class="seller-contact" style="font-size: 13px; color: #475569; margin-top: 7px;">Fale com a gente: <a href="mailto:{{support_email}}" style="color: #2563EB; text-decoration: none; font-weight: 600;">{{support_email}}</a></div>{{/if}}
    </div>
    <div class="divider"></div>
    <div class="footer">
      <div class="footer-made">
        <span>Feito com</span>
        <span class="footer-heart">♥</span>
        <span>por</span>
        <span class="footer-logo">
          Estrutura Digital
        </span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
    `,
  },
  renewal_reminder: {
    subject: 'Seu acesso a {{product_name}} expira em breve ⏳',
    htmlContent: `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light">
  <title>Renove seu acesso — {{tenant_name}}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: #ECEEF2; font-family: 'Plus Jakarta Sans', Arial, sans-serif; }
    .email-wrapper { width: 100%; background-color: #ECEEF2; padding: 36px 16px; }
    .email-container { max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 32px rgba(0,0,0,0.09); }
    .header { background: linear-gradient(135deg, #1A1A2E 0%, #16213E 60%, #0F3460 100%); padding: 26px 40px; text-align: center; }
    .project-logo-img { max-height: 34px; max-width: 160px; object-fit: contain; }
    .project-logo-text { font-size: 19px; font-weight: 800; color: #ffffff !important; text-decoration: none; }
    .body { padding: 38px 48px 30px; }
    .title { font-size: 21px; font-weight: 800; color: #0F172A; margin-bottom: 14px; letter-spacing: -0.3px; }
    .text { font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px; }
    .highlight { background: #F1F5F9; border-radius: 12px; padding: 16px 18px; margin-bottom: 22px; }
    .highlight b { color: #0F172A; }
    .cta-section { text-align: center; margin-bottom: 10px; }
    .cta-button { display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #7C3AED 100%); color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 700; padding: 15px 36px; border-radius: 12px; box-shadow: 0 4px 18px rgba(37,99,235,0.30); }
    .footer { padding: 22px 48px 30px; text-align: center; border-top: 1px solid #EEF1F5; }
    .footer-text { font-size: 12px; color: #94A3B8; line-height: 1.5; }
    @media only screen and (max-width: 600px) { .body, .footer { padding-left: 24px; padding-right: 24px; } .cta-button { display: block; } }
  </style>
</head>
<body>
  <div class="email-wrapper">
    <div class="email-container">
      <div class="header">
        <span class="project-logo-text" style="color:#ffffff !important;text-decoration:none;">{{tenant_name}}</span>
      </div>
      <div class="body">
        <p class="title">Olá, {{student_name}}! 👋</p>
        <p class="text">Seu acesso ao <b>{{product_name}}</b> está chegando ao fim e queremos que você continue sem interrupções.</p>
        <div class="highlight">
          <p class="text" style="margin:0;">⏳ Seu acesso expira em <b>{{days_left}}</b>.</p>
          <p class="text" style="margin:6px 0 0;">Para continuar, renove por <b>{{price}}</b>{{period_suffix}}.</p>
        </div>
        <div class="cta-section">
          <a href="{{renewal_link}}" class="cta-button" style="display:inline-block;background:#2563EB;color:#ffffff !important;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;font-weight:700;padding:15px 28px;border-radius:8px;">Renovar meu acesso</a>
        </div>
        <p style="margin:18px 0 8px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#475569;">Você também pode abrir ou copiar este link para renovar:</p>
        <p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;word-break:break-all;overflow-wrap:anywhere;">
          <a href="{{renewal_link}}" style="color:#1D4ED8;text-decoration:underline;word-break:break-all;">{{renewal_link}}</a>
        </p>
      </div>
      <div class="footer">
        <p class="footer-text">Se você já renovou, pode ignorar este e-mail.<br />{{tenant_name}}</p>
      </div>
    </div>
  </div>
</body>
</html>
    `,
  },
};

/**
 * Replace {{variable}} placeholders in a string.
 * Supports basic loops with {{#each array}}...{{/each}} and conditionals {{^if array}}...{{/if}}
 */
export function renderTemplate(template: string, variables: Record<string, any>): string {
  // Inject global variables if not present
  const enhancedVariables = {
    ...variables,
    estruturadigital_logo_url: variables.estruturadigital_logo_url || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/estrutura-icon-512.png`,
    SELLER_RAZAO_SOCIAL: variables.SELLER_RAZAO_SOCIAL || variables.tenant_name,
    SELLER_CNPJ: variables.SELLER_CNPJ || '',
  };

  let rendered = template;

  // Handle {{#each array}}...{{/each}}
  rendered = rendered.replace(/\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (match, key, content) => {
    const list = enhancedVariables[key];
    if (Array.isArray(list) && list.length > 0) {
      return list.map(item => {
        // Replace {{this}} with item
        return content.replace(/\{\{this\}\}/g, item);
      }).join('');
    }
    return '';
  });

  // Handle {{#if key}}...{{/if}} (positive if: show when value is truthy / non-empty)
  rendered = rendered.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (match, key, content) => {
    const val = enhancedVariables[key];
    if (val && (!Array.isArray(val) || val.length > 0)) {
      return content;
    }
    return '';
  });

  // Handle {{^if array}}...{{/if}} (inverse if: show if array is empty or undefined)
  rendered = rendered.replace(/\{\{\^if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (match, key, content) => {
    const val = enhancedVariables[key];
    if (!val || (Array.isArray(val) && val.length === 0)) {
      return content;
    }
    return '';
  });

  // Handle standard variables {{key}}
  return rendered.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return enhancedVariables[key] ?? match;
  });
}

/**
 * Get the email template for a given event.
 * Priority: tenant custom → system default template.
 */
export async function getTemplate(
  event: EmailEvent,
  tenantId?: string
): Promise<EmailTemplate> {
  const db = getDb();

  // 1. Try tenant-specific template
  if (tenantId) {
    try {
      const tenantTemplate = await db
        .collection('email_templates')
        .doc(tenantId)
        .collection('templates')
        .doc(event)
        .get();

      if (tenantTemplate.exists) {
        const data = tenantTemplate.data() as any;
        const fallback = DEFAULT_TEMPLATES[event] || DEFAULT_TEMPLATES.welcome;
        const html = data.html_content || data.htmlContent || fallback?.htmlContent || '';
        return {
          subject: data.subject || fallback.subject,
          htmlContent: html,
        };
      }
    } catch (error) {
      console.warn(`Failed to fetch tenant template for ${event}:`, error);
    }
  }

  // 2. Try system template from Firestore
  try {
    const systemTemplate = await db
      .collection('email_templates')
      .doc('system')
      .collection('templates')
      .doc(event)
      .get();

    if (systemTemplate.exists) {
      const data = systemTemplate.data() as any;
      const fallback = DEFAULT_TEMPLATES[event] || DEFAULT_TEMPLATES.welcome;
      const html = data.html_content || data.htmlContent || fallback?.htmlContent || '';
      return {
        subject: data.subject || fallback.subject,
        htmlContent: html,
      };
    }
  } catch (error) {
    console.warn(`Failed to fetch system template for ${event}:`, error);
  }

  // 3. Fallback to hardcoded default
  return DEFAULT_TEMPLATES[event] || DEFAULT_TEMPLATES.welcome;
}

/**
 * List all available template types.
 */
export function getTemplateTypes(): Array<{ id: EmailEvent; label: string }> {
  return [
    { id: 'welcome', label: 'Boas-vindas (Venda Confirmada)' },
    { id: 'manual_access', label: 'Envio de Acesso Manual' },
    { id: 'password_reset', label: 'Recuperação de Senha' },
    { id: 'admin_welcome', label: 'Boas-vindas Admin' },
    { id: 'comment_reply', label: 'Comentário Respondido' },
    { id: 'certificate_issued', label: 'Certificado Emitido' },
  ];
}

/**
 * List available template variables.
 */
export function getTemplateVariables(): Array<{ key: string; description: string }> {
  return [
    { key: 'student_name', description: 'Nome do aluno' },
    { key: 'magic_link', description: 'Link de acesso' },
    { key: 'product_name', description: 'Nome do produto/curso' },
    { key: 'tenant_name', description: 'Nome da empresa/projeto' },
    { key: 'admin_name', description: 'Nome do administrador' },
    { key: 'student_password', description: 'Senha temporária gerada para o aluno' },
    { key: 'logo_url', description: 'URL do logo exibido no topo do email' },
    { key: 'estruturadigital_logo_url', description: 'URL do logo da Estrutura Digital' },
    { key: 'SELLER_RAZAO_SOCIAL', description: 'Razão social do vendedor' },
    { key: 'SELLER_CNPJ', description: 'CNPJ do vendedor' },
  ];
}
