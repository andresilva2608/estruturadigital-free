import { Request, Response, NextFunction } from 'express';

export interface TenantContext {
  companyId: string;
  projectId?: string;
}

export function tenantMiddleware(requireProject = false) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Get tenant context from authenticated user or request params/headers
    let companyId = req.user?.companyId || req.params.companyId || req.headers['x-company-id'] as string;
    let projectId = req.user?.projectId || req.params.projectId || req.headers['x-project-id'] as string;

    // Superadmin can override tenant context — log for audit trail
    if (req.user?.role === 'superadmin') {
      const overrideCompany = req.params.companyId || req.query.companyId as string;
      const overrideProject = req.params.projectId || req.query.projectId as string;

      if (overrideCompany && overrideCompany !== req.user.companyId) {
        companyId = overrideCompany;
        try {
          const { getDb } = require('../config/firebase');
          getDb().collection('audit_logs').add({
            actorId: req.user.id,
            actorEmail: req.user.email,
            action: 'superadmin_tenant_override',
            targetCompanyId: overrideCompany,
            targetProjectId: overrideProject || null,
            path: req.path,
            method: req.method,
            ip: req.ip || req.socket?.remoteAddress || null,
            timestamp: new Date().toISOString(),
          }).catch(() => {}); // non-blocking
        } catch { /* audit log is best-effort — never block the request */ }
      }

      if (overrideProject) projectId = overrideProject;
    }

    if (!companyId) {
      return res.status(400).json({ error: 'Company ID is required' });
    }

    if (requireProject && !projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }

    req.companyId = companyId;
    req.projectId = projectId;

    next();
  };
}

export function validateTenantAccess() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Superadmin can access any tenant
    if (req.user?.role === 'superadmin') {
      return next();
    }

    // Admin/Student must match their companyId
    if (req.user?.companyId !== req.companyId) {
      return res.status(403).json({ error: 'Access denied to this company' });
    }

    // If projectId is set, validate access
    if (req.projectId && req.user?.projectId && req.user.projectId !== req.projectId) {
      // Allow admins to access any project in their company
      if (req.user?.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied to this project' });
      }
    }

    next();
  };
}
