import { Timestamp, type Firestore, type Query } from 'firebase-admin/firestore';
import { z } from 'zod';

const DAY = 86400000;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
});
export const customerDateRangeSchema = z.object({ startDate: date, endDate: date })
  .refine(r => r.startDate <= r.endDate);
export type CustomerDateRange = z.infer<typeof customerDateRangeSchema>;

export function customerComparisonRange(raw: CustomerDateRange) {
  const range = customerDateRangeSchema.parse(raw);
  const start = Date.parse(range.startDate + 'T00:00:00Z');
  const endExclusive = Date.parse(range.endDate + 'T00:00:00Z') + DAY;
  const days = (endExclusive - start) / DAY;
  const day = (time: number) => new Date(time).toISOString().slice(0, 10);
  return { ...range, days, endExclusive: day(endExclusive),
    previousStartDate: day(start - days * DAY), previousEndDate: day(start - DAY) };
}

export function customerChange(current: number, previous: number) {
  return { current, previous, delta: current - previous,
    growthPercent: previous > 0 ? Math.round((current - previous) / previous * 1000) / 10 : current === 0 ? 0 : null };
}

// Datas ISO são o formato atual; imports antigos também têm Firestore Timestamp.
// As duas contagens usam intervalos disjuntos por tipo; não baixam documentos.
async function countRegistrations(query: Query, start: string, endExclusive: string) {
  const count = (from: string | Timestamp, until: string | Timestamp) => query
    .where('createdAt', '>=', from).where('createdAt', '<', until)
    .orderBy('createdAt', 'desc').count().get();
  const [iso, legacy] = await Promise.all([
    count(start, endExclusive),
    count(Timestamp.fromDate(new Date(start + 'T00:00:00Z')), Timestamp.fromDate(new Date(endExclusive + 'T00:00:00Z'))),
  ]);
  return iso.data().count + legacy.data().count;
}

export async function getDashboardCustomers(db: Firestore, companyId: string, projectId: string, raw?: CustomerDateRange) {
  const query = db.collection('customers').where('companyId', '==', companyId).where('projectId', '==', projectId);
  const total = (await query.count().get()).data().count;
  if (!raw) return { total, period: null };
  const range = customerComparisonRange(raw);
  try {
    const [current, previous] = await Promise.all([
      countRegistrations(query, range.startDate, range.endExclusive),
      countRegistrations(query, range.previousStartDate, range.startDate),
    ]);
    return { total, period: { ...range, ...customerChange(current, previous) } };
  } catch {
    // Um índice indisponível não deve virar zero nem derrubar o financeiro.
    return { total, period: null };
  }
}
