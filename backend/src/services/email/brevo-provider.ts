import { EmailMessage, EmailSendResult } from './types';

interface BrevoConfig {
  apiKey: string;
  fromEmail: string;
  fromName: string;
}

export async function sendViaBrevo(
  config: BrevoConfig,
  message: EmailMessage
): Promise<EmailSendResult> {
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: config.fromName,
          email: config.fromEmail,
        },
        to: [
          {
            email: message.to,
            name: message.toName || message.to,
          },
        ],
        subject: message.subject,
        htmlContent: message.html,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Brevo send failed: ${response.status} - ${errorBody}`);
    }

    const data = (await response.json()) as { messageId?: string };

    return {
      success: true,
      provider: 'brevo',
      messageId: data.messageId,
    };
  } catch (error: any) {
    console.error('Brevo send error:', error);
    return {
      success: false,
      provider: 'brevo',
      error: error.message || 'Brevo send failed',
    };
  }
}
