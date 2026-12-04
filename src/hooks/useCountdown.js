import { useEffect, useState } from 'react';

// Milliseconds left until endsAtMs, ticking every second. 0 once it has passed.
export const useCountdown = (endsAtMs) => {
  const left = () => Math.max(0, (Number(endsAtMs) || 0) - Date.now());
  const [ms, setMs] = useState(left);
  useEffect(() => {
    setMs(left());
    if (!endsAtMs) return undefined;
    const timer = setInterval(() => setMs(left()), 1000);
    return () => clearInterval(timer);
  }, [endsAtMs]); // eslint-disable-line react-hooks/exhaustive-deps
  return ms;
};

export const countdownParts = (ms) => {
  const total = Math.floor(ms / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return [pad(Math.floor(total / 3600)), pad(Math.floor((total % 3600) / 60)), pad(total % 60)];
};
