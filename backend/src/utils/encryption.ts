/**
 * AES-256-GCM encryption helpers for sensitive data at rest (API keys, tokens).
 * Uses PAYMENTS_ENCRYPTION_KEY env var (32-byte hex string).
 *
 * Encrypted format (base64): [ iv(12) | authTag(16) | ciphertext ]
 * Prefix "enc:" distinguishes encrypted values from plaintext in Firestore.
 */
import crypto from 'crypto';

const ENCRYPTED_PREFIX = 'enc:';

function getKey(): Buffer {
  const raw = process.env.PAYMENTS_ENCRYPTION_KEY || '';
  if (!raw) throw new Error('PAYMENTS_ENCRYPTION_KEY not set');
  const key = Buffer.from(raw, 'hex');
  if (key.length !== 32) throw new Error('PAYMENTS_ENCRYPTION_KEY must be 32 bytes (64 hex chars)');
  return key;
}

export function encryptSecret(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ENCRYPTED_PREFIX + Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptSecret(value: string): string {
  if (!value.startsWith(ENCRYPTED_PREFIX)) return value; // legacy plaintext passthrough
  const buf = Buffer.from(value.slice(ENCRYPTED_PREFIX.length), 'base64');
  const key = getKey();
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const encrypted = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(encrypted).toString('utf8') + decipher.final('utf8');
}

/** Returns true if the value is already encrypted */
export function isEncrypted(value: string): boolean {
  return value.startsWith(ENCRYPTED_PREFIX);
}
