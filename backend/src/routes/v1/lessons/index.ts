import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin']));

const lessonSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(''),
  order: z.number().optional().default(0),
  status: z.enum(['draft', 'published']).optional().default('published'),
  isPublished: z.boolean().optional(),
  isFree: z.boolean().optional(),
  content: z.record(z.any()).optional(),
  contentBlocks: z.array(z.object({
    id: z.string(),
    type: z.enum(['video', 'text', 'pdf', 'audio', 'embed', 'quiz', 'download', 'link']),
    order: z.number(),
    data: z.record(z.any()),
  })).optional().default([]),
  // Accept these in body for convenience (frontend sends them here)
  moduleId: z.string().optional(),
  submoduleId: z.string().optional(),
  productId: z.string().optional(),
});

// Helper to get productId/moduleId from query OR body
function getContextParams(req: Request) {
  return {
    productId: (req.query.productId || req.body.productId) as string,
    moduleId: (req.query.moduleId || req.body.moduleId) as string,
    submoduleId: (req.query.submoduleId || req.body.submoduleId) as string | undefined,
  };
}

// Helper to find a lesson doc by ID across all modules
async function findLessonDoc(db: FirebaseFirestore.Firestore, companyId: string, lessonId: string) {
  const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
  for (const projDoc of projectsSnap.docs) {
    const productsSnap = await projDoc.ref.collection('products').get();
    for (const prodDoc of productsSnap.docs) {
      const modulesSnap = await prodDoc.ref.collection('modules').get();
      for (const modDoc of modulesSnap.docs) {
        // Check direct lessons
        const lessonDoc = await modDoc.ref.collection('lessons').doc(lessonId).get();
        if (lessonDoc.exists) return lessonDoc;
        // Check submodule lessons
        const submodulesSnap = await modDoc.ref.collection('submodules').get();
        for (const subDoc of submodulesSnap.docs) {
          const subLessonDoc = await subDoc.ref.collection('lessons').doc(lessonId).get();
          if (subLessonDoc.exists) return subLessonDoc;
        }
      }
    }
  }
  return null;
}

// GET /api/v1/lessons/:id
router.get('/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const doc = await findLessonDoc(db, req.companyId!, id);
    if (!doc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    console.error('Get lesson error:', error);
    res.status(500).json({ error: 'Failed to fetch lesson' });
  }
});

// POST /api/v1/lessons - Create a lesson within a module or submodule
router.post('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const data = lessonSchema.parse(req.body);
    const { productId, moduleId, submoduleId } = getContextParams(req);

    if (!productId || !moduleId) {
      return res.status(400).json({ error: 'productId and moduleId are required' });
    }

    const db = getDb();
    // Remove context fields from stored data
    const { moduleId: _, submoduleId: __, productId: ___, isPublished, ...cleanData } = data;
    // Derive status from isPublished if explicitly provided
    if (isPublished !== undefined) {
      cleanData.status = isPublished ? 'published' : 'draft';
    }

    const productRef = db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(productId);

    let docRef;
    let order: number;
    if (submoduleId) {
      // Create lesson in submodule
      const moduleRef = productRef.collection('modules').doc(moduleId);
      const submoduleRef = moduleRef.collection('submodules').doc(submoduleId);
      const submoduleDoc = await submoduleRef.get();

      if (!submoduleDoc.exists) {
        return res.status(404).json({ error: 'Submodule not found' });
      }

      const existingSnap = await submoduleRef.collection('lessons').get();
      order = existingSnap.size + 1;
      const lessonData = { ...cleanData, productId, moduleId, submoduleId, order, companyId: req.companyId, projectId: req.projectId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      docRef = await submoduleRef.collection('lessons').add(lessonData);
      res.status(201).json({ id: docRef.id, ...lessonData });
    } else {
      // Create lesson directly in module
      const lessonsCol = productRef.collection('modules').doc(moduleId).collection('lessons');
      const existingSnap = await lessonsCol.get();
      order = existingSnap.size + 1;
      const lessonData = { ...cleanData, productId, moduleId, submoduleId: null, order, companyId: req.companyId, projectId: req.projectId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      docRef = await lessonsCol.add(lessonData);
      res.status(201).json({ id: docRef.id, ...lessonData });
    }
  } catch (error) {
    console.error('Create lesson error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

// PUT /api/v1/lessons/:id
router.put('/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = lessonSchema.partial().parse(req.body);
    const db = getDb();

    const doc = await findLessonDoc(db, req.companyId!, id);
    if (!doc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const { moduleId: _, submoduleId: __, productId: ___, ...cleanData } = data;
    const updateData = { ...cleanData, updatedAt: new Date().toISOString() };
    await doc.ref.update(updateData);

    res.json({ id, ...doc.data(), ...updateData });
  } catch (error) {
    console.error('Update lesson error:', error);
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

// PUT /api/v1/lessons/:id/blocks - Update content blocks
router.put('/:id/blocks', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { contentBlocks } = req.body;
    const db = getDb();

    const doc = await findLessonDoc(db, req.companyId!, id);
    if (!doc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    await doc.ref.update({
      contentBlocks,
      updatedAt: new Date().toISOString(),
    });

    res.json({ success: true, contentBlocks });
  } catch (error) {
    console.error('Update lesson blocks error:', error);
    res.status(500).json({ error: 'Failed to update content blocks' });
  }
});

// PUT /api/v1/lessons/:id/move
router.put('/:id/move', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { moduleId, submoduleId, order } = req.body;

    if (!moduleId) {
      return res.status(400).json({ error: 'moduleId is required' });
    }

    const db = getDb();
    const lessonDoc = await findLessonDoc(db, req.companyId!, id);
    if (!lessonDoc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const lessonData = lessonDoc.data();
    const oldModuleId = lessonData.moduleId;
    const oldSubmoduleId = lessonData.submoduleId || null;

    // If moving to the same location, just update order if provided
    if (oldModuleId === moduleId && oldSubmoduleId === (submoduleId || null)) {
      if (order !== undefined) {
        await lessonDoc.ref.update({
          order,
          updatedAt: new Date().toISOString(),
        });
      }
      return res.json({ success: true });
    }

    // Find the target module
    const targetModuleDoc = await findModuleDoc(db, req.companyId!, moduleId);
    if (!targetModuleDoc) {
      return res.status(404).json({ error: 'Target module not found' });
    }

    // Determine target collection
    let targetCollection;
    if (submoduleId) {
      const targetSubmoduleDoc = await targetModuleDoc.ref.collection('submodules').doc(submoduleId).get();
      if (!targetSubmoduleDoc.exists) {
        return res.status(404).json({ error: 'Target submodule not found' });
      }
      targetCollection = targetSubmoduleDoc.ref.collection('lessons');
    } else {
      targetCollection = targetModuleDoc.ref.collection('lessons');
    }

    // Get current order if not provided
    let newOrder = order;
    if (newOrder === undefined) {
      const existingLessons = await targetCollection.get();
      newOrder = existingLessons.size + 1;
    }

    // Create lesson in new location
    const { moduleId: _, submoduleId: __, productId, companyId, projectId, createdAt, updatedAt, order: ___, ...cleanData } = lessonData;
    const newLessonData = {
      ...cleanData,
      moduleId,
      submoduleId: submoduleId || null,
      productId: productId || targetModuleDoc.ref.parent.parent?.parent?.id,
      companyId: req.companyId,
      projectId: req.projectId,
      order: newOrder,
      createdAt: createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const batch = db.batch();

    // Add to new location
    const newLessonRef = targetCollection.doc();
    batch.set(newLessonRef, newLessonData);

    // Delete from old location
    batch.delete(lessonDoc.ref);

    // Update order of other lessons in old location if needed
    if (oldModuleId) {
      const oldModuleDoc = await findModuleDoc(db, req.companyId!, oldModuleId);
      if (oldModuleDoc) {
        let oldCollection;
        if (oldSubmoduleId) {
          oldCollection = oldModuleDoc.ref.collection('submodules').doc(oldSubmoduleId).collection('lessons');
        } else {
          oldCollection = oldModuleDoc.ref.collection('lessons');
        }
        const oldLessons = await oldCollection.orderBy('order').get();
        oldLessons.docs.forEach((doc, index) => {
          if (doc.id !== id) {
            batch.update(doc.ref, { order: index + 1 });
          }
        });
      }
    }

    // Update order of lessons in new location
    const newLessons = await targetCollection.orderBy('order').get();
    newLessons.docs.forEach((doc, index) => {
      if (doc.id !== newLessonRef.id) {
        const currentOrder = doc.data().order || index + 1;
        if (currentOrder >= newOrder) {
          batch.update(doc.ref, { order: currentOrder + 1 });
        }
      }
    });

    await batch.commit();
    res.json({ success: true, lessonId: newLessonRef.id });
  } catch (error) {
    console.error('Move lesson error:', error);
    res.status(500).json({ error: 'Failed to move lesson' });
  }
});

// DELETE /api/v1/lessons/:id
router.delete('/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const doc = await findLessonDoc(db, req.companyId!, id);
    if (!doc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    await doc.ref.delete();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete lesson error:', error);
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
});

// ============================================================
// SUBMODULES
// ============================================================

const submoduleSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(''),
  coverImage: z.string().optional(),
  order: z.number().optional().default(0),
  isPublished: z.boolean().optional().default(true),
  releaseType: z.enum(['released', 'days_after', 'specific_date']).optional().default('released'),
  releaseDays: z.number().optional(),
  releaseDate: z.string().optional(),
});

// Helper to find a module doc by ID across all products
async function findModuleDoc(db: FirebaseFirestore.Firestore, companyId: string, moduleId: string) {
  // Search across all projects/products for this module
  const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
  for (const projDoc of projectsSnap.docs) {
    const productsSnap = await projDoc.ref.collection('products').get();
    for (const prodDoc of productsSnap.docs) {
      const moduleDoc = await prodDoc.ref.collection('modules').doc(moduleId).get();
      if (moduleDoc.exists) return moduleDoc;
    }
  }
  return null;
}

// GET /api/v1/lessons/modules/:moduleId - single module (tenant-scoped)
router.get('/modules/:moduleId', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const moduleDoc = await findModuleDoc(db, req.companyId!, req.params.moduleId);
    if (!moduleDoc) {
      return res.status(404).json({ error: 'Module not found' });
    }
    res.json({ id: moduleDoc.id, ...moduleDoc.data() });
  } catch (error) {
    console.error('Get module error:', error);
    res.status(500).json({ error: 'Failed to fetch module' });
  }
});

// POST /api/v1/lessons/modules/:moduleId/submodules
router.post('/modules/:moduleId/submodules', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;
    const data = submoduleSchema.parse(req.body);
    const db = getDb();

    const moduleDoc = await findModuleDoc(db, req.companyId!, moduleId);
    if (!moduleDoc) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const existingSnap = await moduleDoc.ref.collection('submodules').get();
    const order = existingSnap.size + 1;

    const submoduleData = {
      ...data,
      order,
      moduleId,
      companyId: req.companyId,
      projectId: req.projectId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const docRef = await moduleDoc.ref.collection('submodules').add(submoduleData);
    res.status(201).json({ id: docRef.id, ...submoduleData });
  } catch (error) {
    console.error('Create submodule error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to create submodule' });
  }
});

// GET /api/v1/lessons/modules/:moduleId/submodules
router.get('/modules/:moduleId/submodules', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;
    const db = getDb();

    const moduleDoc = await findModuleDoc(db, req.companyId!, moduleId);
    if (!moduleDoc) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const snapshot = await moduleDoc.ref.collection('submodules').orderBy('order').get();
    const submodules = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json({ data: submodules });
  } catch (error) {
    console.error('Get submodules error:', error);
    res.status(500).json({ error: 'Failed to fetch submodules' });
  }
});

// Helper to find a submodule doc by its ID
async function findSubmoduleDoc(db: FirebaseFirestore.Firestore, companyId: string, submoduleId: string) {
  const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
  for (const projDoc of projectsSnap.docs) {
    const productsSnap = await projDoc.ref.collection('products').get();
    for (const prodDoc of productsSnap.docs) {
      const modulesSnap = await prodDoc.ref.collection('modules').get();
      for (const modDoc of modulesSnap.docs) {
        const subDoc = await modDoc.ref.collection('submodules').doc(submoduleId).get();
        if (subDoc.exists) return subDoc;
      }
    }
  }
  return null;
}

// PUT /api/v1/lessons/submodules/:id
router.put('/submodules/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = submoduleSchema.partial().parse(req.body);
    const db = getDb();

    const subDoc = await findSubmoduleDoc(db, req.companyId!, id);
    if (!subDoc) {
      return res.status(404).json({ error: 'Submodule not found' });
    }

    const updateData = { ...data, updatedAt: new Date().toISOString() };
    await subDoc.ref.update(updateData);

    res.json({ id, ...subDoc.data(), ...updateData });
  } catch (error) {
    console.error('Update submodule error:', error);
    res.status(500).json({ error: 'Failed to update submodule' });
  }
});

// PUT /api/v1/lessons/modules/:moduleId/submodules/reorder
router.put('/modules/:moduleId/submodules/reorder', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;
    const { submoduleIds } = req.body;

    if (!Array.isArray(submoduleIds)) {
      return res.status(400).json({ error: 'submoduleIds must be an array' });
    }

    const db = getDb();
    const moduleDoc = await findModuleDoc(db, req.companyId!, moduleId);
    if (!moduleDoc) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const batch = db.batch();

    // Update order for each submodule based on array position
    submoduleIds.forEach((submoduleId: string, index: number) => {
      const submoduleRef = moduleDoc.ref.collection('submodules').doc(submoduleId);
      batch.update(submoduleRef, { order: index + 1, updatedAt: new Date().toISOString() });
    });

    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Reorder submodules error:', error);
    res.status(500).json({ error: 'Failed to reorder submodules' });
  }
});

// PUT /api/v1/lessons/modules/:moduleId/lessons/reorder
router.put('/modules/:moduleId/lessons/reorder', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;
    const { lessonIds } = req.body;

    if (!Array.isArray(lessonIds)) {
      return res.status(400).json({ error: 'lessonIds must be an array' });
    }

    const db = getDb();
    const moduleDoc = await findModuleDoc(db, req.companyId!, moduleId);
    if (!moduleDoc) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const batch = db.batch();

    // Update order for each lesson based on array position
    lessonIds.forEach((lessonId: string, index: number) => {
      const lessonRef = moduleDoc.ref.collection('lessons').doc(lessonId);
      batch.update(lessonRef, { order: index + 1, updatedAt: new Date().toISOString() });
    });

    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Reorder module lessons error:', error);
    res.status(500).json({ error: 'Failed to reorder lessons' });
  }
});

// PUT /api/v1/lessons/submodules/:submoduleId/lessons/reorder
router.put('/submodules/:submoduleId/lessons/reorder', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { submoduleId } = req.params;
    const { lessonIds } = req.body;

    if (!Array.isArray(lessonIds)) {
      return res.status(400).json({ error: 'lessonIds must be an array' });
    }

    const db = getDb();
    const subDoc = await findSubmoduleDoc(db, req.companyId!, submoduleId);
    if (!subDoc) {
      return res.status(404).json({ error: 'Submodule not found' });
    }

    const batch = db.batch();

    // Update order for each lesson based on array position
    lessonIds.forEach((lessonId: string, index: number) => {
      const lessonRef = subDoc.ref.collection('lessons').doc(lessonId);
      batch.update(lessonRef, { order: index + 1, updatedAt: new Date().toISOString() });
    });

    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Reorder submodule lessons error:', error);
    res.status(500).json({ error: 'Failed to reorder lessons' });
  }
});

// PATCH /api/v1/lessons/submodules/:submoduleId/move
router.patch('/submodules/:submoduleId/move', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { submoduleId } = req.params;
    const { targetModuleId } = req.body;

    if (!targetModuleId) {
      return res.status(400).json({ error: 'targetModuleId is required' });
    }

    const db = getDb();
    const subDoc = await findSubmoduleDoc(db, req.companyId!, submoduleId);
    if (!subDoc) {
      return res.status(404).json({ error: 'Submodule not found' });
    }

    const currentModuleRef = subDoc.ref.parent.parent;
    if (!currentModuleRef) {
      return res.status(404).json({ error: 'Parent module not found' });
    }

    // If moving to the same module, nothing to do
    if (currentModuleRef.id === targetModuleId) {
      return res.json({ success: true });
    }

    const targetModuleDoc = await findModuleDoc(db, req.companyId!, targetModuleId);
    if (!targetModuleDoc) {
      return res.status(404).json({ error: 'Target module not found' });
    }

    const submoduleData = subDoc.data();
    const batch = db.batch();

    // Determine order in target module
    const targetSubmodulesSnap = await targetModuleDoc.ref.collection('submodules').get();
    const newOrder = targetSubmodulesSnap.size + 1;

    // Create submodule in target module
    const newSubRef = targetModuleDoc.ref.collection('submodules').doc();
    batch.set(newSubRef, {
      ...submoduleData,
      moduleId: targetModuleId,
      order: newOrder,
      updatedAt: new Date().toISOString(),
    });

    // Move lessons to new submodule
    const lessonsSnap = await subDoc.ref.collection('lessons').get();
    for (const lessonDoc of lessonsSnap.docs) {
      const lessonData = lessonDoc.data();
      const newLessonRef = newSubRef.collection('lessons').doc();
      batch.set(newLessonRef, {
        ...lessonData,
        moduleId: targetModuleId,
        submoduleId: newSubRef.id,
        updatedAt: new Date().toISOString(),
      });
      batch.delete(lessonDoc.ref);
    }

    // Delete old submodule
    batch.delete(subDoc.ref);

    // Reorder remaining submodules in source module
    const remainingSubmodulesSnap = await currentModuleRef.collection('submodules').orderBy('order').get();
    remainingSubmodulesSnap.docs.forEach((doc, index) => {
      if (doc.id !== submoduleId) {
        batch.update(doc.ref, { order: index + 1, updatedAt: new Date().toISOString() });
      }
    });

    await batch.commit();
    res.json({ success: true, submoduleId: newSubRef.id });
  } catch (error) {
    console.error('Move submodule error:', error);
    res.status(500).json({ error: 'Failed to move submodule' });
  }
});

// PUT /api/v1/lessons/submodules/:submoduleId/convert-to-module
router.put('/submodules/:submoduleId/convert-to-module', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { submoduleId } = req.params;
    const { productId, order } = req.body;

    if (!productId) {
      return res.status(400).json({ error: 'productId is required' });
    }

    const db = getDb();
    const subDoc = await findSubmoduleDoc(db, req.companyId!, submoduleId);
    if (!subDoc) {
      return res.status(404).json({ error: 'Submodule not found' });
    }

    // Get parent module to find product
    const parentModuleRef = subDoc.ref.parent.parent;
    if (!parentModuleRef) {
      return res.status(404).json({ error: 'Parent module not found' });
    }

    // Find product reference
    const productRef = parentModuleRef.parent?.parent;
    if (!productRef || productRef.id !== productId) {
      return res.status(404).json({ error: 'Product not found or mismatch' });
    }

    const submoduleData = subDoc.data();
    const batch = db.batch();

    // Get all lessons from submodule
    const lessonsSnap = await subDoc.ref.collection('lessons').get();

    // Determine new order
    let newOrder = order;
    if (newOrder === undefined) {
      const modulesSnap = await productRef.collection('modules').get();
      newOrder = modulesSnap.size + 1;
    }

    // Create module in product
    const { createdAt, updatedAt, order: __, ...moduleData } = submoduleData;
    const newModuleRef = productRef.collection('modules').doc();
    batch.set(newModuleRef, {
      ...moduleData,
      productId,
      order: newOrder,
      createdAt: createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Move all lessons from submodule to new module
    for (const lessonDoc of lessonsSnap.docs) {
      const lessonData = lessonDoc.data();
      const newLessonRef = newModuleRef.collection('lessons').doc();
      batch.set(newLessonRef, {
        ...lessonData,
        moduleId: newModuleRef.id,
        submoduleId: null,
        updatedAt: new Date().toISOString(),
      });
      batch.delete(lessonDoc.ref);
    }

    // Delete submodule
    batch.delete(subDoc.ref);

    await batch.commit();
    res.json({ success: true, moduleId: newModuleRef.id });
  } catch (error) {
    console.error('Convert submodule to module error:', error);
    res.status(500).json({ error: 'Failed to convert submodule to module' });
  }
});

// DELETE /api/v1/lessons/submodules/:id
router.delete('/submodules/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const subDoc = await findSubmoduleDoc(db, req.companyId!, id);
    if (!subDoc) {
      return res.status(404).json({ error: 'Submodule not found' });
    }

    // Use batch to delete all lessons and the submodule atomically
    const batch = db.batch();

    // Delete all lessons within the submodule
    const lessonsSnap = await subDoc.ref.collection('lessons').get();
    lessonsSnap.docs.forEach(lessonDoc => {
      batch.delete(lessonDoc.ref);
    });

    // Delete the submodule itself
    batch.delete(subDoc.ref);

    // Commit all deletions atomically
    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete submodule error:', error);
    res.status(500).json({ error: 'Failed to delete submodule' });
  }
});

export default router;
