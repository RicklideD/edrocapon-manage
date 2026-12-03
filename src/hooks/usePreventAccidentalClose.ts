import { useEffect } from 'react';
import { useOrderStore } from '../store/useOrderStore';

export function usePreventAccidentalClose(): void {
  const hasActiveOrders = useOrderStore((state) =>
    Object.values(state.orders).some((order) => !order.isCompleted),
  );

  useEffect(() => {
    if (!hasActiveOrders) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasActiveOrders]);
}
