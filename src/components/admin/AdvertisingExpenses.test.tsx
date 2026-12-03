import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {AdvertisingExpenses} from './AdvertisingExpenses';
const state=vi.hoisted(()=>({query:vi.fn()}));
vi.mock('@/hooks/useFinance',()=>({useFinanceAdSpend:state.query}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('exibe gasto por conta e altera o intervalo sem criar despesas manuais',()=>{
  state.query.mockReturnValue({data:{data:{total:123.45,status:'complete',accounts:[{accountId:'123',name:'IELVT01',spend:123.45}],fetchedAt:'2026-09-11T10:00:00Z'}}});
  render(<AdvertisingExpenses/>);expect(screen.getAllByText(/123,45/)).toHaveLength(2);expect(screen.getByText('IELVT01')).toBeInTheDocument();
  const initial=state.query.mock.calls.at(-1)![0];
  expect((Date.parse(initial.endDate)-Date.parse(initial.startDate))/86400000+1).toBe(30);
  fireEvent.change(screen.getByLabelText('Início dos gastos com anúncios'),{target:{value:'2026-09-01'}});
  expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({startDate:'2026-09-01'}));
  expect(screen.getByText(/Não lance novamente/)).toBeInTheDocument();
});
it('erro parcial mostra aviso e subtotal claramente identificado',()=>{
  state.query.mockReturnValue({data:{data:{total:null,knownSpend:30,status:'partial',accounts:[],fetchedAt:'2026-09-11T10:00:00Z'}},refetch:vi.fn()});
  render(<AdvertisingExpenses/>);expect(screen.getByRole('alert')).toHaveTextContent('subtotal, não total');expect(screen.getByText('—')).toBeInTheDocument();
});
