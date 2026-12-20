import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { z } from 'zod';
const forecast = z.object({ hourly: z.array(z.object({ dt: z.number(), temp: z.number() })).min(1) });
export async function weatherForecast(coordinates: number[]) {
  if (!env.OPENWEATHER_API_KEY) throw new ApiError(503, 'Weather provider is not configured', 'PROVIDER_NOT_CONFIGURED');
  const url = new URL('https://api.openweathermap.org/data/3.0/onecall');
  url.search = new URLSearchParams({ lat: String(coordinates[1]), lon: String(coordinates[0]), appid: env.OPENWEATHER_API_KEY, units: 'metric', exclude: 'minutely,daily,alerts' }).toString();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error();
    return forecast.parse(await response.json()).hourly.slice(0, 24);
  } catch { throw new ApiError(502, 'Weather forecast could not be retrieved', 'PROVIDER_ERROR'); }
}
