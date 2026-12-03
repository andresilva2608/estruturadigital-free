import {describe,it,expect} from 'vitest';
import {computeFinanceSummary} from './finance-calc';
const config={taxRate:0,pixFeeRate:0,cardFeeRate:0};
describe('Resultado com mídia paga',()=>{
  it('desconta mídia uma vez além de taxas reais, sem alterar receita',()=>{
    const result=computeFinanceSummary([],config,670,'2026-08-12','2026-09-11',{platformFees:21.01},100);
    expect(result.adSpendAmount).toBe(100);expect(result.totalExpenses).toBeCloseTo(121.01);expect(result.netResult).toBeCloseTo(548.99);
  });
  it('mantém despesas recorrentes, únicas no intervalo, tributos e fallback de taxas',()=>{
    const result=computeFinanceSummary([
      {id:'r',expenseType:'Recorrente',date:'2026-09-01',description:'Ferramenta',category:'Ferramentas',value:10},
      {id:'v',expenseType:'Única',date:'2026-09-10',description:'Agência',category:'Marketing',value:20},
      {id:'old',expenseType:'Única',date:'2026-08-01',description:'Antiga',category:'Outros',value:999},
    ],{taxRate:6,pixFeeRate:1,cardFeeRate:5},1000,'2026-09-01','2026-09-11',{platformFees:5,revenueNoFeePix:100,revenueNoFeeCard:200},200);
    expect(result.taxAmount).toBe(60);expect(result.platformFeeAmount).toBe(16);expect(result.totalExpenses).toBe(306);expect(result.netResult).toBe(694);
  });
  it('gasto não confirmado impede um lucro aparentemente maior',()=>{
    for(const ads of [null,NaN,-1]){const r=computeFinanceSummary([],config,670,undefined,undefined,undefined,ads);expect(r.totalExpenses).toBeNull();expect(r.netResult).toBeNull();}
  });
  it('zero confirmado é diferente de indisponível e resultado pode ser negativo',()=>{
    expect(computeFinanceSummary([],config,100,undefined,undefined,undefined,0).netResult).toBe(100);
    expect(computeFinanceSummary([],config,100,undefined,undefined,undefined,200).netResult).toBe(-100);
  });
});
