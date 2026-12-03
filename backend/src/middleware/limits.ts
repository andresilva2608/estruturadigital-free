import { getDb } from '../config/firebase';
import { FieldValue } from 'firebase-admin/firestore';

// ─── Helpers ────────────────────────────────────────────────────────────────

async function getCompany(companyId: string) {
  const db = getDb();
  const doc = await db.collection('companies').doc(companyId).get();
  if (!doc.exists) return null;
  return doc.data()!;
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

// ─── Limit Checks ────────────────────────────────────────────────────────────

/**
 * Check if the company has reached its project limit.
 * Returns { allowed: true } or { allowed: false, limit, used }.
 */
export async function checkProjectLimit(companyId: string) {
  const company = await getCompany(companyId);
  if (!company) return { allowed: false, limit: 0, used: 0 };

  const maxProjects: number = company.limits?.maxProjects ?? -1;
  if (maxProjects === -1) return { allowed: true };

  const db = getDb();
  const snap = await db
    .collection('companies')
    .doc(companyId)
    .collection('projects')
    .where('status', '!=', 'archived')
    .count()
    .get();

  const used = snap.data().count;
  return { allowed: used < maxProjects, limit: maxProjects, used };
}

/**
 * Check if the company has reached its product limit.
 * Products live at companies/{id}/projects/{pid}/products so we use collectionGroup.
 */
export async function checkProductLimit(companyId: string) {
  const company = await getCompany(companyId);
  if (!company) return { allowed: false, limit: 0, used: 0 };

  const maxProducts: number = company.limits?.maxProducts ?? -1;
  if (maxProducts === -1) return { allowed: true };

  const db = getDb();
  const snap = await db
    .collectionGroup('products')
    .where('companyId', '==', companyId)
    .get();

  // Archived (soft-deleted) products don't count toward the plan limit
  const used = snap.docs.filter((d: any) => d.data().status !== 'archived').length;
  return { allowed: used < maxProducts, limit: maxProducts, used };
}

/**
 * Check if the company has reached its customer limit.
 */
export async function checkCustomerLimit(companyId: string) {
  const company = await getCompany(companyId);
  if (!company) return { allowed: false, limit: 0, used: 0 };

  const maxCustomers: number = company.limits?.maxCustomers ?? -1;
  if (maxCustomers === -1) return { allowed: true };

  const db = getDb();
  const snap = await db
    .collection('customers')
    .where('companyId', '==', companyId)
    .count()
    .get();

  const used = snap.data().count;
  return { allowed: used < maxCustomers, limit: maxCustomers, used };
}

/**
 * Check if the company has enough storage quota for an upload.
 * @param fileSizeGB file size in GB
 */
export async function checkStorageLimit(companyId: string, fileSizeGB: number) {
  const company = await getCompany(companyId);
  if (!company) return { allowed: false, limit: 0, used: 0 };

  const maxStorage: number = company.limits?.maxStorage ?? -1;
  if (maxStorage === -1) return { allowed: true };

  const used: number = company.storageUsedGB ?? 0;
  return { allowed: used + fileSizeGB <= maxStorage, limit: maxStorage, used };
}

/**
 * Increment the storage used counter on the company document.
 */
export async function incrementStorage(companyId: string, fileSizeGB: number) {
  if (fileSizeGB <= 0) return;
  const db = getDb();
  await db.collection('companies').doc(companyId).update({
    storageUsedGB: FieldValue.increment(fileSizeGB),
    updatedAt: new Date(),
  });
}

/**
 * Check if the company has reached its Estrutura Digital Ads ad-client limit.
 */
export async function checkAdClientsLimit(companyId: string) {
  const company = await getCompany(companyId);
  if (!company) return { allowed: false, limit: 0, used: 0 };

  const maxAdClients: number = company.modules?.skyads?.maxAdClients ?? -1;
  if (maxAdClients === -1) return { allowed: true };

  const db = getDb();
  const snap = await db
    .collection('companies')
    .doc(companyId)
    .collection('skyads')
    .doc('data')
    .collection('clients')
    .count()
    .get();

  const used = snap.data().count;
  return { allowed: used < maxAdClients, limit: maxAdClients, used };
}
