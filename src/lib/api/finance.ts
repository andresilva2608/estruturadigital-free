import api from './client';

export interface FinanceConfig {
  taxRate: number;          // alíquota de imposto (%) — variável
  pixFeeRate: number;       // taxa da plataforma p/ PIX à vista (%)
  cardFeeRate: number;      // taxa da plataforma p/ cartão parcelado (%)
  platformFeeRate?: number; // legado (taxa única) — mantido p/ compatibilidade
}

export interface FinanceExpense {
  id: string;
  date: string;
  expenseType: 'Recorrente' | 'Única';
  category: string;
  description: string;
  value: number;
}

export interface FinanceAdSpend {
  startDate: string; endDate: string; currency: string; status: 'complete' | 'partial';
  total: number | null; knownSpend: number; fetchedAt: string; note: string;
  accounts: Array<{ accountId: string; name: string; currency: string | null; spend: number | null; error?: string }>;
}

export const financeApi = {
  getAdSpend: async (range: { startDate: string; endDate: string }): Promise<{ data: FinanceAdSpend }> => {
    const { data } = await api.get('/finance/ad-spend', { params: range });
    return data;
  },
  getConfig: async (): Promise<{ data: FinanceConfig }> => {
    const { data } = await api.get('/finance/config');
    return data;
  },
  updateConfig: async (payload: Partial<FinanceConfig>): Promise<any> => {
    const { data } = await api.put('/finance/config', payload);
    return data;
  },
  getExpenses: async (): Promise<{ data: FinanceExpense[] }> => {
    const { data } = await api.get('/finance/expenses');
    return data;
  },
  createExpense: async (payload: Omit<FinanceExpense, 'id'>): Promise<any> => {
    const { data } = await api.post('/finance/expenses', payload);
    return data;
  },
  updateExpense: async (id: string, payload: Omit<FinanceExpense, 'id'>): Promise<any> => {
    const { data } = await api.put(`/finance/expenses/${id}`, payload);
    return data;
  },
  deleteExpense: async (id: string): Promise<void> => {
    await api.delete(`/finance/expenses/${id}`);
  },
};
