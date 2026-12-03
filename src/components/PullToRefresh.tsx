import { useRef, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

const THRESHOLD = 110; // px de resistência para disparar (puxada deliberada)
const MAX = 130;
const START_SLOP = 12; // ignora micro-arrastos antes de começar a puxar

/**
 * Pull-to-refresh para PWA instalado (onde o gesto nativo é desabilitado).
 * Só ativa quando a página está no topo e o arraste é para baixo.
 */
export function PullToRefresh({
  children,
  onRefresh,
}: {
  children: ReactNode;
  onRefresh: () => Promise<void> | void;
}) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    startY.current = window.scrollY <= 0 && !refreshing ? e.touches[0].clientY : null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const dy = e.touches[0].clientY - startY.current;
    // Só começa a puxar depois de vencer um "slop" inicial e com resistência,
    // para micro-arrastos não dispararem o reload sem intenção.
    if (dy > START_SLOP && window.scrollY <= 0) {
      setPull(Math.min((dy - START_SLOP) * 0.5, MAX));
    } else {
      setPull(0);
    }
  };

  const onTouchEnd = async () => {
    if (startY.current !== null && pull >= THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPull(THRESHOLD);
      try {
        await onRefresh();
      } finally {
        setTimeout(() => {
          setRefreshing(false);
          setPull(0);
        }, 600);
      }
    } else {
      setPull(0);
    }
    startY.current = null;
  };

  const active = refreshing || pull >= THRESHOLD;

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div
        className="flex items-center justify-center overflow-hidden"
        style={{ height: pull, transition: startY.current === null ? 'height 0.25s ease' : undefined }}
      >
        <RefreshCw
          className={cn('h-5 w-5 text-primary', active && 'animate-spin')}
          style={{ opacity: Math.min(pull / THRESHOLD, 1) }}
        />
      </div>
      {children}
    </div>
  );
}
