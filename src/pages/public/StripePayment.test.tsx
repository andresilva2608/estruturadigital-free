import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { loadStripe } from '@stripe/stripe-js/pure';
import { StripePayment } from './StripePayment';

vi.mock('@stripe/stripe-js/pure', () => ({ loadStripe: vi.fn() }));
const session = { orderId: 'demo', publicKey: 'pk_test_x', clientSecret: 'mock_session' };

it('monta o cartão na Stripe, aguarda a conclusão e encerra o formulário', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const checkout = { mount: vi.fn(), destroy: vi.fn() };
  const create = vi.fn().mockResolvedValue(checkout);
  vi.mocked(loadStripe).mockResolvedValue({ createEmbeddedCheckoutPage: create } as never);
  const complete = vi.fn();
  const { unmount } = render(<StripePayment session={session} onComplete={complete} onBack={vi.fn()} />);
  await waitFor(() => expect(checkout.mount).toHaveBeenCalledOnce());
  expect(complete).not.toHaveBeenCalled();
  expect(create.mock.calls[0][0].clientSecret).toBe(session.clientSecret);
  create.mock.calls[0][0].onComplete();
  expect(complete).toHaveBeenCalledOnce();
  unmount();
  expect(checkout.destroy).toHaveBeenCalledOnce();
  scroll.mockRestore();
});

it('oferece retorno se o formulário seguro não carregar', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.mocked(loadStripe).mockResolvedValue(null);
  const back = vi.fn();
  render(<StripePayment session={session} onComplete={vi.fn()} onBack={back} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
  screen.getByRole('button').click();
  expect(back).toHaveBeenCalledOnce();
  scroll.mockRestore();
});
