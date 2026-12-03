import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware } from '../../../middleware/tenant';
import { z } from 'zod';
import { getVapidPublicKey, saveSubscription, removeSubscription, sendToCompany, type PushSubscriptionJSON } from '../../../services/push';
import { getDb } from '../../../config/firebase';
import { cacheKey, invalidatePrefix } from '../../../utils/ttl-cache';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin', 'student']));

const subscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
  }),
});

// GET /api/v1/push/vapid-public-key
router.get('/vapid-public-key', async (_req: Request, res: Response) => {
  try {
    const publicKey = await getVapidPublicKey();
    res.json({ publicKey });
  } catch (error) {
    console.error('Get VAPID key error:', error);
    res.status(500).json({ error: 'Failed to get VAPID public key' });
  }
});

// POST /api/v1/push/subscribe
router.post('/subscribe', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    if (!req.companyId) return res.status(400).json({ error: 'Company context required' });
    const { subscription } = subscriptionSchema.parse(req.body);
    await saveSubscription(req.companyId, subscription as PushSubscriptionJSON, {
      userId: req.user?.id,
      userAgent: req.headers['user-agent'],
      role: req.user?.role,
      projectId: req.user?.projectId,
      customerId: req.user?.customerId || (req.user?.role === 'student' ? req.user.id : undefined),
    });
    if (req.user?.role === 'student') {
      const customerId = req.user.customerId || req.user.id;
      await getDb().collection('customers').doc(customerId).update({
        'notificationPrefs.push': true,
        pushConsentAt: new Date().toISOString(),
        pushConsentVersion: 'student-push-v1',
        pushConsentSource: 'browser-permission',
        updatedAt: new Date().toISOString(),
      });
      invalidatePrefix(`${cacheKey('push-audience', req.companyId)}:`);
    }
    res.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid subscription', details: error.errors });
    console.error('Push subscribe error:', error);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

// POST /api/v1/push/unsubscribe
router.post('/unsubscribe', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    if (!req.companyId) return res.status(400).json({ error: 'Company context required' });
    const endpoint = req.body?.endpoint;
    if (!endpoint) return res.status(400).json({ error: 'endpoint is required' });
    await removeSubscription(req.companyId, endpoint);
    invalidatePrefix(`${cacheKey('push-audience', req.companyId)}:`);
    res.json({ success: true });
  } catch (error) {
    console.error('Push unsubscribe error:', error);
    res.status(500).json({ error: 'Failed to unsubscribe' });
  }
});

// POST /api/v1/push/test - send a test notification to this company's devices
router.post('/test', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    if (!['admin', 'superadmin'].includes(req.user?.role || '')) {
      return res.status(403).json({ error: 'Only administrators can send a company test push' });
    }
    if (!req.companyId) return res.status(400).json({ error: 'Company context required' });
    const result = await sendToCompany(req.companyId, {
      title: 'Notificações ativadas 🔔',
      body: 'Você receberá um alerta aqui a cada nova venda.',
      url: '/admin/customers',
      tag: 'estruturadigitalFree-test',
    });
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Push test error:', error);
    res.status(500).json({ error: 'Failed to send test push' });
  }
});

export default router;
