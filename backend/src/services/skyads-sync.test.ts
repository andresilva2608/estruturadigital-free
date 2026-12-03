import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getEntities, getInsights } from './meta-ads-enhanced';
import { hasFreshInsightsCoverage, insightsCoverageKey, parseInsightRow, singleSummaryCurrency, summarizeCampaignFunnels } from './skyads-insights';
import { ensureInsightsForCompany } from './skyads-insights';
import { getDb } from '../config/firebase';
import { findObsoleteEntityDocs } from './skyads-sync';

const json = (body: any, status = 200) => new Response(JSON.stringify(body), { status });
const volumeError = () => json({ error: { code: 1, message: 'Please reduce the amount of data you are asking for' } }, 500);

test('snapshot reconciliation retires legacy duplicates and absent entities only in the selected account', () => {
  const doc = (id: string, adAccountId: string, level = 'campaign') => ({ id, data: () => ({ adAccountId, level }) });
  const docs = [doc('123', '111'), doc('campaign_123', 'act_111'), doc('gone', '111'),
    doc('other-account', '222'), doc('unknown', '111', 'custom')];
  assert.deepEqual(findObsoleteEntityDocs(docs, 'act_111', new Set(['123'])).map(d => d.id), ['campaign_123', 'gone']);
  assert.deepEqual(findObsoleteEntityDocs(docs, '222', new Set(['other-account'])), []);
});

test('consolidation accepts equal currencies and rejects mixed or unknown currencies', () => {
  assert.equal(singleSummaryCurrency([{ currency: 'BRL' }, { currency: 'brl' }]), 'BRL');
  assert.throws(() => singleSummaryCurrency([{ currency: 'BRL' }, { currency: 'USD' }]), /moedas diferentes/);
  assert.throws(() => singleSummaryCurrency([{ currency: 'BRL' }, {}]), /moedas diferentes/);
});

test('entity pagination follows short pages, normalizes act_ and keeps credentials out of URLs', async t => {
  const requests: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string, options: RequestInit) => {
    const url = new URL(input);
    requests.push(url);
    assert.equal(url.searchParams.has('access_token'), false);
    assert.equal((options.headers as any).Authorization, 'Bearer test-token');
    assert.equal(url.pathname.endsWith('/act_123/campaigns'), true);
    assert.equal(url.searchParams.get('limit'), '25');
    if (!url.searchParams.has('after')) {
      url.searchParams.set('after', 'page-two');
      url.pathname = url.pathname.replace(/^\/v\d+\.\d+\//, '/v26.0/');
      url.searchParams.set('access_token', 'must-not-be-forwarded-in-url');
      return json({ data: [{ id: 'a' }], paging: { next: url.toString() } });
    }
    return json({ data: [{ id: 'b' }] });
  });
  assert.deepEqual(await getEntities('act_123', 'campaign', 'test-token'), { data: [{ id: 'a' }, { id: 'b' }] });
  assert.equal(requests.length, 2);
});

test('volume errors shrink only the failed page without duplicates or losing the cursor', async t => {
  const limits: number[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input);
    if (!url.searchParams.has('after')) {
      url.searchParams.set('after', 'cursor');
      return json({ data: [{ id: 'first' }], paging: { next: url.toString() } });
    }
    assert.equal(url.searchParams.get('after'), 'cursor');
    const limit = Number(url.searchParams.get('limit'));
    limits.push(limit);
    if (limit > 6) return volumeError();
    return json({ data: [{ id: 'last' }] });
  });
  assert.deepEqual((await getEntities('123', 'ad', 'test-token')).data, [{ id: 'first' }, { id: 'last' }]);
  assert.deepEqual(limits, [25, 12, 6]);
});

test('volume errors stop at one row and do not report partial success', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return volumeError(); });
  await assert.rejects(getEntities('123', 'ad', 'test-token'), /reduce the amount/);
  assert.equal(calls, 5);
});

test('OAuth errors preserve Meta code 190 without retrying', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return json({ error: { code: 190, message: 'Invalid OAuth access token' } }, 400);
  });
  await assert.rejects(getEntities('123', 'campaign', 'test-token'), (err: any) => err.metaCode === 190);
  assert.equal(calls, 1);
});

test('quota exhaustion does not generate immediate retry traffic', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return json({ error: { code: 17, message: 'User request limit reached' } }, 400);
  });
  await assert.rejects(getEntities('123', 'campaign', 'test-token'), (err: any) => err.metaCode === 17);
  assert.equal(calls, 1);
});

test('pagination rejects foreign destinations before sending credentials', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return json({ data: [], paging: { next: 'https://example.com/steal' } });
  });
  await assert.rejects(getEntities('123', 'campaign', 'test-token'), /unexpected pagination URL/);
  assert.equal(calls, 1);
});

test('pagination rejects cycles and malformed pages', async t => {
  t.mock.method(globalThis, 'fetch', async (input: string) => json({ data: [], paging: { next: input } }));
  await assert.rejects(getEntities('123', 'campaign', 'test-token'), /repeated a page/);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => json({ unexpected: [] }));
  await assert.rejects(getEntities('123', 'campaign', 'test-token'), /invalid page/);
});

test('insights paginate with the exact requested account, level and date range', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input);
    calls++;
    assert.equal(url.pathname.endsWith('/act_456/insights'), true);
    assert.equal(url.searchParams.get('level'), 'campaign');
    assert.deepEqual(JSON.parse(url.searchParams.get('time_range')!), { since: '2026-08-01', until: '2026-08-30' });
    if (calls === 1) {
      url.searchParams.set('after', 'next');
      return json({ data: [{ campaign_id: 'a' }], paging: { next: url.toString() } });
    }
    return json({ data: [{ campaign_id: 'b' }] });
  });
  assert.equal((await getInsights('456', 'test-token', '2026-08-01', '2026-08-30')).data.length, 2);
});

test('coverage distinguishes account, level, date range, empty success and freshness', () => {
  const now = Date.parse('2026-09-04T22:00:00Z');
  const coverage = { since: '2026-08-28', until: '2026-09-04', fetchedAt: new Date(now).toISOString(), completed: true, rows: 0 };
  assert.equal(hasFreshInsightsCoverage(coverage, '2026-08-28', '2026-09-04', now), true);
  assert.equal(hasFreshInsightsCoverage(coverage, '2026-08-05', '2026-09-04', now), false);
  assert.equal(hasFreshInsightsCoverage(coverage, '2026-08-28', '2026-09-04', now + 300_000), false);
  assert.equal(hasFreshInsightsCoverage({ ...coverage, completed: false }, coverage.since, coverage.until, now), false);
  assert.equal(hasFreshInsightsCoverage(undefined, coverage.since, coverage.until, now), false);
  assert.notEqual(insightsCoverageKey('123', 'campaign', coverage.since, coverage.until), insightsCoverageKey('456', 'campaign', coverage.since, coverage.until));
  assert.notEqual(insightsCoverageKey('123', 'campaign', coverage.since, coverage.until), insightsCoverageKey('123', 'ad', coverage.since, coverage.until));
  assert.equal(insightsCoverageKey('act_123', 'campaign', coverage.since, coverage.until), insightsCoverageKey('123', 'campaign', coverage.since, coverage.until));
});

for (const failFirst of [false, true]) {
  test(`multi-account refresh isolates coverage and upstream failures (failure=${failFirst})`, async t => {
    const db = getDb();
    const since = '2026-08-05';
    const until = '2026-09-04';
    const companyId = `test-company-${failFirst}`;
    const doc = (id: string, data: any) => ({ id, exists: true, data: () => data });
    const accounts = ['111', '222'].map(id => doc(id, { accountId: id, tokenRef: 'shared' }));
    const requested: string[] = [];
    const completed: string[] = [];
    t.mock.method(db, 'collection', (path: string) => {
      assert.ok(path.startsWith(`companies/${companyId}/skyads/data/`));
      const query: any = {
        where: () => query,
        limit: () => query,
        get: async () => path.endsWith('/ad_accounts')
          ? { docs: accounts, size: 2 }
          : { docs: [doc('campaign_b', { entityId: 'b', adAccountId: '222', level: 'campaign', spend: 10 })], size: 1 },
        doc: (id: string) => ({ id, path: `${path}/${id}`, set: async () => { completed.push(id); } }),
      };
      return query;
    });
    t.mock.method(db, 'getAll', async (...refs: any[]) => {
      if (refs[0].path.includes('/meta_tokens/')) {
        assert.equal(refs.length, 1);
        return [doc('shared', { encryptedToken: 'fake-test-token' })];
      }
      return refs.map(ref => doc(ref.id, !failFirst && ref.id.startsWith('222_')
        ? { completed: true, since, until, fetchedAt: new Date().toISOString(), rows: 0, campaignFunnelVersion: 1 }
        : undefined));
    });
    t.mock.method(db, 'batch', () => ({ set: () => {}, commit: async () => {} } as any));
    t.mock.method(globalThis, 'fetch', async (input: string) => {
      const url = new URL(input);
      const id = url.pathname.includes('act_111') ? '111' : '222';
      requested.push(id);
      assert.deepEqual(JSON.parse(url.searchParams.get('time_range')!), { since, until });
      if (failFirst && id === '111') return json({ error: { code: 190, message: 'Invalid OAuth access token' } }, 400);
      return json({ data: [{ campaign_id: id, date_start: since, spend: '10' }] });
    });
    t.mock.method(console, 'error', () => {});
    const result = await ensureInsightsForCompany(companyId, undefined, since, until);
    assert.deepEqual(requested, failFirst ? ['111', '222'] : ['111']);
    assert.equal(result.errors.length, failFirst ? 1 : 0);
    if (failFirst) assert.match(result.errors[0], /Conta 111/);
    assert.equal(completed.length, 1);
    assert.ok(completed[0].startsWith(failFirst ? '222_' : '111_'));
  });
}

test('campaign funnel uses link clicks and de-duplicates Meta purchase aliases', () => {
  const parsed = parseInsightRow({
    impressions: '1000', clicks: '150', inline_link_clicks: '94', spend: '30',
    actions: [
      { action_type: 'link_click', value: '97' },
      { action_type: 'landing_page_view', value: '70' },
      { action_type: 'offsite_conversion.fb_pixel_view_content', value: '66' },
      { action_type: 'offsite_conversion.fb_pixel_add_to_cart', value: '0' },
      { action_type: 'offsite_conversion.fb_pixel_initiate_checkout', value: '7' },
      { action_type: 'offsite_conversion.fb_pixel_purchase', value: '4' },
      { action_type: 'omni_purchase', value: '5' },
    ],
    action_values: [
      { action_type: 'offsite_conversion.fb_pixel_purchase', value: '100' },
      { action_type: 'omni_purchase', value: '120' },
    ],
  });
  assert.equal(parsed.clicks, 150);
  assert.deepEqual(parsed.funnel, {
    linkClicks: 94, landingPageViews: 70, contentViews: 66, addToCart: 0,
    checkouts: 7, paymentInfo: null, purchases: 5, purchaseValue: 120,
  });
  assert.equal(parseInsightRow({ clicks: '12' }).funnel.linkClicks, null);
});

test('campaign totals distinguish missing events from reported zeros', () => {
  const rows = [
    { impressions: 140, spend: 12, linkClicks: 10, purchases: 1, purchaseValue: 39, addToCart: 0 },
    { impressions: 45, spend: 5, purchases: null, purchaseValue: null, contentViews: 0 },
  ];
  assert.deepEqual(summarizeCampaignFunnels(rows), {
    impressions: 185, spend: 17, linkClicks: 10, landingPageViews: null, contentViews: 0,
    addToCart: 0, checkouts: null, paymentInfo: null, purchases: 1, purchaseValue: 39,
  });
});
