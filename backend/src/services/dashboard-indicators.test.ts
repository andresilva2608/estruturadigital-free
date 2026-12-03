import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase-admin/firestore';
import { dashboardActiveProducts, dashboardPageViews, dashboardRecentTickets } from './dashboard-indicators';

test('ativos conta produtos published do projeto, não active nem ranking de vendas', async () => {
  const calls: any[] = [];
  const q: any = { collection: (v: string) => { calls.push(v); return q; }, doc: (v: string) => { calls.push(v); return q; },
    where: (...args: any[]) => { calls.push(args); return q; }, count: () => ({ get: async () => ({ data: () => ({ count: 3 }) }) }) };
  assert.equal(await dashboardActiveProducts(q, 'a', 'p'), 3);
  assert.deepEqual(calls, ['companies', 'a', 'projects', 'p', 'products', ['status', '==', 'published']]);
});

test('PV agrega só o intervalo, tenant e tipos corretos; deduz testes sem somar cópia do projeto', async () => {
  const calls: any[] = [];
  const db: any = { collection: (name: string) => { assert.equal(name, 'tracking_events'); return q([]); } };
  function q(filters: any[]): any {
    return { where: (...args: any[]) => q([...filters, args]), orderBy: () => q(filters), count: () => ({ get: async () => {
      calls.push(filters);
      const legacy = filters.some(([f, op, value]) => f === 'timestamp' && op === '>=' && value instanceof Timestamp);
      const tests = filters.some(([f]) => f === 'data.source');
      return { data: () => ({ count: legacy ? (tests ? 0 : 2) : (tests ? 1 : 10) }) };
    } }) };
  }
  const result = await dashboardPageViews(db, 'a', 'p', { startDate: '2026-09-10', endDate: '2026-09-10' });
  assert.equal(result, 11); assert.equal(calls.length, 4);
  for (const c of calls) {
    assert(c.some(([f, op, v]: any) => f === 'companyId' && v === 'a'));
    assert(c.some(([f, op, v]: any) => f === 'projectId' && v === 'p'));
    assert(c.some(([f, op, v]: any) => f === 'type' && op === 'in' && v.join(',') === 'page_view,PageView'));
  }
  assert(calls[0].some(([f, op, v]: any) => f === 'timestamp' && op === '>=' && v === '2026-09-10'));
  assert(calls[0].some(([f, op, v]: any) => f === 'timestamp' && op === '<' && v === '2026-09-11'));
});

test('atividade lê lote limitado sem mensagens e preserva status resolvido', async () => {
  const calls: any[] = [];
  const q: any = { where: (...args: any[]) => { calls.push(args); return q; }, orderBy: (...args: any[]) => { calls.push(args); return q; },
    limit: (n: number) => { assert.equal(n, 20); return q; }, get: async () => ({ docs: [
      { id: '1', data: () => ({ subject: 'Teste', status: 'resolved', updatedAt: '2026-09-11', messages: ['privado'] }) },
      { id: '2', data: () => ({ source: 'b2b', subject: 'Privado' }) },
    ] }) };
  const result = await dashboardRecentTickets({ collection: () => q } as any, 'a', 'p');
  assert.equal(result.length, 1); assert.equal(result[0].status, 'resolved');
  assert(!JSON.stringify(result).includes('privado'));
  assert.deepEqual(calls, [['companyId', '==', 'a'], ['projectId', '==', 'p'], ['updatedAt', 'desc']]);
});
