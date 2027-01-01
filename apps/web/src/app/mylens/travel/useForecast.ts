import { useEffect, useState } from 'react';
import type { regions, Forecast } from './forecast';

export function useForecast(city:keyof typeof regions, date:string) {
  const [data, setData] = useState<Forecast | null>();
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const signal = controller.signal;
      try {
        const r = await fetch('/mylens/travel/forecast/' + city, { signal, credentials: 'omit' });
        const result = r.ok ? await r.json() : null;
        if (!signal.aborted) setData(result);
      } catch { if (!signal.aborted) setData(null); }
    };
    void load();
    const timer = setInterval(load, 1800000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [city, date]);
  return data;
}
