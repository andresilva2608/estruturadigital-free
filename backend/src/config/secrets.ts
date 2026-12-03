import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

let client: SecretManagerServiceClient | null = null;
const secretCache: Map<string, string> = new Map();

function getClient(): SecretManagerServiceClient {
  if (!client) {
    client = new SecretManagerServiceClient();
  }
  return client;
}

export async function getSecret(secretName: string): Promise<string> {
  if (process.env[secretName]) return process.env[secretName]!;
  if (process.env.FIRESTORE_EMULATOR_HOST) throw new Error(`Segredo não configurado localmente: ${secretName}`);
  if (secretCache.has(secretName)) {
    return secretCache.get(secretName)!;
  }

  const projectId = process.env.GOOGLE_PROJECT_ID;
  const name = `projects/${projectId}/secrets/${secretName}/versions/latest`;

  try {
    const [version] = await getClient().accessSecretVersion({ name });
    const payload = version.payload?.data?.toString() || '';
    secretCache.set(secretName, payload);
    return payload;
  } catch (error) {
    console.error(`Failed to access secret ${secretName}:`, error);
    throw error;
  }
}

export async function getJwtSecret(): Promise<string> {
  const secretName = process.env.SECRET_JWT_KEY || 'JWT_SECRET';
  return getSecret(secretName);
}

export async function getWebhookSigningSecret(): Promise<string> {
  const secretName = process.env.SECRET_WEBHOOK_SIGNING || 'OUTBOUND_WEBHOOK_SIGNING_SECRET';
  return getSecret(secretName);
}

export function clearSecretCache(): void {
  secretCache.clear();
}
