import { Request, Response, NextFunction } from 'express';
import { getDb } from '../config/firebase';

export function isFeatureEnabled(company: FirebaseFirestore.DocumentData | undefined, featureKey: string) {
  return Boolean(company?.modules?.[featureKey]?.enabled || company?.features?.[featureKey]);
}

export function checkFeature(featureKey: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        return res.status(400).json({ error: 'No company context' });
      }

      const db = getDb();
      const companyDoc = await db.collection('companies').doc(companyId).get();

      if (!companyDoc.exists) {
        return res.status(404).json({ error: 'Company not found' });
      }

      const company = companyDoc.data();

      if (!isFeatureEnabled(company, featureKey)) {
        return res.status(403).json({ error: 'Feature not enabled' });
      }

      next();
    } catch (error) {
      console.error('Feature check error:', error);
      res.status(500).json({ error: 'Failed to check feature access' });
    }
  };
}

/**
 * Checks that a module is enabled in company.modules[moduleKey].enabled.
 * Falls back to company.features[moduleKey] for backward compatibility.
 */
export function checkModuleEnabled(moduleKey: string) {
  return checkFeature(moduleKey);
}
