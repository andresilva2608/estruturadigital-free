import { EmailMessage, EmailSendResult } from './types';

interface SendPulseConfig {
  apiUserId: string;
  apiSecret: string;
  fromEmail: string;
  fromName: string;
}

interface SendPulseAuthResponse {
  access_token: string;
  expires_in: number;
}

interface SendPulseSendResponse {
  id?: string;
  result?: { id?: string };
}

// In-memory token cache per API user
const tokenCache: Map<string, { token: string; expiresAt: number }> = new Map();

/**
 * Authenticate with SendPulse OAuth2 and cache the token.
 */
async function getAccessToken(apiUserId: string, apiSecret: string): Promise<string> {
  const cacheKey = apiUserId;
  const cached = tokenCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.token;
  }

  const response = await fetch('https://api.sendpulse.com/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: apiUserId,
      client_secret: apiSecret,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`SendPulse auth failed: ${response.status} - ${errorBody}`);
  }

  const data = await response.json() as SendPulseAuthResponse;
  const token = data.access_token;
  // Expire 5 minutes early to be safe
  const expiresAt = Date.now() + (data.expires_in - 300) * 1000;

  tokenCache.set(cacheKey, { token, expiresAt });
  return token;
}

/**
 * Send email via SendPulse SMTP API.
 */
export async function sendViaSendPulse(
  config: SendPulseConfig,
  message: EmailMessage
): Promise<EmailSendResult> {
  try {
    const token = await getAccessToken(config.apiUserId, config.apiSecret);

    const textFallback = (message.html || '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const response = await fetch('https://api.sendpulse.com/smtp/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        email: {
          from: { name: config.fromName, email: config.fromEmail },
          to: [{ name: message.toName || message.to, email: message.to }],
          subject: message.subject,
          html: message.html,
          text: textFallback || undefined,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`SendPulse send failed: ${response.status} - ${errorBody}`);
    }

    const data = await response.json() as SendPulseSendResponse;

    return {
      success: true,
      provider: 'sendpulse',
      messageId: data.id || data.result?.id,
    };
  } catch (error: any) {
    console.error('SendPulse send error:', error);
    return {
      success: false,
      provider: 'sendpulse',
      error: error.message || 'SendPulse send failed',
    };
  }
}

/**
 * Test SendPulse connection by authenticating.
 */
export async function testSendPulseConnection(
  apiUserId: string,
  apiSecret: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await getAccessToken(apiUserId, apiSecret);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || 'Authentication failed' };
  }
}
