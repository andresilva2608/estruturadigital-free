import { BigQuery } from '@google-cloud/bigquery';

// BigQuery is disabled until the dataset is created in GCP.
// Set BQ_ENABLED=true in env vars to re-enable.
const BQ_ENABLED = process.env.BQ_ENABLED === 'true';

let bigquery: BigQuery | null = null;

function getBigQuery(): BigQuery {
  if (!bigquery) {
    bigquery = new BigQuery({
      projectId: process.env.GOOGLE_PROJECT_ID,
    });
  }
  return bigquery;
}

function assertBQEnabled(): void {
  if (!BQ_ENABLED) throw new Error('BigQuery not configured');
}

const dataset = process.env.BQ_DATASET || 'analytics';

// ─── Generic helpers ───

export async function insertRows(
  tableName: string,
  rows: Record<string, unknown>[]
): Promise<void> {
  assertBQEnabled();
  const table = getBigQuery().dataset(dataset).table(tableName);
  await table.insert(rows);
}

export async function runQuery<T = Record<string, unknown>>(
  query: string,
  params?: Record<string, unknown>
): Promise<T[]> {
  assertBQEnabled();
  const options = {
    query,
    params,
    location: process.env.GOOGLE_REGION || 'southamerica-east1',
  };

  const [rows] = await getBigQuery().query(options);
  return rows as T[];
}

// ─── Tracking event ingestion ───

// assertBQEnabled() is called inside insertRows and runQuery
export async function insertTrackingEvent(event: {
  type: string;
  companyId: string;
  projectId: string;
  customerId?: string;
  productId?: string;
  lessonId?: string;
  data?: Record<string, unknown>;
  utm?: Record<string, string>;
  timestamp: string;
}): Promise<void> {
  await insertRows('tracking_events', [{
    event_type: event.type,
    company_id: event.companyId,
    project_id: event.projectId,
    customer_id: event.customerId || null,
    product_id: event.productId || null,
    lesson_id: event.lessonId || null,
    event_data: event.data ? JSON.stringify(event.data) : null,
    utm_source: event.utm?.utm_source || null,
    utm_medium: event.utm?.utm_medium || null,
    utm_campaign: event.utm?.utm_campaign || null,
    utm_term: event.utm?.utm_term || null,
    utm_content: event.utm?.utm_content || null,
    event_timestamp: event.timestamp,
    ingested_at: new Date().toISOString(),
  }]);
}

// ─── Funnel stats ───

export async function getFunnelStats(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string
): Promise<Record<string, number>> {
  const query = `
    SELECT 
      event_type,
      COUNT(*) as count
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND event_timestamp BETWEEN @startDate AND @endDate
      AND event_type IN ('page_view', 'checkout_start', 'checkout_complete', 'purchase')
    GROUP BY event_type
  `;

  const rows = await runQuery<{ event_type: string; count: number }>(query, {
    companyId, projectId, startDate, endDate,
  });

  return rows.reduce((acc, row) => {
    acc[row.event_type] = row.count;
    return acc;
  }, {} as Record<string, number>);
}

// ─── Revenue over time ───

export async function getRevenueOverTime(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string,
  granularity: 'day' | 'week' | 'month' = 'day'
): Promise<{ date: string; revenue: number; count: number }[]> {
  const truncFn = granularity === 'month'
    ? 'DATE_TRUNC(PARSE_DATE("%Y-%m-%d", SUBSTR(event_timestamp, 1, 10)), MONTH)'
    : granularity === 'week'
    ? 'DATE_TRUNC(PARSE_DATE("%Y-%m-%d", SUBSTR(event_timestamp, 1, 10)), WEEK)'
    : 'PARSE_DATE("%Y-%m-%d", SUBSTR(event_timestamp, 1, 10))';

  const query = `
    SELECT 
      FORMAT_DATE('%Y-%m-%d', ${truncFn}) as date,
      SUM(CAST(JSON_VALUE(event_data, '$.amount') AS FLOAT64)) as revenue,
      COUNT(*) as count
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND event_type = 'purchase'
      AND event_timestamp BETWEEN @startDate AND @endDate
    GROUP BY date
    ORDER BY date
  `;

  return runQuery<{ date: string; revenue: number; count: number }>(query, {
    companyId, projectId, startDate, endDate,
  });
}

// ─── Customer growth ───

export async function getCustomerGrowth(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string
): Promise<{ date: string; customers: number }[]> {
  const query = `
    SELECT 
      FORMAT_DATE('%Y-%m-%d', PARSE_DATE('%Y-%m-%d', SUBSTR(event_timestamp, 1, 10))) as date,
      COUNT(DISTINCT customer_id) as customers
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND event_type = 'purchase'
      AND event_timestamp BETWEEN @startDate AND @endDate
    GROUP BY date
    ORDER BY date
  `;

  return runQuery<{ date: string; customers: number }>(query, {
    companyId, projectId, startDate, endDate,
  });
}

// ─── Top products by revenue ───

export async function getTopProductsByRevenue(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string,
  limit: number = 10
): Promise<{ productId: string; revenue: number; sales: number }[]> {
  const query = `
    SELECT 
      product_id as productId,
      SUM(CAST(JSON_VALUE(event_data, '$.amount') AS FLOAT64)) as revenue,
      COUNT(*) as sales
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND event_type = 'purchase'
      AND product_id IS NOT NULL
      AND event_timestamp BETWEEN @startDate AND @endDate
    GROUP BY product_id
    ORDER BY revenue DESC
    LIMIT @limit
  `;

  return runQuery<{ productId: string; revenue: number; sales: number }>(query, {
    companyId, projectId, startDate, endDate, limit,
  });
}

// ─── Engagement metrics ───

export async function getEngagementMetrics(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string
): Promise<{
  totalEvents: number;
  uniqueUsers: number;
  avgEventsPerUser: number;
  eventBreakdown: Record<string, number>;
}> {
  const query = `
    SELECT 
      event_type,
      COUNT(*) as count,
      COUNT(DISTINCT customer_id) as unique_users
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND event_timestamp BETWEEN @startDate AND @endDate
    GROUP BY event_type
  `;

  const rows = await runQuery<{ event_type: string; count: number; unique_users: number }>(query, {
    companyId, projectId, startDate, endDate,
  });

  const totalEvents = rows.reduce((sum, r) => sum + r.count, 0);
  const uniqueUsers = Math.max(...rows.map(r => r.unique_users), 0);
  const eventBreakdown = rows.reduce((acc, r) => {
    acc[r.event_type] = r.count;
    return acc;
  }, {} as Record<string, number>);

  return {
    totalEvents,
    uniqueUsers,
    avgEventsPerUser: uniqueUsers > 0 ? Math.round((totalEvents / uniqueUsers) * 100) / 100 : 0,
    eventBreakdown,
  };
}

// ─── Lesson completion rates ───

export async function getLessonCompletionRates(
  companyId: string,
  projectId: string,
  productId: string
): Promise<{ lessonId: string; starts: number; completions: number; rate: number }[]> {
  const query = `
    SELECT
      lesson_id as lessonId,
      COUNTIF(event_type = 'lesson_start') as starts,
      COUNTIF(event_type = 'lesson_complete') as completions
    FROM \`${dataset}.tracking_events\`
    WHERE company_id = @companyId
      AND project_id = @projectId
      AND product_id = @productId
      AND event_type IN ('lesson_start', 'lesson_complete')
      AND lesson_id IS NOT NULL
    GROUP BY lesson_id
    ORDER BY starts DESC
  `;

  const rows = await runQuery<{ lessonId: string; starts: number; completions: number }>(query, {
    companyId, projectId, productId,
  });

  return rows.map(r => ({
    ...r,
    rate: r.starts > 0 ? Math.round((r.completions / r.starts) * 10000) / 100 : 0,
  }));
}

// ─── Cohort analysis ───

export async function getCohortAnalysis(
  companyId: string,
  projectId: string,
  startDate: string,
  endDate: string
): Promise<{ cohort: string; period: number; retained: number; total: number; rate: number }[]> {
  const query = `
    WITH first_events AS (
      SELECT
        customer_id,
        FORMAT_DATE('%Y-%m', PARSE_DATE('%Y-%m-%d', SUBSTR(MIN(event_timestamp), 1, 10))) as cohort_month
      FROM \`${dataset}.tracking_events\`
      WHERE company_id = @companyId
        AND project_id = @projectId
        AND customer_id IS NOT NULL
        AND event_timestamp BETWEEN @startDate AND @endDate
      GROUP BY customer_id
    ),
    activity AS (
      SELECT
        t.customer_id,
        f.cohort_month,
        DATE_DIFF(
          PARSE_DATE('%Y-%m', FORMAT_DATE('%Y-%m', PARSE_DATE('%Y-%m-%d', SUBSTR(t.event_timestamp, 1, 10)))),
          PARSE_DATE('%Y-%m', f.cohort_month),
          MONTH
        ) as period
      FROM \`${dataset}.tracking_events\` t
      JOIN first_events f ON t.customer_id = f.customer_id
      WHERE t.company_id = @companyId
        AND t.project_id = @projectId
        AND t.event_timestamp BETWEEN @startDate AND @endDate
    )
    SELECT
      cohort_month as cohort,
      period,
      COUNT(DISTINCT customer_id) as retained,
      (SELECT COUNT(DISTINCT customer_id) FROM first_events WHERE cohort_month = a.cohort_month) as total
    FROM activity a
    GROUP BY cohort_month, period
    ORDER BY cohort_month, period
  `;

  const rows = await runQuery<{ cohort: string; period: number; retained: number; total: number }>(query, {
    companyId, projectId, startDate, endDate,
  });

  return rows.map(r => ({
    ...r,
    rate: r.total > 0 ? Math.round((r.retained / r.total) * 10000) / 100 : 0,
  }));
}

export { getBigQuery };
