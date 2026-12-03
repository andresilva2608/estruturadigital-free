import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { customerComparisonRange, type CustomerDateRange } from './customer-dashboard';

export async function dashboardActiveProducts(db: Firestore, companyId: string, projectId: string) {
  // Produto ativo na UI = published; 'active' é status de PROJETO, não de produto.
  const snap = await db.collection('companies').doc(companyId).collection('projects').doc(projectId)
    .collection('products').where('status', '==', 'published').count().get();
  return snap.data().count;
}

// tracking_events raiz é a fonte canônica; não somar a cópia do projeto.
export async function dashboardPageViews(db: Firestore, companyId: string, projectId: string, dates: CustomerDateRange) {
  const range = customerComparisonRange(dates);
  const base = db.collection('tracking_events').where('companyId', '==', companyId)
    .where('projectId', '==', projectId).where('type', 'in', ['page_view', 'PageView']);
  const bounds = [
    [range.startDate, range.endExclusive],
    [Timestamp.fromDate(new Date(range.startDate + 'T00:00:00Z')), Timestamp.fromDate(new Date(range.endExclusive + 'T00:00:00Z'))],
  ];
  const counts = await Promise.all(bounds.map(async ([from, to]) => {
    const q = base.where('timestamp', '>=', from).where('timestamp', '<', to).orderBy('timestamp', 'desc');
    const [all, tests] = await Promise.all([q.count().get(), q.where('data.source', '==', 'admin_test').count().get()]);
    return all.data().count - tests.data().count;
  }));
  return counts.reduce((sum, count) => sum + count, 0);
}

export async function dashboardRecentTickets(db: Firestore, companyId: string, projectId: string) {
  const snap = await db.collection('tickets').where('companyId', '==', companyId).where('projectId', '==', projectId)
    .orderBy('updatedAt', 'desc').limit(20).get();
  // Resumo somente, sem N+1 para mensagens nem conteúdo privado do atendimento.
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as any)).filter(d => d.source !== 'b2b').slice(0, 10)
    .map(d => ({ id: d.id, subject: d.subject || 'Atendimento', status: d.status || 'unknown',
      createdAt: d.createdAt || null, updatedAt: d.updatedAt || d.createdAt || null }));
}
