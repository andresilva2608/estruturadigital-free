import { Router, Request, Response, NextFunction } from 'express';
import { signJwt, signMagicLink, verifyMagicLink, verifyJwt, verifyJwtForRefresh } from '../../../utils/jwt';
import { createShortAccessLink, isSafeStudentRedirect } from '../../../utils/short-links';
import { getDb } from '../../../config/firebase';
import crypto from 'crypto';
import { authRateLimitMiddleware, magicLinkRateLimitMiddleware } from '../../../middleware/rateLimit';
import { authMiddleware } from '../../../middleware/auth';
import { verifyPassword, hashPassword } from '../../../utils/password';
import { processNotification } from '../../../services/email';
import { z } from 'zod';

const router = Router();

// Login schema
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  role: z.enum(['superadmin', 'admin', 'student']).optional(),
});

// Magic link request schema
const magicLinkRequestSchema = z.object({
  customerId: z.string(),
  companyId: z.string().optional(),
  projectId: z.string().optional(),
  sendVia: z.enum(['email', 'whatsapp', 'none']).default('whatsapp'),
});

async function createSessionToken(payload: {
  id: string;
  email?: string;
  role: 'superadmin' | 'admin' | 'student';
  companyId?: string;
  projectId?: string;
  customerId?: string;
}) {
  const db = getDb();
  const token = await signJwt({ ...payload, jti: crypto.randomUUID() });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  await db.collection('sessions').doc(tokenHash).set({
    userId: payload.id,
    role: payload.role,
    companyId: payload.companyId || null,
    projectId: payload.projectId || null,
    createdAt: new Date().toISOString(),
  });

  // Cap de sessões simultâneas. NUNCA apaga a sessão recém-criada — createdAt
  // legado (Timestamp vs ISO) desordenava o sort e o login mágico autenticava
  // (200) e em seguida o GET /student 401-ava ("caí na hora").
  const MAX_SESSIONS_PER_USER = 5;
  const toIso = (v: any): string => {
    if (!v) return '1970-01-01T00:00:00.000Z';
    if (typeof v === 'string') return v;
    if (typeof v.toDate === 'function') return v.toDate().toISOString();
    if (v instanceof Date) return v.toISOString();
    return '1970-01-01T00:00:00.000Z';
  };
  const sessionsSnap = await db.collection('sessions').where('userId', '==', payload.id).get();
  if (sessionsSnap.size > MAX_SESSIONS_PER_USER) {
    const others = sessionsSnap.docs
      .filter((doc) => doc.id !== tokenHash)
      .map((doc) => ({ id: doc.id, createdAt: toIso(doc.data().createdAt) }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const excess = sessionsSnap.size - MAX_SESSIONS_PER_USER;
    for (let i = 0; i < excess && i < others.length; i++) {
      await db.collection('sessions').doc(others[i].id).delete();
    }
  }

  return token;
}

// POST /api/v1/auth/login
router.post('/login', authRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const { email, password, role } = loginSchema.parse(req.body);
    if (role === 'superadmin') return res.status(403).json({ error: 'Invalid role' });
    const db = getDb();

    // Find user by email (simplified - in production use proper password hashing)
    let userDoc;
    let userRole = role || 'student';
    let companyId: string | undefined;
    let projectId: string | undefined;

    if (role === 'admin') {
      // Search admins across all companies
      const companiesSnap = await db.collection('companies').get();
      for (const companyDoc of companiesSnap.docs) {
        const adminSnap = await companyDoc.ref.collection('admins')
          .where('email', '==', email).limit(1).get();
        if (!adminSnap.empty) {
          userDoc = adminSnap.docs[0];
          companyId = companyDoc.id;
          break;
        }
      }
      if (!userDoc) {
        // E-mail de aluno na tela do admin: aponta a área do aluno do projeto dele
        const custSnap = await db.collection('customers').where('email', '==', email).limit(1).get();
        if (!custSnap.empty) {
          const cust = custSnap.docs[0].data();
          let studentUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/student/login`;
          try {
            const proj = await db.collection('companies').doc(cust.companyId)
              .collection('projects').doc(cust.projectId).get();
            const appDomain = proj.data()?.appDomain || proj.data()?.domain;
            if (appDomain) studentUrl = `https://${appDomain}`;
          } catch { /* mantém fallback */ }
          return res.status(401).json({
            error: `Este e-mail é de um aluno, não de administrador. Acesse a área do aluno em: ${studentUrl}`,
          });
        }
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      userRole = 'admin';
      projectId = userDoc.data().projectId;
    } else {
      const snapshot = await db.collection('customers').where('email', '==', email).limit(1).get();
      if (snapshot.empty) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      userDoc = snapshot.docs[0];
      userRole = 'student';
      companyId = userDoc.data().companyId;
      projectId = userDoc.data().projectId;
    }

    const userData = userDoc.data();
    
    // Verify the password against the stored hash.
    const isValid = await verifyPassword(password, userData.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = await signJwt({
      id: userDoc.id,
      email: userData.email,
      role: userRole,
      companyId,
      projectId,
      customerId: userRole === 'student' ? userDoc.id : undefined,
    });

    const sessionToken = await createSessionToken({
      id: userDoc.id,
      email: userData.email,
      role: userRole,
      companyId,
      projectId,
      customerId: userRole === 'student' ? userDoc.id : undefined,
    });

    // Track first/last access for students
    if (userRole === 'student') {
      const now = new Date().toISOString();
      const accessUpdates: any = { lastAccessAt: now, updatedAt: now };
      if (!userData.firstAccessAt) accessUpdates.firstAccessAt = now;
      await userDoc.ref.update(accessUpdates).catch(() => {});
    }

    res.json({
      token: sessionToken,
      user: {
        id: userDoc.id,
        email: userData.email,
        name: userData.name,
        role: userRole,
        companyId,
        projectId,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/v1/auth/magic-link - Generate magic link (admin only)
router.post('/magic-link', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const parsed = magicLinkRequestSchema.parse(req.body);
    const customerId = parsed.customerId;
    const sendVia = parsed.sendVia;
    const companyId = parsed.companyId || req.user?.companyId;
    const projectId = parsed.projectId || req.user?.projectId;

    if (!companyId || !projectId) {
      return res.status(400).json({ error: 'companyId and projectId are required' });
    }
    const db = getDb();

    // Get customer data
    const customerDoc = await db.collection('customers').doc(customerId).get();
    if (!customerDoc.exists) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const customer = customerDoc.data()!;

    // Fetch project first — needed for slug, domain, logo, product name
    const projectDoc = await db
      .collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .get();
    const project = projectDoc.data();

    const baseUrl = project?.appDomain
      ? `https://${project.appDomain}`
      : project?.domain
        ? `https://${project.domain}`
        : (process.env.FRONTEND_URL || 'http://localhost:5173');

    // Só mostramos a "senha padrão" no e-mail se o aluno AINDA estiver com ela.
    // Se ele já trocou (hash não bate com o slug), mostrar a padrão seria uma
    // senha errada — então omitimos e orientamos a usar a senha dele / o link.

    const token = await signMagicLink(
      {
        customerId,
        companyId,
        projectId,
        email: customer.email,
        phone: customer.phone,
        oneTime: false,
      },
    );

    // Link curto: JWT cru quebra a linkificação no WhatsApp e fica feio no email.
    const magicLink = await createShortAccessLink({
      url: `${baseUrl}/auth/callback?token=${token}&tenant=${companyId}`,
      baseUrl,
      customerId,
      companyId,
      projectId,
      source: 'admin_magic_link',
    });

    // Fetch enrolled products to display in email
    const products: string[] = [];
    let productName = project?.name || ''; // Fallback

    try {
      const enrollmentsSnap = await db.collection('customers').doc(customerId).collection('enrollments').get();
      if (!enrollmentsSnap.empty) {
        // Collect all product IDs
        const productIds = enrollmentsSnap.docs.map(doc => doc.data().productId || doc.id);
        
        // Fetch details for all products in parallel
        const productDocs = await Promise.all(
          productIds.map(pid => 
            db.collection('companies').doc(companyId)
              .collection('projects').doc(projectId)
              .collection('products').doc(pid)
              .get()
          )
        );

        // Filter existing and get names. Soft-delete do admin vira status
        // 'archived' (doc continua existindo) — não pode aparecer para o aluno.
        // Produtos legados sem status contam como visíveis.
        const validNames = productDocs
          .filter(doc => doc.exists && !['archived', 'draft'].includes(doc.data()?.status))
          .map(doc => doc.data()?.name)
          .filter(name => !!name);
        
        if (validNames.length > 0) {
          products.push(...validNames);
          productName = validNames[0]; // Keep primary for fallback/subject line
        }
      }
    } catch (err) {
      console.warn('Failed to fetch product names for magic link email:', err);
    }

    let messageSent = false;
    let warning: string | undefined;

    if (sendVia !== 'none') {
      const emailVars: Record<string, any> = {
        student_name: customer.name || '',
        magic_link: magicLink,
        login_url: `${baseUrl}/student/login`,
        product_name: productName,
        products: products, // Pass array of strings
        tenant_name: project?.name || '',
        logo_url: (project as any)?.theme?.logo || '',
        // Só a senha padrão (slug), e só se o aluno ainda não trocou. Se já
        // trocou, vai vazio → o template esconde a caixa de senha.
        student_password: '',
      };

      // Send email directly first (reliable path)
      try {
        const emailResult = await processNotification({
          event: 'manual_access',
          tenantId: companyId,
          projectId,
          recipientEmail: customer.email,
          recipientName: customer.name || '',
          variables: emailVars,
        });

        if (emailResult.success) {
          messageSent = true;
          console.log(`[admin/magic-link] Email sent via ${emailResult.provider} to ${customer.email}`);
        } else {
          warning = `Email send failed: ${emailResult.error || 'unknown error'}`;
          console.warn('[admin/magic-link] Direct email failed:', emailResult.error);
        }
      } catch (err: any) {
        console.error('[admin/magic-link] processNotification threw:', err);
        warning = `Email send failed: ${err.message}`;
        // PubSub fallback
        try {
          const { publishEvent, TOPICS } = await import('../../../config/pubsub');
          await publishEvent(TOPICS.NOTIFICATIONS, {
            type: 'magic_link',
            companyId, projectId, customerId,
            data: { event: 'manual_access', sendVia, ...emailVars },
          });
          messageSent = true;
          warning = undefined;
        } catch (pubsubErr: any) {
          console.error('[admin/magic-link] PubSub fallback also failed:', pubsubErr);
        }
      }
    }

    res.json({
      success: true,
      magicLink,
      expiresIn: 'never',
      sendVia,
      messageSent,
      warning,
    });
  } catch (error) {
    console.error('Magic link error:', error);
    res.status(500).json({ error: 'Failed to generate magic link' });
  }
});

// ── Cron: fila de e-mails de acesso (access_email_queue) ────────────────────
// Envia o e-mail de "acesso liberado" (mesmo conteúdo do magic-link do painel)
// para N alunos pendentes por chamada. Disparado pelo Cloud Scheduler a cada
// minuto para não sobrecarregar o provedor de e-mail.
// Guard: header x-cron-secret == JOBS_CRON_SECRET (segredo de cron
// compartilhado) ou superadmin autenticado, igual aos demais crons.
function cronGuard(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.JOBS_CRON_SECRET;
  const provided = req.header('x-cron-secret');
  if (secret && provided && provided === secret) return next();
  return authMiddleware('superadmin')(req, res, next);
}

// Exportada para reuso em scripts de campanha (ex.: onboarding pós-migração).
export async function sendAccessEmail(db: FirebaseFirestore.Firestore, customerId: string, companyId: string, projectId: string): Promise<{ success: boolean; provider?: string; error?: string }> {
  const customerDoc = await db.collection('customers').doc(customerId).get();
  if (!customerDoc.exists) return { success: false, error: 'Customer not found' };
  const customer = customerDoc.data()!;
  if (!customer.email) return { success: false, error: 'Customer has no email' };

  const projectDoc = await db.collection('companies').doc(companyId)
    .collection('projects').doc(projectId).get();
  const project = projectDoc.data();

  const baseUrl = project?.appDomain
    ? `https://${project.appDomain}`
    : project?.domain
      ? `https://${project.domain}`
      : (process.env.FRONTEND_URL || 'http://localhost:5173');


  const token = await signMagicLink(
    { customerId, companyId, projectId, email: customer.email, phone: customer.phone, oneTime: false },
  );
  const magicLink = await createShortAccessLink({
    url: `${baseUrl}/auth/callback?token=${token}&tenant=${companyId}`,
    baseUrl,
    customerId,
    companyId,
    projectId,
    source: 'access_email',
  });

  const products: string[] = [];
  let productName = project?.name || '';
  try {
    const enrollmentsSnap = await db.collection('customers').doc(customerId).collection('enrollments').get();
    const productIds = enrollmentsSnap.docs.map(d => d.data().productId || d.id);
    const productDocs = await Promise.all(productIds.map(pid =>
      db.collection('companies').doc(companyId)
        .collection('projects').doc(projectId)
        .collection('products').doc(pid).get()
    ));
    // Soft-delete do admin vira status 'archived' — não listar para o aluno.
    const validNames = productDocs
      .filter(d => d.exists && !['archived', 'draft'].includes(d.data()?.status))
      .map(d => d.data()?.name)
      .filter(Boolean);
    if (validNames.length) {
      products.push(...validNames);
      productName = validNames[0];
    }
  } catch (err) {
    console.warn('[access-email] failed to fetch product names:', err);
  }

  const emailVars: Record<string, any> = {
    student_name: customer.name || '',
    magic_link: magicLink,
    login_url: `${baseUrl}/student/login`,
    product_name: productName,
    products,
    tenant_name: project?.name || '',
    logo_url: (project as any)?.theme?.logo || '',
    student_password: '',
  };
  const result = await processNotification({
    event: 'manual_access',
    tenantId: companyId,
    projectId,
    recipientEmail: customer.email,
    recipientName: customer.name || '',
    variables: emailVars,
  });
  return { success: result.success, provider: result.provider, error: result.error };
}

const MAX_EMAIL_ATTEMPTS = 3;

// POST /api/v1/auth/cron/send-access-emails?batch=1
router.post('/cron/send-access-emails', cronGuard, async (req: Request, res: Response) => {
  try {
    const batch = Math.min(Math.max(parseInt(String(req.query.batch || '1'), 10) || 1, 1), 5);
    const db = getDb();
    const snap = await db.collection('access_email_queue')
      .where('status', '==', 'pending')
      .limit(batch).get();

    let sent = 0, failed = 0;
    for (const doc of snap.docs) {
      const q = doc.data();
      const nowIso = new Date().toISOString();
      try {
        const result = await sendAccessEmail(db, q.customerId, q.companyId, q.projectId);
        if (result.success) {
          sent++;
          await doc.ref.update({ status: 'sent', provider: result.provider || null, sentAt: nowIso, updatedAt: nowIso });
          await db.collection('customers').doc(q.customerId).update({ accessEmailSentAt: nowIso, updatedAt: nowIso });
          console.log(`[cron/access-emails] sent to ${q.email}`);
        } else {
          throw new Error(result.error || 'unknown send error');
        }
      } catch (err: any) {
        const attempts = (q.attempts || 0) + 1;
        const exhausted = attempts >= MAX_EMAIL_ATTEMPTS;
        if (exhausted) failed++;
        await doc.ref.update({
          status: exhausted ? 'failed' : 'pending',
          attempts,
          lastError: err.message || String(err),
          updatedAt: nowIso,
        });
        console.warn(`[cron/access-emails] failed for ${q.email} (attempt ${attempts}):`, err.message);
      }
    }

    const remainingSnap = await db.collection('access_email_queue')
      .where('status', '==', 'pending').count().get();
    const remaining = remainingSnap.data().count;
    console.log(`[cron/access-emails] sent=${sent} failed=${failed} remaining=${remaining}`);
    res.json({ sent, failed, remaining });
  } catch (error) {
    console.error('[cron/access-emails] error:', error);
    res.status(500).json({ error: 'Failed to process access email queue' });
  }
});

// POST /api/v1/auth/verify-magic-link
router.post('/verify-magic-link', magicLinkRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const raw = String(req.body?.token || req.body?.code || '').trim();
    if (!raw) {
      return res.status(400).json({ error: 'Token is required' });
    }

    const db = getDb();
    let customerId = '';
    let companyId = '';
    let projectId = '';
    let jti: string | undefined;
    let oneTime: boolean | undefined;
    let redirect: string | undefined;

    // Código curto /m/{code} não tem "." (JWT tem 3 partes). Resolve pelo doc,
    // ignorando expiresAt — link de aluno não expira.
    if (raw.split('.').length !== 3) {
      if (!/^[A-Za-z0-9_-]{6,32}$/.test(raw)) {
        return res.status(401).json({ error: 'Link inválido. Entre com e-mail e senha ou peça um novo acesso.' });
      }
      const snap = await db.collection('magic_short_links').doc(raw).get();
      const data = snap.data();
      if (isSafeStudentRedirect(data?.redirect)) redirect = data.redirect;
      if (!snap.exists) {
        return res.status(401).json({ error: 'Link inválido. Entre com e-mail e senha ou peça um novo acesso.' });
      }
      if (data?.customerId) {
        customerId = String(data.customerId);
        companyId = String(data.companyId || '');
        projectId = String(data.projectId || '');
      } else if (data?.url) {
        // Doc legado sem customerId: extrai o JWT guardado na URL.
        try {
          const stored = new URL(String(data.url)).searchParams.get('token') || '';
          const payload = await verifyMagicLink(stored);
          customerId = payload.customerId;
          companyId = payload.companyId;
          projectId = payload.projectId;
          jti = payload.jti;
          oneTime = payload.oneTime;
        } catch {
          return res.status(401).json({ error: 'Link inválido. Entre com e-mail e senha ou peça um novo acesso.' });
        }
      } else {
        return res.status(401).json({ error: 'Link inválido. Entre com e-mail e senha ou peça um novo acesso.' });
      }
    } else {
      const payload = await verifyMagicLink(raw);
      customerId = payload.customerId;
      companyId = payload.companyId;
      projectId = payload.projectId;
      jti = payload.jti;
      oneTime = payload.oneTime;
    }

    // Só queima o token se foi gerado explicitamente como one-time.
    // Links de aluno (compra, admin, reset, campanha) são reutilizáveis.
    if (oneTime === true && jti) {
      const usedTokenDoc = await db.collection('used_magic_tokens').doc(jti).get();
      if (usedTokenDoc.exists) {
        return res.status(401).json({ error: 'Este link já foi utilizado. Solicite um novo acesso.' });
      }
    }

    const customerDoc = await db.collection('customers').doc(customerId).get();
    if (!customerDoc.exists) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const customer = customerDoc.data()!;
    companyId = companyId || customer.companyId;
    projectId = projectId || customer.projectId;

    if (oneTime === true && jti) {
      await db.collection('used_magic_tokens').doc(jti).set({
        customerId,
        usedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    const sessionToken = await createSessionToken({
      id: customerId,
      email: customer.email,
      role: 'student',
      companyId,
      projectId,
      customerId,
    });

    const now = new Date().toISOString();
    const accessUpdates: any = { lastAccessAt: now, updatedAt: now };
    if (!customer.firstAccessAt) accessUpdates.firstAccessAt = now;
    await customerDoc.ref.update(accessUpdates).catch(() => {});

    res.json({
      token: sessionToken,
      redirect,
      user: {
        id: customerId,
        email: customer.email,
        name: customer.name,
        role: 'student',
        companyId,
        projectId,
      },
    });
  } catch (error) {
    console.error('Magic link verification error:', error);
    res.status(401).json({ error: 'Não foi possível validar este link. Entre com e-mail e senha ou peça um novo acesso.' });
  }
});

// POST /api/v1/auth/refresh
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }

    // Aceita token expirado dentro da janela de graça (ver verifyJwtForRefresh):
    // o aluno que abre o app depois de semanas renova em silêncio, sem tela de login.
    const payload = await verifyJwtForRefresh(token);
    if (payload.role === 'superadmin') return res.status(403).json({ error: 'Invalid role' });

    // Validate that the session still exists (prevents refresh after logout or revocation)
    const db = getDb();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const sessionDoc = await db.collection('sessions').doc(tokenHash).get();
    if (!sessionDoc.exists) {
      return res.status(401).json({ error: 'Session expired or revoked' });
    }

    // Generate new token and update session
    const newToken = await createSessionToken({
      id: payload.id,
      email: payload.email,
      role: payload.role,
      companyId: payload.companyId,
      projectId: payload.projectId,
      customerId: payload.customerId,
    });

    // A sessão antiga NÃO é apagada aqui: outra aba/dispositivo pode estar no meio
    // de uma request com o token velho (apagar na hora = 401 → tela de login, o
    // atrito que queremos eliminar). A rotação do cap em createSessionToken limpa.

    res.json({ token: newToken });
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// POST /api/v1/auth/logout
router.post('/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    const db = getDb();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    db.collection('sessions').doc(tokenHash).delete().catch(() => {});
  }

  res.json({ success: true });
});

// Change password schema
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8).refine(value => Buffer.byteLength(value) <= 72),
});

router.post('/change-password', authMiddleware(['admin', 'student']), async (req: Request, res: Response) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Use uma senha com pelo menos 8 caracteres e até 72 bytes.' });
  }

  try {
    const { currentPassword, newPassword } = parsed.data;
    const db = getDb();
    const user = req.user!;
    const userRef = user.role === 'admin'
      ? db.collection('companies').doc(user.companyId!).collection('admins').doc(user.id)
      : db.collection('customers').doc(user.customerId || user.id);

    const result = await db.runTransaction(async transaction => {
      const doc = await transaction.get(userRef);
      if (!doc.exists) return 'missing';
      const storedPassword = doc.get('password');
      const creatingStudentPassword = user.role === 'student' && !storedPassword;
      if (!creatingStudentPassword && (!currentPassword || !await verifyPassword(currentPassword, storedPassword))) {
        return 'incorrect';
      }

      transaction.update(userRef, { password: await hashPassword(newPassword), updatedAt: new Date().toISOString() });
      return 'saved';
    });

    if (result === 'missing') return res.status(404).json({ error: 'Conta não encontrada.' });
    if (result === 'incorrect') return res.status(403).json({ error: 'Confira a senha atual.' });
    res.json({ success: true, message: 'Senha salva com sucesso.' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Não foi possível salvar a senha.' });
  }
});

// POST /api/v1/auth/forgot-password - Request password reset via magic link
const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['admin', 'student']).default('student'),
});

router.post('/forgot-password', authRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const { email, role } = forgotPasswordSchema.parse(req.body);
    const db = getDb();

    let customerId: string | undefined;
    let companyId: string | undefined;
    let projectId: string | undefined;
    let customerName = '';
    let customerPhone = '';
    let customerPasswordHash: string | undefined;

    if (role === 'student') {
      const snap = await db.collection('customers').where('email', '==', email).limit(1).get();
      if (snap.empty) {
        // Don't reveal if email exists
        return res.json({ success: true, message: 'Se o email existir, enviaremos um link de recuperação.' });
      }
      const doc = snap.docs[0];
      const data = doc.data();
      customerId = doc.id;
      companyId = data.companyId;
      projectId = data.projectId;
      customerName = data.name || '';
      customerPhone = data.phone || '';
      customerPasswordHash = data.password;
    } else {
      // Admin - search across companies
      const companiesSnap = await db.collection('companies').get();
      for (const compDoc of companiesSnap.docs) {
        const adminSnap = await compDoc.ref.collection('admins').where('email', '==', email).limit(1).get();
        if (!adminSnap.empty) {
          const adminDoc = adminSnap.docs[0];
          customerId = adminDoc.id;
          companyId = compDoc.id;
          projectId = adminDoc.data().projectId;
          customerName = adminDoc.data().name || '';
          break;
        }
      }
      if (!customerId) {
        return res.json({ success: true, message: 'Se o email existir, enviaremos um link de recuperação.' });
      }
    }

    const token = await signMagicLink(
      {
        customerId: customerId!,
        companyId: companyId!,
        projectId: projectId || '',
        email,
        oneTime: false,
      },
    );

    let resetBase = process.env.FRONTEND_URL || 'http://localhost:5173';
    let projectName = '';

    if (projectId) {
      const projectDoc = await db
        .collection('companies').doc(companyId!)
        .collection('projects').doc(projectId)
        .get();
      const project = projectDoc.data();
      projectName = project?.name || '';

      // Prioriza o domínio do APP do aluno (appDomain). O `domain` legado fica
      // como fallback e, por último, o subdomínio por slug. Sem isso, tenants
      // como o a plataforma (domain ausente, appDomain próprio) geravam o
      // link em localhost — domínio que não abre.
      // Mesma lógica do magic-link e do access-email.
      resetBase = project?.appDomain
        ? `https://${project.appDomain}`
        : project?.domain
          ? `https://${project.domain}`
          : `${process.env.FRONTEND_URL || 'http://localhost:5173'}`;
    }
    const magicLink = await createShortAccessLink({
      url: `${resetBase}/auth/callback?token=${token}&tenant=${companyId}`,
      baseUrl: resetBase,
      customerId: customerId!,
      companyId: companyId!,
      projectId: projectId || undefined,
      source: 'password_reset',
    });


    await processNotification({
      event: 'password_reset',
      tenantId: companyId!,
      projectId: projectId || '',
      recipientEmail: email,
      recipientName: customerName,
      recipientPhone: customerPhone,
      variables: {
        student_name: customerName || '',
        magic_link: magicLink,
        product_name: '',
        tenant_name: projectName,
        admin_name: '',
        student_password: '',
      },
    });

    res.json({ success: true, message: 'Se o email existir, enviaremos um link de recuperação.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

export default router;
