import { decryptSecret } from '../../utils/encryption';
/**
 * Central Email Service
 * Handles provider selection with tenant → global fallback logic.
 */

import { getDb } from '../../config/firebase';
import { getSecret } from '../../config/secrets';
import { sendViaSmtp, testSmtpConnection } from './smtp-provider';
import { sendViaSendPulse, testSendPulseConnection } from './sendpulse-provider';
import { sendViaBrevo } from './brevo-provider';
import { sendViaResend, testResendConnection } from './resend-provider';
import { getTemplate, renderTemplate } from './template-engine';
import {
  EmailSendResult,
  NotificationPayload,
  SystemEmailSettings,
  TenantEmailSettings,
  EmailProviderConfig,
} from './types';

/**
 * Resolve the email provider config using the fallback chain:
 * 1. Tenant-specific config (tenant_email_settings/{tenantId})
 * 2. Global system config (system_settings/email)
 */
async function resolveProviderConfig(tenantId: string): Promise<EmailProviderConfig | null> {
  const db = getDb();

  // 1. Try tenant config
  try {
    const tenantDoc = await db.collection('tenant_email_settings').doc(tenantId).get();
    if (tenantDoc.exists) {
      const tenantConfig = tenantDoc.data() as TenantEmailSettings;
      if (tenantConfig.provider) {
        const config = await hydrateConfig(tenantConfig);
        if (config) return config;
      }
    }
  } catch (error) {
    console.warn(`Failed to load tenant email config for ${tenantId}:`, error);
  }

  // 2. Fall back to global system config
  try {
    const globalDoc = await db.collection('system_settings').doc('email').get();
    if (globalDoc.exists) {
      const globalConfig = globalDoc.data() as SystemEmailSettings;
      const config = await hydrateGlobalConfig(globalConfig);
      if (config) return config;
    }
  } catch (error) {
    console.warn('Failed to load global email config:', error);
  }

  // 3. Last resort: env vars (RESEND_API_KEY + EMAIL_FROM)
  const resendApiKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM; // format: "Name <email@example.invalid>" or just "email@example.invalid"
  if (resendApiKey && emailFrom) {
    const match = emailFrom.match(/^(.+?)\s*<([^>]+)>$/);
    const fromEmail = match ? match[2].trim() : emailFrom.trim();
    const fromName = match ? match[1].trim() : 'Estrutura Digital';
    console.log('[email] Using RESEND_API_KEY env var as provider fallback');
    return { provider: 'resend', resend: { apiKey: resendApiKey, fromEmail, fromName } };
  }

  return null;
}

/**
 * Hydrate tenant config by fetching secrets from Secret Manager.
 */
async function hydrateConfig(settings: TenantEmailSettings): Promise<EmailProviderConfig | null> {
  if (settings.provider === 'smtp' && settings.smtp) {
    try {
      let password = settings.smtp.password;
      if (!password && settings.smtp.passwordSecretId) {
        password = await getSecret(settings.smtp.passwordSecretId);
      }
      if (!password) {
        throw new Error('No SMTP password configured');
      }
      return {
        provider: 'smtp',
        smtp: {
          host: settings.smtp.host,
          port: settings.smtp.port,
          user: settings.smtp.user,
          password,
          fromEmail: settings.smtp.fromEmail,
          fromName: settings.smtp.fromName,
          secure: settings.smtp.secure,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate tenant SMTP config:', error);
      return null;
    }
  }

  if (settings.provider === 'sendpulse' && settings.sendpulse) {
    try {
      let apiUserId = settings.sendpulse.apiUserId;
      let apiSecret = settings.sendpulse.apiSecret;
      if ((!apiUserId || !apiSecret) && settings.sendpulse.apiUserSecretId && settings.sendpulse.apiSecretSecretId) {
        [apiUserId, apiSecret] = await Promise.all([
          getSecret(settings.sendpulse.apiUserSecretId),
          getSecret(settings.sendpulse.apiSecretSecretId),
        ]);
      }
      if (!apiUserId || !apiSecret) {
        throw new Error('No SendPulse credentials configured');
      }
      return {
        provider: 'sendpulse',
        sendpulse: {
          apiUserId,
          apiSecret,
          fromEmail: settings.sendpulse.fromEmail,
          fromName: settings.sendpulse.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate tenant SendPulse config:', error);
      return null;
    }
  }

  if (settings.provider === 'brevo' && settings.brevo) {
    try {
      let apiKey = settings.brevo.apiKey ? decryptSecret(settings.brevo.apiKey) : undefined;
      if (!apiKey && settings.brevo.apiKeySecretId) {
        apiKey = await getSecret(settings.brevo.apiKeySecretId);
      }
      if (!apiKey) {
        throw new Error('No Brevo API key configured');
      }
      return {
        provider: 'brevo',
        brevo: {
          apiKey,
          fromEmail: settings.brevo.fromEmail,
          fromName: settings.brevo.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate tenant Brevo config:', error);
      return null;
    }
  }

  if (settings.provider === 'resend' && settings.resend) {
    try {
      let apiKey = settings.resend.apiKey ? decryptSecret(settings.resend.apiKey) : undefined;
      if (!apiKey && settings.resend.apiKeySecretId) {
        apiKey = await getSecret(settings.resend.apiKeySecretId);
      }
      if (!apiKey) {
        throw new Error('No Resend API key configured');
      }
      return {
        provider: 'resend',
        resend: {
          apiKey,
          fromEmail: settings.resend.fromEmail,
          fromName: settings.resend.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate tenant Resend config:', error);
      return null;
    }
  }

  return null;
}

/**
 * Hydrate global system config.
 */
async function hydrateGlobalConfig(settings: SystemEmailSettings): Promise<EmailProviderConfig | null> {
  const provider = settings.activeProvider;

  if (provider === 'smtp' && settings.smtp) {
    try {
      let password = settings.smtp.password;
      if (!password && settings.smtp.passwordSecretId) {
        password = await getSecret(settings.smtp.passwordSecretId);
      }
      if (!password) {
        throw new Error('No SMTP password configured');
      }
      return {
        provider: 'smtp',
        smtp: {
          host: settings.smtp.host,
          port: settings.smtp.port,
          user: settings.smtp.user,
          password,
          fromEmail: settings.smtp.fromEmail,
          fromName: settings.smtp.fromName,
          secure: settings.smtp.secure,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate global SMTP config:', error);
      return null;
    }
  }

  if (provider === 'sendpulse' && settings.sendpulse) {
    try {
      let apiUserId = settings.sendpulse.apiUserId;
      let apiSecret = settings.sendpulse.apiSecret;
      if ((!apiUserId || !apiSecret) && settings.sendpulse.apiUserSecretId && settings.sendpulse.apiSecretSecretId) {
        [apiUserId, apiSecret] = await Promise.all([
          getSecret(settings.sendpulse.apiUserSecretId),
          getSecret(settings.sendpulse.apiSecretSecretId),
        ]);
      }
      if (!apiUserId || !apiSecret) {
        throw new Error('No SendPulse credentials configured');
      }
      return {
        provider: 'sendpulse',
        sendpulse: {
          apiUserId,
          apiSecret,
          fromEmail: settings.sendpulse.fromEmail,
          fromName: settings.sendpulse.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate global SendPulse config:', error);
      return null;
    }
  }

  if (provider === 'brevo' && settings.brevo) {
    try {
      let apiKey = settings.brevo.apiKey;
      if (!apiKey && settings.brevo.apiKeySecretId) {
        apiKey = await getSecret(settings.brevo.apiKeySecretId);
      }
      if (!apiKey) {
        throw new Error('No Brevo API key configured');
      }
      return {
        provider: 'brevo',
        brevo: {
          apiKey,
          fromEmail: settings.brevo.fromEmail,
          fromName: settings.brevo.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate global Brevo config:', error);
      return null;
    }
  }

  if (provider === 'resend' && settings.resend) {
    try {
      let apiKey = settings.resend.apiKey;
      if (!apiKey && settings.resend.apiKeySecretId) {
        apiKey = await getSecret(settings.resend.apiKeySecretId);
      }
      if (!apiKey) {
        throw new Error('No Resend API key configured');
      }
      return {
        provider: 'resend',
        resend: {
          apiKey,
          fromEmail: settings.resend.fromEmail,
          fromName: settings.resend.fromName,
        },
      };
    } catch (error) {
      console.error('Failed to hydrate global Resend config:', error);
      return null;
    }
  }

  return null;
}

/**
 * Send an email using the resolved provider.
 */
async function sendEmail(
  config: EmailProviderConfig,
  to: string,
  toName: string | undefined,
  subject: string,
  html: string
): Promise<EmailSendResult> {
  if (config.provider === 'smtp' && config.smtp) {
    return sendViaSmtp(config.smtp, { to, toName, subject, html });
  }

  if (config.provider === 'sendpulse' && config.sendpulse) {
    return sendViaSendPulse(config.sendpulse, { to, toName, subject, html });
  }

  if (config.provider === 'brevo' && config.brevo) {
    return sendViaBrevo(config.brevo, { to, toName, subject, html });
  }

  if (config.provider === 'resend' && config.resend) {
    return sendViaResend(config.resend, { to, toName, subject, html });
  }

  return { success: false, provider: 'none', error: 'No provider configured' };
}

/**
 * Main entry point: process a notification event.
 * Resolves provider, fetches template, renders variables, sends email, logs result.
 */
export async function processNotification(payload: NotificationPayload): Promise<EmailSendResult> {
  const db = getDb();
  const logRef = db.collection('email_logs').doc();

  // Create initial log
  await logRef.set({
    event: payload.event,
    tenantId: payload.tenantId,
    projectId: payload.projectId,
    recipientEmail: payload.recipientEmail,
    recipientName: payload.recipientName,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  try {
    // 1. Resolve provider config (tenant → global fallback)
    const config = await resolveProviderConfig(payload.tenantId);
    if (!config) {
      await logRef.update({ status: 'failed', error: 'No email provider configured', updatedAt: new Date().toISOString() });
      return { success: false, provider: 'none', error: 'No email provider configured' };
    }

    // 2. Get template (tenant custom → system default)
    const template = await getTemplate(payload.event, payload.tenantId);

    // Fetch project details to get CNPJ and Razão Social if available
    let projectDetails: any = {};
    if (payload.projectId) {
      try {
        const projectDoc = await db.collection('companies').doc(payload.tenantId).collection('projects').doc(payload.projectId).get();
        if (projectDoc.exists) {
          projectDetails = projectDoc.data();
        }
      } catch (err) {
        console.warn('Failed to fetch project details for email:', err);
      }
    }

    // Prepare variables
    const variables = {
      ...payload.variables,
      // Logo do projeto no header (fundo escuro → prioriza logoDark, igual ao StudentLayout).
      // Sem isso, todos os e-mails saíam só com o logo-texto. O template usa {{#if logo_url}}.
      logo_url: payload.variables.logo_url || projectDetails.theme?.logoDark || projectDetails.theme?.logo || '',
      // Ensure these are passed down even if payload didn't have them
      SELLER_RAZAO_SOCIAL: payload.variables.SELLER_RAZAO_SOCIAL || projectDetails.razaoSocial || payload.variables.tenant_name || '',
      SELLER_CNPJ: payload.variables.SELLER_CNPJ || projectDetails.cnpj || '',
      // E-mail de contato no rodapé (por tenant). Prioriza o de checkout (público),
      // cai no de suporte. Template usa {{#if support_email}}.
      support_email: payload.variables.support_email
        || projectDetails.settings?.checkout?.email
        || projectDetails.settings?.support?.email
        || '',
    };

    // 3. Render template with variables
    // renderTemplate handles variable replacement including loop logic if implemented
    const subject = renderTemplate(template.subject, variables);
    const html = renderTemplate(template.htmlContent, variables);

    // 4. Send email
    const result = await sendEmail(config, payload.recipientEmail, payload.recipientName, subject, html);

    // 5. Update log
    await logRef.update({
      status: result.success ? 'sent' : 'failed',
      providerUsed: result.provider,
      messageId: result.messageId || null,
      error: result.error || null,
      sentAt: result.success ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });

    return result;
  } catch (error: any) {
    console.error('processNotification error:', error);
    await logRef.update({
      status: 'failed',
      error: error.message || 'Unknown error',
      updatedAt: new Date().toISOString(),
    });
    return { success: false, provider: 'unknown', error: error.message };
  }
}

/**
 * Test email connection for a given provider config.
 */
export async function testConnection(
  provider: 'smtp' | 'sendpulse' | 'brevo' | 'resend',
  config: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  if (provider === 'smtp') {
    const connectionResult = await testSmtpConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      fromEmail: config.fromEmail,
      fromName: config.fromName,
      secure: config.secure,
    });

    if (!connectionResult.success) {
      return connectionResult;
    }

    if (config.testRecipient) {
      const emailConfig: EmailProviderConfig = {
        provider: 'smtp',
        smtp: {
          host: config.host,
          port: config.port,
          user: config.user,
          password: config.password,
          fromEmail: config.fromEmail,
          fromName: config.fromName,
          secure: config.secure,
        },
      };

      const emailResult = await sendEmail(
        emailConfig,
        config.testRecipient,
        undefined,
        'Teste de conexão de email',
        '<p>Seu provedor de email está funcionando corretamente.</p>',
      );

      if (!emailResult.success) {
        return { success: false, error: emailResult.error || 'Envio de email de teste falhou' };
      }
    }

    return connectionResult;
  }

  if (provider === 'sendpulse') {
    const connectionResult = await testSendPulseConnection(config.apiUserId, config.apiSecret);

    if (!connectionResult.success) {
      return connectionResult;
    }

    if (config.testRecipient) {
      const emailConfig: EmailProviderConfig = {
        provider: 'sendpulse',
        sendpulse: {
          apiUserId: config.apiUserId,
          apiSecret: config.apiSecret,
          fromEmail: config.fromEmail,
          fromName: config.fromName,
        },
      };

      const emailResult = await sendEmail(
        emailConfig,
        config.testRecipient,
        undefined,
        'Teste de conexão de email',
        '<p>Seu provedor de email está funcionando corretamente.</p>',
      );

      if (!emailResult.success) {
        return { success: false, error: emailResult.error || 'Envio de email de teste falhou' };
      }
    }

    return connectionResult;
  }

  if (provider === 'brevo') {
    const to = config.testRecipient || config.fromEmail;
    if (!config.apiKey || !config.fromEmail || !config.fromName || !to) {
      return { success: false, error: 'Missing Brevo configuration for test' };
    }

    const result = await sendViaBrevo(
      {
        apiKey: config.apiKey,
        fromEmail: config.fromEmail,
        fromName: config.fromName,
      },
      {
        to,
        toName: undefined,
        subject: 'Teste de conexão de email',
        html: '<p>Seu provedor de email Brevo está funcionando corretamente.</p>',
      }
    );

    if (!result.success) {
      return { success: false, error: result.error || 'Falha ao testar Brevo' };
    }

    return { success: true };
  }

  if (provider === 'resend') {
    if (!config.apiKey || !config.fromEmail || !config.fromName) {
      return { success: false, error: 'Missing Resend configuration for test' };
    }

    if (!config.testRecipient) return testResendConnection(config.apiKey);

    // If testRecipient provided, send a real test email
    if (config.testRecipient) {
      const result = await sendViaResend(
        { apiKey: config.apiKey, fromEmail: config.fromEmail, fromName: config.fromName },
        {
          to: config.testRecipient,
          toName: undefined,
          subject: 'Teste de conexão de email',
          html: '<p>Seu provedor de email Resend está funcionando corretamente.</p>',
        },
      );
      if (!result.success) {
        return { success: false, error: result.error || 'Falha ao enviar email de teste via Resend' };
      }
    }

    return { success: true };
  }

  return { success: false, error: 'Unknown provider' };
}

/**
 * Send a platform-level system email (not tenant-specific).
 * Resolves global config, then falls back to RESEND_API_KEY env var.
 * Used for things like welcome emails when creating a new company.
 */
export async function sendSystemEmail(
  to: string,
  toName: string | undefined,
  subject: string,
  html: string,
): Promise<EmailSendResult> {
  let config: EmailProviderConfig | null = null;

  // Try global system config
  try {
    const globalDoc = await getDb().collection('system_settings').doc('email').get();
    if (globalDoc.exists) {
      config = await hydrateGlobalConfig(globalDoc.data() as SystemEmailSettings);
    }
  } catch {
    // non-fatal
  }

  // Fallback to env vars
  if (!config) {
    const resendApiKey = process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;
    if (resendApiKey && emailFrom) {
      const match = emailFrom.match(/^(.+?)\s*<([^>]+)>$/);
      const fromEmail = match ? match[2].trim() : emailFrom.trim();
      const fromName  = match ? match[1].trim() : 'Estrutura Digital';
      config = { provider: 'resend', resend: { apiKey: resendApiKey, fromEmail, fromName } };
    }
  }

  if (!config) {
    console.warn('[sendSystemEmail] No email provider configured — email not sent');
    return { success: false, provider: 'none', error: 'No email provider configured' };
  }

  return sendEmail(config, to, toName, subject, html);
}

// ── Campanhas (Estrutura Digital Ads Email Marketing) ──────────────────────────────────────
// Envio em lote resolve a config UMA vez por lote (não por destinatário) e o
// log por destinatário fica na fila da campanha (email_campaign_queue), não em
// email_logs — por isso estas duas funções expõem os internals de forma crua.

/**
 * Config de provedor para MARKETING, separada da transacional para a campanha
 * não consumir a cota dos e-mails de compra/senha/acesso. Resolução:
 * 1. `tenant_email_settings/{companyId}.marketingProjects.{projectId}` — cada
 *    PROJETO pode ter sua própria API (ex.: Brevo do a plataforma);
 * 2. `tenant_email_settings/{companyId}.marketing` — default da empresa;
 * 3. cadeia transacional (tenant → global → env).
 */
export async function getMarketingProviderConfig(tenantId: string, projectId?: string): Promise<EmailProviderConfig | null> {
  try {
    const data = (await getDb().collection('tenant_email_settings').doc(tenantId).get()).data() || {};
    const perProject = projectId
      ? (data.marketingProjects?.[projectId] as TenantEmailSettings | undefined)
      : undefined;
    if (perProject?.provider) {
      const config = await hydrateConfig(perProject);
      if (config) return config;
    }
    const marketing = data.marketing as TenantEmailSettings | undefined;
    if (marketing?.provider) {
      const config = await hydrateConfig(marketing);
      if (config) return config;
    }
  } catch (error) {
    console.warn(`Failed to load marketing email config for ${tenantId}:`, error);
  }
  return resolveProviderConfig(tenantId);
}

/** Envio direto com config já resolvida (worker de campanhas / teste). */
export async function sendEmailWithConfig(
  config: EmailProviderConfig,
  to: string,
  toName: string | undefined,
  subject: string,
  html: string,
): Promise<EmailSendResult> {
  return sendEmail(config, to, toName, subject, html);
}

export { getTemplate, renderTemplate, getTemplateTypes, getTemplateVariables } from './template-engine';
