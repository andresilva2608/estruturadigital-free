import { Router } from 'express';
import { getDb } from '../../../config/firebase';
import { authMiddleware } from '../../../middleware/auth';
import { dashboardActiveProducts } from '../../../services/dashboard-indicators';
import { customerDateRangeSchema } from '../../../services/customer-dashboard';
import { cacheKey, getOrSet } from '../../../utils/ttl-cache';

const router = Router();
router.use(authMiddleware('admin'));

router.get('/dashboard', async (req, res) => {
  const dates = customerDateRangeSchema.safeParse(req.query);
  if (!dates.success) return res.status(400).json({ error: 'Período inválido.' });
  const { startDate, endDate } = dates.data;
  const companyId = req.companyId!;
  const db = getDb();

  try {
    const result = await getOrSet(cacheKey('dash', companyId, 'free', startDate, endDate), 60_000, async () => {
      const company = db.collection('companies').doc(companyId);
      const [orders, customers, projects] = await Promise.all([
        db.collection('orders').where('companyId', '==', companyId).where('status', '==', 'paid').get(),
        db.collection('customers').where('companyId', '==', companyId).get(),
        company.collection('projects').get(),
      ]);
      const activeByProject = await Promise.all(projects.docs.map(project => dashboardActiveProducts(db, companyId, project.id)));
      const daily = new Map<string, { revenue: number; customers: number }>();
      const addDay = (raw: unknown) => {
        const iso = typeof raw === 'string' ? raw : (raw as { toDate?: () => Date } | null)?.toDate?.().toISOString();
        const date = iso?.slice(0, 10) || '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < startDate || date > endDate) return;
        const point = daily.get(date) ?? { revenue: 0, customers: 0 };
        daily.set(date, point);
        return point;
      };
      let revenue = 0;
      let purchases = 0;
      let newCustomers = 0;
      for (const order of orders.docs) {
        const data = order.data();
        const point = addDay(data.paidAt || data.createdAt);
        if (!point) continue;
        const amount = Number(data.amount) || 0;
        point.revenue += amount;
        revenue += amount;
        purchases++;
      }
      for (const customer of customers.docs) {
        const point = addDay(customer.get('createdAt'));
        if (!point) continue;
        point.customers++;
        newCustomers++;
      }
      return {
        revenue,
        purchases,
        newCustomers,
        activeProductsCount: activeByProject.reduce((sum, count) => sum + count, 0),
        daily: Array.from(daily, ([date, point]) => ({ date, ...point })).sort((a, b) => a.date.localeCompare(b.date)),
      };
    });
    res.set('Cache-Control', 'no-store').json(result);
  } catch (error) {
    console.error('Falha ao consultar o painel geral:', error);
    res.status(500).json({ error: 'Não foi possível carregar os indicadores.' });
  }
});

export default router;
