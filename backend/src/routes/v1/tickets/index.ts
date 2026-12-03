import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { paginationSchema } from '../../../utils/validation';
import { z } from 'zod';
import { invalidatePrefix, cacheKey } from '../../../utils/ttl-cache';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin', 'student']));
router.use((req, res, next) => {
  if (req.method !== 'GET') res.once('finish', () => {
    if (res.statusCode < 300 && req.companyId) {
      invalidatePrefix(cacheKey('dash', req.companyId) + ':');
      invalidatePrefix(cacheKey('dashboard-tickets', req.companyId) + ':');
    }
  });
  next();
});

const createTicketSchema = z.object({
  subject: z.string().min(1),
  type: z.enum(['support', 'bug', 'feature', 'billing', 'other']).default('support'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  message: z.string().min(1),
  source: z.enum(['b2b', 'b2c']).optional(),
});

// GET /api/v1/tickets
router.get('/', async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const { status, priority } = req.query;
    const db = getDb();
    const user = req.user!;

    let query: FirebaseFirestore.Query = db.collection('tickets');

    if (user.role === 'student') {
      query = query.where('customerId', '==', user.customerId || user.id);
    } else if (user.companyId) {
      query = query.where('companyId', '==', user.companyId);
    }

    if (status && status !== 'all') query = query.where('status', '==', status);
    if (priority && priority !== 'all') query = query.where('priority', '==', priority);

    const snapshot = await query.get();

    // Sort in memory to avoid Firestore composite index requirement
    let tickets = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
    tickets.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    // Separate B2B (admin→superadmin) from B2C (student→admin) tickets
    if (user.role === 'admin' || user.role === 'superadmin') {
      const sourceFilter = req.query.source as string;
      if (sourceFilter === 'b2b') {
        tickets = tickets.filter((t: any) => t.source === 'b2b');
      } else {
        // Default admin view: only B2C tickets (student-opened tickets)
        tickets = tickets.filter((t: any) => t.source !== 'b2b');
      }
    }

    // Paginate in memory
    const start = (page - 1) * limit;
    const paginated = tickets.slice(start, start + limit);

    // Always include messages for all users (admin and student)
    const ticketsWithMessages = await Promise.all(paginated.map(async (ticket: any) => {
      try {
        const messagesSnap = await db.collection('tickets').doc(ticket.id)
          .collection('messages').orderBy('createdAt', 'asc').get();
        const messages = messagesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        return { ...ticket, messages };
      } catch (e) {
        // If messages query fails, return ticket without messages
        return { ...ticket, messages: [] };
      }
    }));

    res.json({ data: ticketsWithMessages, pagination: { page, limit, total: tickets.length, totalPages: Math.ceil(tickets.length / limit) } });
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

// GET /api/v1/tickets/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('tickets').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Ticket not found' });

    // Get messages
    const messagesSnap = await db.collection('tickets').doc(req.params.id)
      .collection('messages').orderBy('createdAt', 'asc').get();

    const messages = messagesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    res.json({ id: doc.id, ...doc.data(), messages });
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
});

// POST /api/v1/tickets
router.post('/', async (req: Request, res: Response) => {
  try {
    const data = createTicketSchema.parse(req.body);
    const db = getDb();
    const user = req.user!;

    const isB2B = data.source === 'b2b' && (user.role === 'admin' || user.role === 'superadmin');

    const ticketData: Record<string, any> = {
      subject: data.subject,
      type: data.type,
      priority: data.priority,
      status: 'open',
      source: isB2B ? 'b2b' : 'b2c',
      companyId: user.companyId,
      projectId: user.projectId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (isB2B) {
      ticketData.channel = 'tenant_to_superadmin';
      ticketData.adminId = user.id;
      ticketData.adminEmail = user.email;
    } else {
      ticketData.customerId = user.customerId || user.id;
      ticketData.customerEmail = user.email;
    }

    const docRef = await db.collection('tickets').add(ticketData);

    // Add first message
    await db.collection('tickets').doc(docRef.id).collection('messages').add({
      content: data.message,
      sender: isB2B ? 'admin' : 'customer',
      senderEmail: user.email,
      senderName: (user as any).name || user.email,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ id: docRef.id, ...ticketData });
  } catch (error) {
    console.error('Create ticket error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

// POST /api/v1/tickets/:id/messages
router.post('/:id/messages', async (req: Request, res: Response) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'content is required' });

    const db = getDb();
    const user = req.user!;
    const ticketRef = db.collection('tickets').doc(req.params.id);
    const ticketDoc = await ticketRef.get();

    if (!ticketDoc.exists) return res.status(404).json({ error: 'Ticket not found' });

    const sender = user.role === 'student' ? 'customer' : 'admin';

    await ticketRef.collection('messages').add({
      content,
      sender,
      senderEmail: user.email,
      createdAt: new Date().toISOString(),
    });

    // Update ticket status/timestamp
    const updateData: any = { updatedAt: new Date().toISOString() };
    if (sender === 'admin') updateData.status = 'answered';
    if (sender === 'customer' && ticketDoc.data()?.status === 'answered') updateData.status = 'open';

    await ticketRef.update(updateData);

    res.json({ success: true });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({ error: 'Failed to add message' });
  }
});

// PUT /api/v1/tickets/:id (update status/priority)
router.put('/:id', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const { status, priority } = req.body;
    const db = getDb();

    const updateData: any = { updatedAt: new Date().toISOString() };
    if (status) updateData.status = status;
    if (priority) updateData.priority = priority;

    await db.collection('tickets').doc(req.params.id).update(updateData);
    res.json({ success: true });
  } catch (error) {
    console.error('Update ticket error:', error);
    res.status(500).json({ error: 'Failed to update ticket' });
  }
});

// DELETE /api/v1/tickets/:id (remove o chamado em todos os lugares — admin e aluno)
router.delete('/:id', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = req.user!;
    const ticketRef = db.collection('tickets').doc(req.params.id);
    const ticketDoc = await ticketRef.get();

    if (!ticketDoc.exists) return res.status(404).json({ error: 'Ticket not found' });

    // Tenant scoping: admin só pode apagar chamados da própria empresa (superadmin pode tudo)
    if (user.role !== 'superadmin' && ticketDoc.data()?.companyId !== user.companyId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Firestore não apaga subcoleções em cascata — remover as mensagens primeiro
    const messagesSnap = await ticketRef.collection('messages').get();
    const batch = db.batch();
    messagesSnap.docs.forEach(d => batch.delete(d.ref));
    batch.delete(ticketRef);
    await batch.commit();

    res.json({ success: true });
  } catch (error) {
    console.error('Delete ticket error:', error);
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
});

export default router;
