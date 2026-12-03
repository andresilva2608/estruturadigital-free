// Email service types

export interface EmailProviderConfig {
  provider: 'sendpulse' | 'smtp' | 'brevo' | 'resend';
  sendpulse?: {
    apiUserId: string;
    apiSecret: string;
    fromEmail: string;
    fromName: string;
  };
  smtp?: {
    host: string;
    port: number;
    user: string;
    password: string;
    fromEmail: string;
    fromName: string;
    secure?: boolean; // true for 465 (SSL), false for 587 (TLS)
  };
  brevo?: {
    apiKey: string;
    fromEmail: string;
    fromName: string;
  };
  resend?: {
    apiKey: string;
    fromEmail: string;
    fromName: string;
  };
}

export interface EmailMessage {
  to: string;
  toName?: string;
  subject: string;
  html: string;
}

export interface EmailSendResult {
  success: boolean;
  provider: string;
  messageId?: string;
  error?: string;
}

export type EmailEvent =
  | 'welcome'
  | 'manual_access'
  | 'password_reset'
  | 'admin_welcome'
  | 'comment_reply'
  | 'certificate_issued'
  | 'renewal_reminder';

export type EmailProviderName = 'sendpulse' | 'smtp' | 'brevo' | 'resend';

export interface NotificationPayload {
  event: EmailEvent;
  tenantId: string; // companyId
  projectId: string;
  recipientEmail: string;
  recipientName: string;
  recipientPhone?: string;
  variables: Record<string, string>;
}

export interface EmailTemplate {
  subject: string;
  htmlContent: string;
}

export interface TenantEmailSettings {
  provider: 'sendpulse' | 'smtp' | 'brevo' | 'resend' | null;
  sendpulse?: {
    apiUserSecretId?: string;
    apiSecretSecretId?: string;
    apiUserId?: string;
    apiSecret?: string;
    fromEmail: string;
    fromName: string;
  };
  smtp?: {
    host: string;
    port: number;
    user: string;
    passwordSecretId?: string;
    password?: string;
    fromEmail: string;
    fromName: string;
    secure?: boolean;
  };
  brevo?: {
    apiKeySecretId?: string;
    apiKey?: string;
    fromEmail: string;
    fromName: string;
  };
  resend?: {
    apiKeySecretId?: string;
    apiKey?: string;
    fromEmail: string;
    fromName: string;
  };
  isVerified?: boolean;
  lastTestedAt?: string;
  lastTestError?: string;
}

export interface SystemEmailSettings {
  activeProvider: 'sendpulse' | 'smtp' | 'brevo' | 'resend';
  sendpulse?: {
    apiUserSecretId?: string;
    apiSecretSecretId?: string;
    apiUserId?: string;
    apiSecret?: string;
    fromEmail: string;
    fromName: string;
  };
  smtp?: {
    host: string;
    port: number;
    user: string;
    passwordSecretId?: string;
    password?: string;
    fromEmail: string;
    fromName: string;
    secure?: boolean;
  };
  brevo?: {
    apiKeySecretId?: string;
    apiKey?: string;
    fromEmail: string;
    fromName: string;
  };
  resend?: {
    apiKeySecretId?: string;
    apiKey?: string;
    fromEmail: string;
    fromName: string;
  };
}
