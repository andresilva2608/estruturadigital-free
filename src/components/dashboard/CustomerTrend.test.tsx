import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, it, expect } from 'vitest';
import { CustomerTrend } from './CustomerTrend';
const range = { startDate: '2026-09-01', endDate: '2026-09-11', previousStartDate: '2026-08-21', previousEndDate: '2026-08-31', days: 11 };
afterEach(cleanup);
it('exibe queda em cadastros com base e janela corretas', () => {
  render(<CustomerTrend period={{ ...range, current: 5, previous: 10, delta: -5, growthPercent: -50 }} />);
  expect(screen.getByText('-50% em cadastros')).toHaveClass('text-destructive');
  expect(screen.getByText('-5 vs. período anterior (10)')).toBeInTheDocument();
  expect(screen.getByTitle('Comparação com 21/08/2026 a 31/08/2026')).toBeInTheDocument();
});
it('mostra crescimento e sinal positivo', () => {
  render(<CustomerTrend period={{ ...range, current: 15, previous: 10, delta: 5, growthPercent: 50 }} />);
  expect(screen.getByText('+50% em cadastros')).toHaveClass('text-success');
});
it('não inventa percentual quando o anterior é zero', () => {
  render(<CustomerTrend period={{ ...range, current: 3, previous: 0, delta: 3, growthPercent: null }} />);
  expect(screen.getByText('Sem base percentual anterior')).toBeInTheDocument();
});
it('zero é neutro e falha é indisponível', () => {
  const view = render(<CustomerTrend period={{ ...range, current: 0, previous: 0, delta: 0, growthPercent: 0 }} />);
  expect(screen.getByText('0% em cadastros')).toHaveClass('text-muted-foreground');
  view.rerender(<CustomerTrend period={null} />);
  expect(screen.getByText('Comparação indisponível')).toBeInTheDocument();
});
