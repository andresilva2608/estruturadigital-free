import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { verifyDomainOwnership } from '../../../utils/domainVerification';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin']));

const domainSchema = z.object({
  domain: z.string().min(1).optional(),
  appDomain: z.string().min(1).optional(),
  payDomain: z.string().min(1).optional(),
});

// GET /api/v1/domains
router.get('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const projectDoc = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .get();

    if (!projectDoc.exists) return res.status(404).json({ error: 'Project not found' });

    const data = projectDoc.data()!;
    res.json({
      data: [{
        id: req.projectId,
        domain: data.domain || null,
        appDomain: data.appDomain || null,
        payDomain: data.payDomain || null,
        slug: data.slug,
        defaultDomain: `localhost/p/${data.slug}`,
        verified: data.domainVerified || false,
      }],
    });
  } catch (error) {
    console.error('Get domains error:', error);
    res.status(500).json({ error: 'Failed to fetch domains' });
  }
});

// PUT /api/v1/domains/:id
router.put('/:id', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const parsed = domainSchema.parse(req.body);
    const db = getDb();

    const updates: Record<string, any> = { updatedAt: new Date().toISOString() };

    if (parsed.appDomain !== undefined) {
      updates.appDomain = parsed.appDomain;
    }
    if (parsed.payDomain !== undefined) {
      updates.payDomain = parsed.payDomain;
    }
    if (parsed.domain !== undefined) {
      updates.domain = parsed.domain;
      updates.domainVerified = false;
    }

    await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.params.id)
      .update(updates);

    res.json({ success: true, ...parsed });
  } catch (error) {
    console.error('Update domain error:', error);
    res.status(500).json({ error: 'Failed to update domain' });
  }
});

// POST /api/v1/domains/:id/verify
router.post('/:id/verify', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const projectDoc = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.params.id)
      .get();

    if (!projectDoc.exists) return res.status(404).json({ error: 'Project not found' });

    const { domain } = projectDoc.data()!;
    if (!domain) return res.status(400).json({ error: 'No custom domain configured' });

    const result = await verifyDomainOwnership(domain, req.params.id);

    await projectDoc.ref.update({
      domainVerified: result.verified,
      domainStatus: result.verified ? 'verified' : 'pending',
      domainVerifiedAt: result.verified ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });

    if (!result.verified) {
      return res.status(422).json({
        verified: false,
        domain: result.hostname,
        error: 'DNS verification failed',
        expected: result.expected,
        hint: 'Add the TXT record (or point a CNAME to localhost) and retry. DNS changes can take up to a few hours to propagate.',
      });
    }

    res.json({ verified: true, domain: result.hostname, method: result.method });
  } catch (error) {
    console.error('Verify domain error:', error);
    res.status(500).json({ error: 'Failed to verify domain' });
  }
});

export default router;
