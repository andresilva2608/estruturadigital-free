import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../../../config/firebase';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';

const router = Router();

// POST /api/v1/leads - Create or update a lead (Public/Protected via apiKey or none)
// Ideally this should be protected or rate limited, but for checkout autosave it might be public
router.post('/', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().trim().toLowerCase().email(),
      previousEmail: z.string().trim().toLowerCase().email().optional(),
      name: z.string().optional(),
      phone: z.string().optional(),
      cpf: z.string().optional(),
      productId: z.string(),
      offerId: z.string().optional(),
      companyId: z.string(),
      projectId: z.string(),
      step: z.string().optional(),
      utm: z.object({
        source: z.string().optional(),
        medium: z.string().optional(),
        campaign: z.string().optional(),
        content: z.string().optional(),
        term: z.string().optional(),
      }).optional(),
      attribution: z.record(z.unknown()).optional(),
    });

    const { previousEmail, ...data } = schema.parse(req.body);
    const db = getDb();

    // Check existing lead
    const leadsRef = db.collection('leads');
    const existingSnap = await leadsRef
      .where('email', '==', data.email)
      .where('productId', '==', data.productId)
      .limit(1)
      .get();

    let leadId;
    const now = new Date().toISOString();

    if (existingSnap.empty) {
      const leadData = {
        ...data,
        status: 'new', // Kanban: new, contacting, negotiation, won, lost
        createdAt: now,
        updatedAt: now,
        lastInteraction: now,
        source: (data.attribution as any)?.source || data.utm?.source || 'direct',
        channel: (data.attribution as any)?.channel || 'direct',
        history: [{
          action: 'created',
          timestamp: now,
          details: data.attribution
            ? `Lead ${data.attribution.channel}/${data.attribution.source}`
            : 'Checkout abandonado iniciado',
        }],
      };
      // ID determinístico por e-mail+produto: o checkout dispara saves
      // concorrentes e o check acima não vê o doc do outro request — com o
      // mesmo ID, os dois caem no mesmo card (set é idempotente sob corrida)
      const leadKey = crypto
        .createHash('sha1')
        .update(`${data.productId}:${data.email}`)
        .digest('hex');
      await leadsRef.doc(leadKey).set(leadData, { merge: true });
      leadId = leadKey;
    } else {
      const doc = existingSnap.docs[0];
      leadId = doc.id;
      const current = doc.data();

      // If already won (customer), we might update last interaction but not revert status
      if (current.status === 'won') {
        await doc.ref.update({ 
          lastInteraction: now,
          updatedAt: now 
        });
        return res.json({ id: leadId, status: 'existing_customer' });
      }

      // Update contact info if provided. Etapa do funil só avança (saves
      // concorrentes/atrasados do checkout não podem regredir a label do card)
      const STEP_RANK: Record<string, number> = { email: 1, checkout_form: 2, personal_info: 2, payment: 3 };
      const stepAdvances = (STEP_RANK[data.step || ''] ?? 0) >= (STEP_RANK[current.step || ''] ?? 0);
      const updates: any = {
        updatedAt: now,
        lastInteraction: now,
        step: (data.step && stepAdvances ? data.step : current.step) || data.step,
      };
      if (data.name) updates.name = data.name;
      if (data.phone) updates.phone = data.phone;
      if (data.cpf) updates.cpf = data.cpf;
      if (data.utm && !current.utm) updates.utm = data.utm;
      if (data.attribution && !current.attribution) {
        updates.attribution = data.attribution;
        updates.source = data.attribution.source || current.source;
        updates.channel = data.attribution.channel || current.channel;
      }

      await doc.ref.update(updates);
    }

    // Trocou o e-mail no checkout: o card antigo (hash do e-mail anterior)
    // ficaria em Novos Leads. Arquiva se ainda não virou venda.
    const prev = previousEmail;
    if (prev && prev !== data.email) {
      try {
        const oldSnap = await leadsRef
          .where('email', '==', prev)
          .where('productId', '==', data.productId)
          .limit(5)
          .get();
        const nowIso = new Date().toISOString();
        await Promise.all(oldSnap.docs
          .filter((d) => d.id !== leadId && d.data().status !== 'won')
          .map((d) => d.ref.update({ status: 'archived', updatedAt: nowIso })));
      } catch (e) {
        console.warn('[leads] failed to archive previousEmail card:', e);
      }
    }

    res.json({ id: leadId, success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    console.error('Save lead error:', error);
    res.status(500).json({ error: 'Failed to save lead' });
  }
});

// GET /api/v1/leads - List leads (Admin)
router.get('/', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status, limit = '50' } = req.query;
    // req.companyId is injected by tenantMiddleware
    // Ensure companyId is available
    if (!req.companyId) {
       console.error('List leads error: companyId missing');
       return res.status(400).json({ error: 'Company ID is required' });
    }

    let query = db.collection('leads')
      .where('companyId', '==', req.companyId);

    if (req.projectId) {
      query = query.where('projectId', '==', req.projectId);
    }
    
    if (status && status !== 'all') {
      query = query.where('status', '==', status);
    }
    // 'archived' filtering done in-memory to avoid Firestore composite index requirement

    const snapshot = await query.limit(Number(limit)).get();

    let leads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Exclude archived leads from default listing (in-memory to avoid != index requirement)
    if (!status || status === 'all') {
      leads = leads.filter((l: any) => l.status !== 'archived');
    }

    leads = leads.sort((a: any, b: any) => {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    res.json(leads);
  } catch (error) {
    console.error('List leads error:', error);
    res.status(500).json({ error: 'Failed to list leads' });
  }
});

// PUT /api/v1/leads/:id/status - Kanban move (Admin)
router.put('/:id/status', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const db = getDb();

    if (!['new', 'contacting', 'negotiation', 'won', 'lost', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const leadRef = db.collection('leads').doc(id);
    const doc = await leadRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const leadData = doc.data();
    if (leadData?.companyId !== req.companyId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await leadRef.update({
      status,
      updatedAt: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Update lead status error:', error);
    res.status(500).json({ error: 'Failed to update lead status' });
  }
});

// PUT /api/v1/leads/:id - Update lead details (Admin)
router.put('/:id', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, email, phone, cpf } = req.body;
    const db = getDb();

    const leadRef = db.collection('leads').doc(id);
    const doc = await leadRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const leadData = doc.data();
    if (leadData?.companyId !== req.companyId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const updates: any = {
      updatedAt: new Date().toISOString(),
    };
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (phone !== undefined) updates.phone = phone;
    if (cpf !== undefined) updates.cpf = cpf;

    await leadRef.update(updates);

    res.json({ success: true });
  } catch (error) {
    console.error('Update lead error:', error);
    res.status(500).json({ error: 'Failed to update lead' });
  }
});

// DELETE /api/v1/leads/:id - Delete lead (Admin)
router.delete('/:id', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const leadRef = db.collection('leads').doc(id);
    const doc = await leadRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const leadData = doc.data();
    if (leadData?.companyId !== req.companyId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await leadRef.delete();

    res.json({ success: true });
  } catch (error) {
    console.error('Delete lead error:', error);
    res.status(500).json({ error: 'Failed to delete lead' });
  }
});

export default router;
