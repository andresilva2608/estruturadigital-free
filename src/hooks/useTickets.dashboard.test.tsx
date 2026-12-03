import { renderHook, act, cleanup } from '@testing-library/react';
import { afterEach, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useResolveTicket, useCloseTicket } from './useTickets';
vi.mock('@/lib/api/tickets', () => ({ ticketsApi: { resolve: vi.fn(async () => ({})), close: vi.fn(async () => ({})) } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(cleanup);
it.each([['resolver', useResolveTicket], ['encerrar', useCloseTicket]] as const)('%s atendimento atualiza lista e indicadores', async (_, hook) => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const { result } = renderHook(() => hook(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await act(async () => { await result.current.mutateAsync('ticket-test'); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['tickets'] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['analytics'] });
  client.clear();
});
