/**
 * Resend email provider (https://resend.com)
 * Uses the Resend REST API directly — no SDK dependency required.
 */

import { EmailMessage, EmailSendResult } from './types';

export interface ResendConfig {
  apiKey: string;
  fromEmail: string;
  fromName: string;
}

export async function sendViaResend(
  config: ResendConfig,
  message: EmailMessage,
): Promise<EmailSendResult> {
  const from = `${config.fromName} <${config.fromEmail}>`;
  const to = message.toName ? `${message.toName} <${message.to}>` : message.to;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: message.subject,
        html: message.html,
      }),
    });

    const body = await response.json() as any;

    if (!response.ok) {
      const errMsg = body?.message || body?.error || `HTTP ${response.status}`;
      console.error('[Resend] Send failed:', errMsg);
      return { success: false, provider: 'resend', error: errMsg };
    }

    return { success: true, provider: 'resend', messageId: body.id };
  } catch (err: any) {
    console.error('[Resend] Unexpected error:', err);
    return { success: false, provider: 'resend', error: err.message || 'Unknown error' };
  }
}

/**
 * Validate a Resend API key by calling the /domains endpoint (read-only, safe).
 */
export async function testResendConnection(apiKey: string): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch('https://api.resend.com/domains', {
      headers: { 'Authorization': `Bearer ${apiKey}` },
    });

    if (response.status === 401) {
      return { success: false, error: 'API key inválida ou sem permissão' };
    }
    if (!response.ok) {
      return { success: false, error: `Resend retornou HTTP ${response.status}` };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Falha ao conectar com Resend' };
  }
}
