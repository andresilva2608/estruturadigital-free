import rateLimit from 'express-rate-limit';

// Backstop volumétrico global. Logado → chaveia por user.id (por aluno, nunca
// colide num drop de conteúdo). Não-logado → por IP; 3000/min cobre centenas de
// alunos no mesmo CGNAT durante o burst de login sem travar ninguém legítimo.
export const rateLimitMiddleware = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  max: parseInt(process.env.RATE_LIMIT_MAX || '3000', 10),
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?.id || req.ip || req.socket?.remoteAddress || 'anonymous';
  },
});

// Login / forgot-password: chaveado por CONTA (email), NÃO por IP. Com 2000+
// alunos, muitos compartilham o mesmo IP público (CGNAT de operadora móvel,
// wi-fi de escola/empresa); um limite por IP travaria todos juntos num drop de
// conteúdo. Por email, alunos distintos nunca colidem — o limite só dispara em
// tentativas repetidas contra a MESMA conta (brute-force). 50/15min é invisível
// para qualquer pessoa real. Backstop volumétrico: rateLimitMiddleware global.
export const authRateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // por conta (email)
  message: { error: 'Too many authentication attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = req.body && typeof req.body.email === 'string' ? req.body.email.toLowerCase().trim() : '';
    return email ? `auth:${email}` : (req.ip || 'anonymous');
  },
  validate: { trustProxy: false },
});

// Verificação de link mágico: o token é um JWT forte (não dá pra adivinhar),
// então NÃO faz sentido limitar por IP — isso travava todos os alunos atrás do
// mesmo proxy/NAT ("Too many authentication attempts"). Limitamos por TOKEN:
// cada link tem seu próprio balde, imune a IP compartilhado.
export const magicLinkRateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // por token — folga para StrictMode/recliques
  message: { error: 'Too many authentication attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const token = req.body && typeof req.body.token === 'string' ? req.body.token : '';
    return token ? `mt:${token.slice(0, 32)}` : (req.ip || 'anonymous');
  },
  // O IP não é a chave aqui, então a validação de trust-proxy é irrelevante.
  validate: { trustProxy: false },
});

// Resolução pública de tenant por domínio/slug. Resposta é cacheada (300s) e o
// front guarda em localStorage, mas num drop centenas de alunos no MESMO IP
// (CGNAT) carregam o login juntos — 20/min travava a marca do tenant. 300/min
// por IP cobre a multidão e ainda barra varredura abusiva.
export const publicDomainRateLimitMiddleware = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ip || req.socket?.remoteAddress || 'anonymous',
});

// Higher limit for read operations
export const readRateLimitMiddleware = rateLimit({
  windowMs: 60000,
  max: 200,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});
