import { Request, Response, NextFunction } from 'express';
import { verifyJwt, JwtPayload } from '../utils/jwt';
import { getDb } from '../config/firebase';
import crypto from 'crypto';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      companyId?: string;
      projectId?: string;
    }
  }
}

export type UserRole = 'superadmin' | 'admin' | 'student';

export function authMiddleware(requiredRole?: UserRole | UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.warn('Auth Middleware: No token provided in Authorization header');
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    try {
      const decoded = await verifyJwt(token);
      if (decoded.role !== 'admin' && decoded.role !== 'student') return res.status(403).json({ error: 'Invalid role' });
      const db = getDb();
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const sessionDoc = await db.collection('sessions').doc(tokenHash).get();
      if (!sessionDoc.exists) {
        return res.status(401).json({ error: 'Session expired or invalid' });
      }
      req.user = decoded;
      req.companyId = decoded.companyId;
      req.projectId = decoded.projectId;

      // Check role if required
      if (requiredRole) {
        const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
        if (!roles.includes(decoded.role as UserRole)) {
          return res.status(403).json({ error: 'Forbidden - insufficient permissions' });
        }
      }

      next();
    } catch (error) {
      console.error('Auth error:', error);
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  };
}

export function optionalAuth() {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = await verifyJwt(token);
        if (decoded.role !== 'admin' && decoded.role !== 'student') return next();
        req.user = decoded;
        req.companyId = decoded.companyId;
        req.projectId = decoded.projectId;
      } catch (error) {
        // Token invalid but continue without auth
      }
    }

    next();
  };
}
