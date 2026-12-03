import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/secrets';

export interface JwtPayload {
  id: string;
  email?: string;
  role: 'superadmin' | 'admin' | 'student';
  companyId?: string;
  projectId?: string;
  customerId?: string;
  iat?: number;
  exp?: number;
  jti?: string;
}

export interface MagicLinkPayload {
  customerId: string;
  companyId: string;
  projectId: string;
  email?: string;
  phone?: string;
  oneTime?: boolean;
}

let jwtSecretCache: string | null = null;
let jwtSecretCachedAt = 0;
const JWT_SECRET_TTL_MS = 60 * 60 * 1000; // 1 hour — allows secret rotation without restart

async function getSecretKey(): Promise<string> {
  const now = Date.now();
  if (jwtSecretCache && now - jwtSecretCachedAt < JWT_SECRET_TTL_MS) {
    return jwtSecretCache;
  }

  // In development, use env var; in production, use Secret Manager
  if (process.env.NODE_ENV === 'development' && process.env.JWT_SECRET) {
    jwtSecretCache = process.env.JWT_SECRET;
  } else {
    jwtSecretCache = await getJwtSecret();
  }
  jwtSecretCachedAt = now;

  return jwtSecretCache;
}

export async function signJwt(
  payload: Omit<JwtPayload, 'iat' | 'exp'>,
  expiresIn: string | number = process.env.JWT_EXPIRES_IN || '30d'
): Promise<string> {
  const secret = await getSecretKey();
  return jwt.sign(payload, secret, { expiresIn: expiresIn as any });
}

export async function verifyJwt(token: string): Promise<JwtPayload> {
  const secret = await getSecretKey();
  return jwt.verify(token, secret) as JwtPayload;
}

// Janela de graça do refresh: um token EXPIRADO ainda pode ser trocado por um novo
// por até este período após o `exp`, DESDE QUE a sessão correspondente ainda exista
// no Firestore (logout/revogação continuam valendo — a sessão some e o refresh nega).
const REFRESH_GRACE_MS = 90 * 24 * 60 * 60 * 1000; // 90 dias

/** Verifica assinatura ignorando `exp`, mas rejeita além da janela de graça. */
export async function verifyJwtForRefresh(token: string): Promise<JwtPayload> {
  const secret = await getSecretKey();
  const payload = jwt.verify(token, secret, { ignoreExpiration: true }) as JwtPayload;
  if (payload.exp && Date.now() - payload.exp * 1000 > REFRESH_GRACE_MS) {
    throw new Error('Token beyond refresh grace period');
  }
  return payload;
}

export async function signMagicLink(
  payload: MagicLinkPayload,
  expiresIn?: string | number | null,
): Promise<string> {
  const secret = await getSecretKey();
  const jti = crypto.randomUUID();
  const options: jwt.SignOptions = {};
  // Link de aluno não expira: só grava `exp` se o caller pedir explicitamente.
  if (expiresIn) options.expiresIn = expiresIn as jwt.SignOptions['expiresIn'];

  return jwt.sign(
    { ...payload, jti, type: 'magic_link' },
    secret,
    options,
  );
}

export async function verifyMagicLink(token: string): Promise<MagicLinkPayload & { jti: string }> {
  const secret = await getSecretKey();
  // `exp` de links antigos (compra 30d, admin 365d) não invalida o acesso:
  // o aluno guarda o WhatsApp/e-mail como entrada permanente.
  const payload = jwt.verify(token, secret, { ignoreExpiration: true }) as MagicLinkPayload & { jti: string; type: string };

  if (payload.type !== 'magic_link') {
    throw new Error('Invalid token type');
  }

  return payload;
}
