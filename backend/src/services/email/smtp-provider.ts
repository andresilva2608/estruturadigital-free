import { EmailMessage, EmailSendResult } from './types';

interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  fromEmail: string;
  fromName: string;
  secure?: boolean;
}

/**
 * Send email via SMTP using nodemailer.
 * nodemailer must be installed: npm install nodemailer @types/nodemailer
 */
export async function sendViaSmtp(
  config: SmtpConfig,
  message: EmailMessage
): Promise<EmailSendResult> {
  try {
    const nodemailer = await import('nodemailer');

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure ?? config.port === 465,
      auth: {
        user: config.user,
        pass: config.password,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to: message.toName ? `"${message.toName}" <${message.to}>` : message.to,
      subject: message.subject,
      html: message.html,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'MIME-Version': '1.0',
      },
    });

    return {
      success: true,
      provider: 'smtp',
      messageId: info.messageId,
    };
  } catch (error: any) {
    console.error('SMTP send error:', error);
    return {
      success: false,
      provider: 'smtp',
      error: error.message || 'SMTP send failed',
    };
  }
}

/**
 * Test SMTP connection without sending an email.
 */
export async function testSmtpConnection(config: SmtpConfig): Promise<{ success: boolean; error?: string }> {
  try {
    const nodemailer = await import('nodemailer');

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure ?? config.port === 465,
      auth: {
        user: config.user,
        pass: config.password,
      },
      connectionTimeout: 10000,
    });

    await transporter.verify();
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || 'Connection failed' };
  }
}
