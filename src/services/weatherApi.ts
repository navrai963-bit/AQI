import { inferRegionFromCountryCode } from '../data/cities';
import type {
  CityLocation,
  CityReading,
  CitySummary,
  DailyPoint,
  HourlyPoint,
} from '../types/weather';
import {
  estimateUsAqiFromPm25,
  formatDayLabel,
  formatHourLabel,
} from '../utils/airQuality';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const REVERSE_GEOCODE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const FETCH_TIMEOUT_MS = 10000;

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Request failed (${res.status})`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

interface GeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    country_code?: string;
    admin1?: string;
    timezone?: string;
  }>;
}

export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<CityLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '7',
    language: 'en',
    format: 'json',
  });

  const data = await fetchJson<GeocodingResponse>(`${GEOCODING_URL}?${params}`, signal);
  if (!data.results || !Array.isArray(data.results)) {
    return [];
  }

  return data.results.map((item) => ({
    id: `${item.name.toLowerCase().replace(/\s+/g, '-')}-${(item.country_code || 'xx').toLowerCase()}-${item.id}`,
    name: item.name,
    country: item.country || 'Unknown',
    admin1: item.admin1,
    region: inferRegionFromCountryCode(item.country_code, item.latitude, item.longitude),
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone,
  }));
}

interface ReverseGeocodeResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
  countryCode?: string;
}

export async function reverseGeocodeCity(
  latitude: number,
  longitude: number,
): Promise<CityLocation> {
  try {
    const params = new URLSearchParams({
      latitude: latitude.toFixed(4),
      longitude: longitude.toFixed(4),
      localityLanguage: 'en',
    });
    const data = await fetchJson<ReverseGeocodeResponse>(`${REVERSE_GEOCODE_URL}?${params}`);
    const name = data.city || data.locality || data.principalSubdivision || 'Your Location';
    const country = data.countryName || '';
    return {
      id: `geo-${latitude.toFixed(2)}-${longitude.toFixed(2)}`,
      name,
      country: country || `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
      admin1: data.principalSubdivision,
      region: inferRegionFromCountryCode(data.countryCode, latitude, longitude),
      latitude,
      longitude,
      timezone: 'auto',
    };
  } catch {
    return {
      id: `geo-${latitude.toFixed(2)}-${longitude.toFixed(2)}`,
      name: 'Your Location',
      country: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
      region: inferRegionFromCountryCode(undefined, latitude, longitude),
      latitude,
      longitude,
      timezone: 'auto',
    };
  }
}

interface GeoJsResponse {
  city?: string;
  region?: string;
  country?: string;
  country_code?: string;
  latitude?: string;
  longitude?: string;
  timezone?: string;
}

export async function detectCityByIp(): Promise<CityLocation> {
  const data = await fetchJson<GeoJsResponse>('https://get.geojs.io/v1/ip/geo.json');
  const lat = Number.parseFloat(data.latitude || '');
  const lon = Number.parseFloat(data.longitude || '');
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('Could not resolve approximate location');
  }
  const cityName = data.city || data.region || 'Your Area';
  return {
    id: `ip-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    name: cityName,
    country: data.country || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
    admin1: data.region && data.region !== cityName ? data.region : undefined,
    region: inferRegionFromCountryCode(data.country_code, lat, lon),
    latitude: lat,
    longitude: lon,
    timezone: data.timezone || 'auto',
  };
}

interface OpenMeteoWeatherResponse {
  timezone?: string;
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    weather_code: number;
    cloud_cover: number;
    surface_pressure: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max?: number[];
  };
}

interface OpenMeteoAirResponse {
  current?: {
    time: string;
    us_aqi: number | null;
    european_aqi: number | null;
    pm10: number | null;
    pm2_5: number | null;
    carbon_monoxide: number | null;
    nitrogen_dioxide: number | null;
    sulphur_dioxide: number | null;
    ozone: number | null;
    uv_index: number | null;
  };
  hourly?: {
    time: string[];
    us_aqi: Array<number | null>;
    european_aqi: Array<number | null>;
    pm2_5: Array<number | null>;
  };
}

function findCurrentHourIndex(times: string[], currentIso?: string): number {
  if (!times.length) return 0;
  if (currentIso) {
    const prefix = currentIso.slice(0, 13);
    const exact = times.findIndex((t) => t.startsWith(prefix));
    if (exact >= 0) return exact;
  }
  return 0;
}

export async function fetchCityReading(
  city: CityLocation,
  signal?: AbortSignal,
): Promise<CityReading> {
  const weatherParams = new URLSearchParams({
    latitude: city.latitude.toFixed(4),
    longitude: city.longitude.toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: 'temperature_2m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: city.timezone || 'auto',
    forecast_days: '7',
  });

  const airParams = new URLSearchParams({
    latitude: city.latitude.toFixed(4),
    longitude: city.longitude.toFixed(4),
    current: [
      'us_aqi',
      'european_aqi',
      'pm10',
      'pm2_5',
      'carbon_monoxide',
      'nitrogen_dioxide',
      'sulphur_dioxide',
      'ozone',
      'uv_index',
    ].join(','),
    hourly: 'us_aqi,european_aqi,pm2_5',
    timezone: city.timezone || 'auto',
    forecast_days: '2',
  });

  const [weather, air] = await Promise.all([
    fetchJson<OpenMeteoWeatherResponse>(`${WEATHER_URL}?${weatherParams}`, signal),
    fetchJson<OpenMeteoAirResponse>(`${AIR_QUALITY_URL}?${airParams}`, signal),
  ]);

  if (!weather.current || !air.current) {
    throw new Error('Incomplete weather or air quality response');
  }

  const wTimes = weather.hourly?.time ?? [];
  const aTimes = air.hourly?.time ?? [];
  const wStart = findCurrentHourIndex(wTimes, weather.current.time);

  // Align air quality hourly entries by timestamp string prefix (YYYY-MM-DDTHH)
  const airByHour = new Map<string, { usAqi: number | null; euAqi: number | null; pm25: number | null }>();
  aTimes.forEach((timeStr, idx) => {
    airByHour.set(timeStr.slice(0, 13), {
      usAqi: air.hourly?.us_aqi?.[idx] ?? null,
      euAqi: air.hourly?.european_aqi?.[idx] ?? null,
      pm25: air.hourly?.pm2_5?.[idx] ?? null,
    });
  });

  const hourly: HourlyPoint[] = [];
  for (let i = wStart; i < Math.min(wTimes.length, wStart + 24); i++) {
    const t = wTimes[i];
    const match = airByHour.get(t.slice(0, 13));
    hourly.push({
      time: t,
      hourLabel: i === wStart ? 'Now' : formatHourLabel(t),
      temperatureC: weather.hourly?.temperature_2m?.[i] ?? weather.current.temperature_2m,
      weatherCode: weather.hourly?.weather_code?.[i] ?? weather.current.weather_code,
      usAqi: match?.usAqi ?? null,
      euAqi: match?.euAqi ?? null,
      pm25: match?.pm25 ?? null,
    });
  }

  const daily: DailyPoint[] = (weather.daily?.time ?? []).slice(0, 7).map((dateStr, idx) => ({
    date: dateStr,
    dayLabel: formatDayLabel(dateStr, idx),
    tempMaxC: weather.daily?.temperature_2m_max?.[idx] ?? weather.current!.temperature_2m,
    tempMinC: weather.daily?.temperature_2m_min?.[idx] ?? weather.current!.temperature_2m,
    weatherCode: weather.daily?.weather_code?.[idx] ?? weather.current!.weather_code,
    precipitationProb: weather.daily?.precipitation_probability_max?.[idx] ?? 0,
  }));

  const pm25 = air.current.pm2_5;
  const resolvedUsAqi =
    air.current.us_aqi ?? (pm25 !== null ? estimateUsAqiFromPm25(pm25) : 0);
  const resolvedEuAqi =
    air.current.european_aqi ?? Math.round(resolvedUsAqi * 0.5);

  return {
    city: {
      ...city,
      timezone: weather.timezone || city.timezone,
    },
    temperatureC: weather.current.temperature_2m,
    feelsLikeC: weather.current.apparent_temperature,
    humidity: weather.current.relative_humidity_2m,
    windSpeedKmh: weather.current.wind_speed_10m,
    windDirectionDeg: weather.current.wind_direction_10m,
    surfacePressureHpa: weather.current.surface_pressure,
    cloudCover: weather.current.cloud_cover,
    uvIndex: air.current.uv_index,
    weatherCode: weather.current.weather_code,
    isDay: weather.current.is_day === 1,
    usAqi: Math.round(resolvedUsAqi),
    euAqi: Math.round(resolvedEuAqi),
    pollutants: {
      pm25: air.current.pm2_5,
      pm10: air.current.pm10,
      ozone: air.current.ozone,
      nitrogenDioxide: air.current.nitrogen_dioxide,
      sulphurDioxide: air.current.sulphur_dioxide,
      carbonMonoxide: air.current.carbon_monoxide,
    },
    hourly,
    daily,
    updatedAt: weather.current.time,
  };
}

export async function fetchWorldSummaries(
  cities: CityLocation[],
  signal?: AbortSignal,
): Promise<CitySummary[]> {
  if (!cities.length) return [];

  const lats = cities.map((c) => c.latitude.toFixed(4)).join(',');
  const lons = cities.map((c) => c.longitude.toFixed(4)).join(',');

  const weatherParams = new URLSearchParams({
    latitude: lats,
    longitude: lons,
    current: 'temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m',
  });

  const airParams = new URLSearchParams({
    latitude: lats,
    longitude: lons,
    current: 'us_aqi,european_aqi,pm2_5',
  });

  const [weatherRaw, airRaw] = await Promise.all([
    fetchJson<OpenMeteoWeatherResponse | OpenMeteoWeatherResponse[]>(
      `${WEATHER_URL}?${weatherParams}`,
      signal,
    ),
    fetchJson<OpenMeteoAirResponse | OpenMeteoAirResponse[]>(
      `${AIR_QUALITY_URL}?${airParams}`,
      signal,
    ),
  ]);

  const weatherArr = Array.isArray(weatherRaw) ? weatherRaw : [weatherRaw];
  const airArr = Array.isArray(airRaw) ? airRaw : [airRaw];

  return cities.map((city, idx) => {
    const w = weatherArr[idx]?.current;
    const a = airArr[idx]?.current;
    const pm25 = a?.pm2_5 ?? null;
    const usAqi = a?.us_aqi ?? (pm25 !== null ? estimateUsAqiFromPm25(pm25) : 0);
    const euAqi = a?.european_aqi ?? Math.round(usAqi * 0.5);

    return {
      city,
      temperatureC: w?.temperature_2m ?? 0,
      weatherCode: w?.weather_code ?? 2,
      usAqi: Math.round(usAqi),
      euAqi: Math.round(euAqi),
      pm25,
      windSpeedKmh: w?.wind_speed_10m ?? 0,
      humidity: w?.relative_humidity_2m ?? 0,
    };
  });
}

export interface CoordAirSnapshot {
  usAqi: number;
  euAqi: number;
  pm25: number | null;
  pm10: number | null;
}

export function coordKey(latitude: number, longitude: number): string {
  return `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
}

/**
 * Fetches live AQI and particulate readings for many global locations using
 * coordinate deduplication and small parallel Open-Meteo batch requests.
 */
export async function fetchBatchAirQuality(
  locations: Array<{ latitude: number; longitude: number }>,
  signal?: AbortSignal,
): Promise<Map<string, CoordAirSnapshot>> {
  const uniqueCoords = new Map<string, { latitude: number; longitude: number }>();
  for (const loc of locations) {
    const key = coordKey(loc.latitude, loc.longitude);
    if (!uniqueCoords.has(key)) {
      uniqueCoords.set(key, loc);
    }
  }

  const allEntries = Array.from(uniqueCoords.entries());
  const chunkSize = 35;
  const chunks: Array<Array<[string, { latitude: number; longitude: number }]>> = [];
  for (let i = 0; i < allEntries.length; i += chunkSize) {
    chunks.push(allEntries.slice(i, i + chunkSize));
  }

  const results = new Map<string, CoordAirSnapshot>();
  await Promise.all(
    chunks.map(async (chunk) => {
      const lats = chunk.map(([, c]) => c.latitude.toFixed(4)).join(',');
      const lons = chunk.map(([, c]) => c.longitude.toFixed(4)).join(',');
      const params = new URLSearchParams({
        latitude: lats,
        longitude: lons,
        current: 'us_aqi,european_aqi,pm2_5,pm10',
      });
      const raw = await fetchJson<OpenMeteoAirResponse | OpenMeteoAirResponse[]>(
        `${AIR_QUALITY_URL}?${params}`,
        signal,
      );
      const arr = Array.isArray(raw) ? raw : [raw];
      chunk.forEach(([key], idx) => {
        const cur = arr[idx]?.current;
        const pm25 = cur?.pm2_5 ?? null;
        const usAqi = cur?.us_aqi ?? (pm25 !== null ? estimateUsAqiFromPm25(pm25) : 0);
        const euAqi = cur?.european_aqi ?? Math.round(usAqi * 0.5);
        results.set(key, {
          usAqi: Math.round(usAqi),
          euAqi: Math.round(euAqi),
          pm25,
          pm10: cur?.pm10 ?? null,
        });
      });
    }),
  );

  return results;
}
