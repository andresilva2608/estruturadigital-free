import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { getDb } from '../../../config/firebase';
import { authMiddleware } from '../../../middleware/auth';
import { testConnection } from '../../../services/email';
import { decryptSecret, encryptSecret } from '../../../utils/encryption';

const router = Router();
const providers = ['resend', 'brevo'] as const;
const providerSchema = z.enum(providers);
const connectionSchema = z.object({
  apiKey: z.string().trim().min(1).max(1024).optional(),
  fromEmail: z.string().trim().email(),
  fromName: z.string().trim().min(1).max(100),
});

function handle(action: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => void action(req, res).catch(next);
}

router.use('/email/tenant', authMiddleware('admin'));

router.get('/email/tenant', handle(async (req, res) => {
  const settings = (await getDb().collection('tenant_email_settings').doc(req.companyId!).get()).data();
  const connections = Object.fromEntries(providers.map(provider => {
    const config = settings?.[provider];
    return [provider, config ? {
      fromEmail: config.fromEmail,
      fromName: config.fromName,
      hasApiKey: Boolean(config.apiKey),
      verifiedAt: config.verifiedAt || null,
    } : null];
  }));
  res.set('Cache-Control', 'no-store').json({ provider: settings?.provider ?? null, connections });
}));

router.put('/email/tenant/:provider', handle(async (req, res) => {
  const provider = providerSchema.safeParse(req.params.provider);
  const input = connectionSchema.safeParse(req.body);
  if (!provider.success || !input.success) return res.status(400).json({ error: 'Confira o provedor, o remetente e a chave.' });

  const db = getDb();
  const ref = db.collection('tenant_email_settings').doc(req.companyId!);
  const { apiKey, fromEmail, fromName } = input.data;
  const saved = await db.runTransaction(async tx => {
    const existing = (await tx.get(ref)).data();
    const previous = existing?.[provider.data];
    const storedKey = apiKey ? encryptSecret(apiKey) : previous?.apiKey;
    if (!storedKey) return false;
    const changed = Boolean(apiKey) || previous.fromEmail !== fromEmail || previous.fromName !== fromName;
    tx.set(ref, {
      provider: existing?.provider ?? provider.data,
      [provider.data]: { fromEmail, fromName, apiKey: storedKey, verifiedAt: changed ? null : previous.verifiedAt ?? null },
    }, { merge: true });
    return true;
  });
  if (!saved) return res.status(400).json({ error: 'Informe a chave de API deste provedor.' });
  res.json({ success: true });
}));

router.put('/email/tenant', handle(async (req, res) => {
  const provider = providerSchema.safeParse(req.body?.provider);
  if (!provider.success) return res.status(400).json({ error: 'Escolha Resend ou Brevo.' });

  const ref = getDb().collection('tenant_email_settings').doc(req.companyId!);
  if (!(await ref.get()).get(`${provider.data}.apiKey`)) {
    return res.status(400).json({ error: 'Configure este provedor primeiro.' });
  }
  await ref.update({ provider: provider.data });
  res.json({ success: true });
}));

router.post('/email/tenant/:provider/test', handle(async (req, res) => {
  const provider = providerSchema.safeParse(req.params.provider);
  const recipient = z.string().email().safeParse(req.user?.email);
  if (!provider.success || !recipient.success) return res.status(400).json({ error: 'Confira o provedor e seu e-mail de administrador.' });
  const db = getDb();
  const ref = db.collection('tenant_email_settings').doc(req.companyId!);
  const config = (await ref.get()).get(provider.data);
  if (!config?.apiKey) return res.status(400).json({ error: 'Salve a conexão antes de testar.' });

  const result = await testConnection(provider.data, {
    apiKey: decryptSecret(config.apiKey), fromEmail: config.fromEmail, fromName: config.fromName,
    testRecipient: recipient.data,
  });
  if (!result.success) return res.status(422).json({ error: 'O provedor recusou o envio. Confira a chave e a verificação do remetente no provedor.' });

  await db.runTransaction(async tx => {
    const current = (await tx.get(ref)).get(provider.data);
    if (current?.apiKey === config.apiKey && current.fromEmail === config.fromEmail && current.fromName === config.fromName) {
      tx.update(ref, { [`${provider.data}.verifiedAt`]: new Date().toISOString() });
    }
  });
  res.json({ success: true });
}));

export default router;
