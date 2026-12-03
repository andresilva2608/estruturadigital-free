import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase-admin/firestore';
import { customerChange, customerComparisonRange, getDashboardCustomers } from './customer-dashboard';

test('comparação usa o mesmo número de dias sem sobrepor os intervalos', () => {
  const range = customerComparisonRange({ startDate: '2026-09-01', endDate: '2026-09-11' });
  assert.equal(range.days, 11);
  assert.equal(range.endExclusive, '2026-09-12');
  assert.equal(range.previousStartDate, '2026-08-21');
  assert.equal(range.previousEndDate, '2026-08-31');
  assert.equal(customerComparisonRange({ startDate: '2024-02-29', endDate: '2024-02-29' }).previousStartDate, '2024-02-28');
});

test('rejeita datas inexistentes e intervalo invertido', () => {
  for (const range of [{ startDate: '2026-02-30', endDate: '2026-03-02' }, { startDate: '2026-09-02', endDate: '2026-09-01' }])
    assert.throws(() => customerComparisonRange(range));
});

test('crescimento, queda, igualdade e base zero sem percentual inventado', () => {
  assert.deepEqual(customerChange(15, 10), { current: 15, previous: 10, delta: 5, growthPercent: 50 });
  assert.equal(customerChange(5, 10).growthPercent, -50);
  assert.equal(customerChange(0, 10).growthPercent, -100);
  assert.equal(customerChange(0, 0).growthPercent, 0);
  assert.equal(customerChange(8, 0).growthPercent, null);
});

function database(failRanges = false) {
  const stamp = (s: string) => Timestamp.fromDate(new Date(s));
  const rows = [
    { companyId: 'a', projectId: 'p', createdAt: '2026-09-01T00:00:00.000Z' },
    { companyId: 'a', projectId: 'p', createdAt: stamp('2026-09-11T23:59:59.999Z') },
    { companyId: 'a', projectId: 'p', createdAt: '2026-08-31T23:59:59.999Z' },
    { companyId: 'a', projectId: 'p', createdAt: '2026-09-12T00:00:00.000Z' },
    { companyId: 'a', projectId: 'p' },
    { companyId: 'other', projectId: 'p', createdAt: '2026-09-03' },
    { companyId: 'a', projectId: 'other', createdAt: '2026-09-03' },
  ];
  let reads = 0;
  function query(filters: Array<[string, string, any]> = []): any {
    return {
      where: (field: string, op: string, value: any) => query([...filters, [field, op, value]]),
      orderBy: () => query(filters),
      count: () => ({ get: async () => {
        reads++;
        if (failRanges && filters.some(([field]) => field === 'createdAt')) throw Error('missing index');
        const matches = rows.filter(row => filters.every(([field, op, value]) => {
          const actual = (row as any)[field];
          if (op === '==') return actual === value;
          if (actual === undefined || (actual instanceof Timestamp) !== (value instanceof Timestamp)) return false;
          const a = actual instanceof Timestamp ? actual.toMillis() : actual;
          const b = value instanceof Timestamp ? value.toMillis() : value;
          return op === '>=' ? a >= b : a < b;
        }));
        return { data: () => ({ count: matches.length }) };
      } }),
    };
  }
  return { db: { collection: (name: string) => { assert.equal(name, 'customers'); return query(); } } as any, reads: () => reads };
}

test('contagens agregadas isolam tenant/projeto e incluem ISO + Timestamp sem duplicar', async () => {
  const fake = database();
  const result = await getDashboardCustomers(fake.db, 'a', 'p', { startDate: '2026-09-01', endDate: '2026-09-11' });
  assert.equal(result.total, 5);
  assert.equal(result.period?.current, 2);
  assert.equal(result.period?.previous, 1);
  assert.equal(fake.reads(), 5);
});

test('período vazio continua zero, sem substituir pelo total geral', async () => {
  const result = await getDashboardCustomers(database().db, 'a', 'p', { startDate: '2026-10-01', endDate: '2026-10-01' });
  assert.equal(result.total, 5);
  assert.equal(result.period?.current, 0);
});

test('falha de índice mantém total, mas não fabrica contagem do período', async () => {
  const result = await getDashboardCustomers(database(true).db, 'a', 'p', { startDate: '2026-09-01', endDate: '2026-09-11' });
  assert.deepEqual(result, { total: 5, period: null });
});
