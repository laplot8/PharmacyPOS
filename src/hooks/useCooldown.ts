import { useEffect, useState } from 'react';

/** Simple second-by-second countdown, e.g. for "Resend in Ns". */
export function useCooldown(seconds: number) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(timer);
  }, [remaining]);

  const start = () => setRemaining(seconds);
  const reset = () => setRemaining(0);

  return { remaining, start, reset };
}
