import type { FinanceConfig, FinanceExpense } from '@/lib/api/finance';

export interface FinanceSummary {
  recurringTotal: number;     // despesas recorrentes × meses do período
  variableTotal: number;      // despesas únicas dentro do período
  taxAmount: number;          // alíquota de imposto aplicada sobre a receita
  platformFeeAmount: number;  // desconto da plataforma aplicado sobre a receita
  adSpendAmount: number | null; // mídia paga do Estrutura Digital Ads; null = fonte incompleta
  totalExpenses: number | null; // soma de tudo, somente quando gasto conhecido
  netResult: number | null;     // receita − totalExpenses
  months: number;             // nº de meses civis cobertos pelo período
}

// Conta quantos meses civis (YYYY-MM) distintos o período [start, end] cobre.
// Datas no formato "yyyy-MM-dd". Mínimo de 1.
function monthsInPeriod(startDate?: string, endDate?: string): number {
  if (!startDate || !endDate) return 1;
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return 1;
  const count = (ey - sy) * 12 + (em - sm) + 1;
  return Math.max(1, count);
}

export interface RealFees {
  // Taxa real cobrada pela plataforma (Mercado Pago), somada dos pedidos pagos no período.
  platformFees?: number;
  // Receita sem taxa real (pedidos antigos), separada por método p/ aplicar o % correto.
  revenueNoFeePix?: number;
  revenueNoFeeCard?: number;
}

/**
 * Calcula as despesas e o resultado líquido de um período.
 *
 * Despesas = recorrentes (valor mensal × meses do período)
 *          + únicas (datadas dentro do período)
 *          + imposto (taxRate% sobre a receita)
 *          + desconto da plataforma
 *
 * Para a taxa da plataforma, usamos o valor REAL retornado pelo Mercado Pago
 * (o mesmo "valor descontado" do painel) quando disponível, e caímos no
 * platformFeeRate% apenas para a receita de pedidos sem esse dado (ex: antigos).
 */
export function computeFinanceSummary(
  expenses: FinanceExpense[],
  config: Pick<FinanceConfig, 'taxRate' | 'pixFeeRate' | 'cardFeeRate' | 'platformFeeRate'>,
  revenue: number,
  startDate?: string,
  endDate?: string,
  realFees?: RealFees,
  adSpend: number | null = 0,
): FinanceSummary {
  const months = monthsInPeriod(startDate, endDate);

  let recurringMonthly = 0;
  let variableTotal = 0;

  for (const e of expenses) {
    if (e.expenseType === 'Recorrente') {
      recurringMonthly += e.value || 0;
    } else {
      // Única: só conta se a data cair dentro do período.
      const d = (e.date || '').slice(0, 10);
      const inRange =
        (!startDate || d >= startDate) && (!endDate || d <= endDate);
      if (inRange) variableTotal += e.value || 0;
    }
  }

  const recurringTotal = recurringMonthly * months;
  const taxAmount = revenue * ((config.taxRate || 0) / 100);

  // Taxa real do MP + estimativa (%) só para a parte da receita sem dado real,
  // aplicando a taxa de PIX ou cartão conforme o método de cada pedido.
  const legacy = config.platformFeeRate ?? 0;
  const pixRate = config.pixFeeRate ?? legacy;
  const cardRate = config.cardFeeRate ?? legacy;
  const realPlatformFees = realFees?.platformFees || 0;
  const platformFeeAmount =
    realPlatformFees +
    (realFees?.revenueNoFeePix || 0) * (pixRate / 100) +
    (realFees?.revenueNoFeeCard || 0) * (cardRate / 100);

  const adSpendAmount = adSpend !== null && Number.isFinite(adSpend) && adSpend >= 0 ? adSpend : null;
  const totalExpenses = adSpendAmount === null ? null : recurringTotal + variableTotal + taxAmount + platformFeeAmount + adSpendAmount;
  const netResult = totalExpenses === null ? null : revenue - totalExpenses;

  return {
    recurringTotal,
    variableTotal,
    taxAmount,
    platformFeeAmount,
    adSpendAmount,
    totalExpenses,
    netResult,
    months,
  };
}
