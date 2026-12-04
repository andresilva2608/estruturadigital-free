import { adminProject, storeMetaToken } from '../../../utils/project-meta-token';
import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { createProjectSchema, updateProjectSchema, paginationSchema } from '../../../utils/validation';
import { z } from 'zod';

const router = Router();

// All routes require admin
router.use(authMiddleware(['admin', 'superadmin']));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

// GET /api/v1/projects
router.get('/', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const db = getDb();

    // Get all projects for this company
    const snapshot = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects')
      .get();

    // Sort in memory to avoid index requirements
    let allProjects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
    allProjects.sort((a: any, b: any) => {
      const aTime = a.createdAt?._seconds || a.createdAt?.seconds || 0;
      const bTime = b.createdAt?._seconds || b.createdAt?.seconds || 0;
      return bTime - aTime;
    });

    // Paginate in memory
    const start = (page - 1) * limit;
    const paginatedProjects = allProjects.slice(start, start + limit);

    // Enrich projects with stats
    const projects = await Promise.all(paginatedProjects.map(async (project: any) => {
      const projectId = project.id;

      // Get product count (excluding archived/soft-deleted)
      const productsSnap = await db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(projectId)
        .collection('products').get();
      const productsCount = productsSnap.docs.filter(
        (d: any) => d.data().status !== 'archived'
      ).length;

      // Get customer count
      const customersCount = await db
        .collection('customers')
        .where('projectId', '==', projectId)
        .count().get();

      return {
        ...adminProject(project),
        products: productsCount,
        customers: customersCount.data().count,
      };
    }));

    res.json({ data: projects, pagination: { page, limit, total: allProjects.length } });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/v1/projects/:id
router.get('/:id', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const doc = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(id)
      .get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json(adminProject({ ...doc.data(), id: doc.id, settings: doc.data()?.settings }));
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// GET /api/v1/projects/:id/stats
router.get('/:id/stats', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    // Get aggregated stats from cache collection
    const statsDoc = await db
      .collection('aggregates')
      .doc('companies').collection(req.companyId!)
      .doc('projects').collection(id)
      .doc('stats')
      .get();

    if (!statsDoc.exists) {
      // Calculate on-the-fly if no cache
      const productsSnap = await db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(id)
        .collection('products').get();
      const productsCount = productsSnap.docs.filter(
        (d: any) => d.data().status !== 'archived'
      ).length;

      const customersCount = await db
        .collection('customers')
        .where('projectId', '==', id)
        .count().get();

      // Real revenue + active students from paid orders in this project
      const ordersSnap = await db
        .collection('orders')
        .where('projectId', '==', id)
        .where('status', '==', 'paid')
        .get();
      const revenue = ordersSnap.docs.reduce((sum, o) => sum + (o.data().amount || 0), 0);
      const activeStudents = new Set(
        ordersSnap.docs.map(o => o.data().customerId).filter(Boolean)
      ).size;

      return res.json({
        productsCount,
        customersCount: customersCount.data().count,
        revenue,
        activeStudents,
      });
    }

    res.json(statsDoc.data());
  } catch (error) {
    console.error('Get project stats error:', error);
    res.status(500).json({ error: 'Failed to fetch project stats' });
  }
});

// POST /api/v1/projects
router.post('/', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    console.log('[Create Project] Company ID:', req.companyId);

    // Validate request data
    const data = createProjectSchema.parse(req.body);

    const db = getDb();

    // Check slug uniqueness
    console.log('[Create Project] Checking slug uniqueness for:', data.slug);
    try {
      const existingSlug = await db.collectionGroup('projects')
        .where('slug', '==', data.slug)
        .limit(1)
        .get();

      if (!existingSlug.empty) {
        console.log('[Create Project] Slug already exists');
        return res.status(400).json({ error: 'Slug already in use' });
      }
    } catch (slugError) {
      console.error('[Create Project] Slug check error (continuing anyway):', slugError);
      // Continue even if slug check fails - this might be an index issue
    }

    const now = new Date();
    const projectData = {
      name: data.name,
      slug: data.slug,
      companyId: req.companyId,
      status: data.status || 'active',
      domain: data.domain || null,
      integrations: {
        webhooks: [],
        n8nFlows: [],
        agents: [],
      },
      theme: data.theme || {},
      branding: data.branding || {},
      settings: storeMetaToken(data.settings || {}),
      createdAt: now,
      updatedAt: now,
    };

    // Enforce project limit
    const { checkProjectLimit } = await import('../../../middleware/limits');
    const limitCheck = await checkProjectLimit(req.companyId!);
    if (!limitCheck.allowed) {
      return res.status(403).json({
        error: 'Limite de projetos atingido',
        code: 'LIMIT_EXCEEDED',
        limit: limitCheck.limit,
        used: limitCheck.used,
      });
    }

    console.log('[Create Project] Writing to Firestore...');
    const docRef = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects')
      .add(projectData);

    console.log('[Create Project] Project created successfully with ID:', docRef.id);

    // Return serializable response
    const response = {
      id: docRef.id,
      name: data.name,
      slug: data.slug,
      companyId: req.companyId,
      status: data.status || 'active',
      domain: data.domain || null,
      integrations: { webhooks: [], n8nFlows: [], agents: [] },
      theme: data.theme || {},
      branding: data.branding || {},
      settings: projectData.settings,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    res.status(201).json(adminProject(response));
  } catch (error) {
    console.error('[Create Project] Error details:', error);
    if (error instanceof Error) {
      console.error('[Create Project] Error message:', error.message);
      console.error('[Create Project] Error stack:', error.stack);
    }
    if (error instanceof z.ZodError) {
      console.error('[Create Project] Validation error details:', error.errors);
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({
      error: 'Failed to create project',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// PUT /api/v1/projects/:id
router.put('/:id', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = updateProjectSchema.parse(req.body);
    const db = getDb();

    const docRef = db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(id);

    const project = await db.runTransaction(async tx => {
      const doc = await tx.get(docRef);
      if (!doc.exists) return null;
      const current = doc.data()!;
      const updateData = {
        ...data,
        ...(data.settings ? { settings: storeMetaToken(data.settings, current.settings?.fbAccessToken) } : {}),
        updatedAt: new Date(),
      };
      tx.update(docRef, updateData);
      return adminProject({ ...current, ...updateData, id });
    });
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// DELETE /api/v1/projects/:id
router.delete('/:id', tenantMiddleware(), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(id)
      .update({
        status: 'archived',
        archivedAt: new Date(),
        updatedAt: new Date(),
      });

    res.json({ success: true, message: 'Project archived' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

export default router;
