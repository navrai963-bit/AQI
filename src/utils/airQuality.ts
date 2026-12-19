import type {
  AqiCategory,
  AqiScale,
  CitySummary,
  RegionFilter,
  SortDirection,
  SortField,
  TempUnit,
  WeatherIconKind,
} from '../types/weather';

export const US_AQI_BANDS: AqiCategory[] = [
  {
    label: 'Good',
    shortLabel: 'Good',
    rangeText: '0 – 50',
    advice: 'Air quality is clean and poses little or no risk. Great conditions for all outdoor activities.',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    accentHex: '#15803d',
    bgTint: 'bg-emerald-50 dark:bg-emerald-950/40',
    borderTint: 'border-emerald-200 dark:border-emerald-800',
  },
  {
    label: 'Moderate',
    shortLabel: 'Moderate',
    rangeText: '51 – 100',
    advice: 'Acceptable air quality overall. Unusually sensitive individuals should consider limiting prolonged outdoor exertion.',
    textColor: 'text-amber-700 dark:text-amber-400',
    accentHex: '#b45309',
    bgTint: 'bg-amber-50 dark:bg-amber-950/40',
    borderTint: 'border-amber-200 dark:border-amber-800',
  },
  {
    label: 'Unhealthy for Sensitive Groups',
    shortLabel: 'Sensitive',
    rangeText: '101 – 150',
    advice: 'Older adults, children, and people with heart or lung conditions should reduce intense outdoor exercise.',
    textColor: 'text-orange-700 dark:text-orange-400',
    accentHex: '#c2410c',
    bgTint: 'bg-orange-50 dark:bg-orange-950/40',
    borderTint: 'border-orange-200 dark:border-orange-800',
  },
  {
    label: 'Unhealthy',
    shortLabel: 'Unhealthy',
    rangeText: '151 – 200',
    advice: 'Everyone may begin to experience health effects. Move vigorous workouts indoors and keep windows closed.',
    textColor: 'text-red-700 dark:text-red-400',
    accentHex: '#b91c1c',
    bgTint: 'bg-red-50 dark:bg-red-950/40',
    borderTint: 'border-red-200 dark:border-red-800',
  },
  {
    label: 'Very Unhealthy',
    shortLabel: 'Very Unhealthy',
    rangeText: '201 – 300',
    advice: 'Health alert: everyone should avoid prolonged outdoor exertion. Wear a fitted mask if stepping outside.',
    textColor: 'text-purple-800 dark:text-purple-300',
    accentHex: '#6b21a8',
    bgTint: 'bg-purple-50 dark:bg-purple-950/40',
    borderTint: 'border-purple-200 dark:border-purple-800',
  },
  {
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    rangeText: '301+',
    advice: 'Serious health risk for everyone. Stay indoors, seal drafts, and run air filtration if available.',
    textColor: 'text-rose-900 dark:text-rose-300',
    accentHex: '#881337',
    bgTint: 'bg-rose-50 dark:bg-rose-950/40',
    borderTint: 'border-rose-200 dark:border-rose-800',
  },
];

export const EU_AQI_BANDS: AqiCategory[] = [
  {
    label: 'Good',
    shortLabel: 'Good',
    rangeText: '0 – 20',
    advice: 'Air quality is very good. Enjoy your usual outdoor activities with no restrictions.',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    accentHex: '#15803d',
    bgTint: 'bg-emerald-50 dark:bg-emerald-950/40',
    borderTint: 'border-emerald-200 dark:border-emerald-800',
  },
  {
    label: 'Fair',
    shortLabel: 'Fair',
    rangeText: '21 – 40',
    advice: 'Clean air overall with minor trace pollutants. Safe for general outdoor activity.',
    textColor: 'text-teal-700 dark:text-teal-400',
    accentHex: '#0f766e',
    bgTint: 'bg-teal-50 dark:bg-teal-950/40',
    borderTint: 'border-teal-200 dark:border-teal-800',
  },
  {
    label: 'Moderate',
    shortLabel: 'Moderate',
    rangeText: '41 – 60',
    advice: 'Moderate pollution levels. Sensitive individuals should take extra breaks during strenuous outdoor exercise.',
    textColor: 'text-amber-700 dark:text-amber-400',
    accentHex: '#b45309',
    bgTint: 'bg-amber-50 dark:bg-amber-950/40',
    borderTint: 'border-amber-200 dark:border-amber-800',
  },
  {
    label: 'Poor',
    shortLabel: 'Poor',
    rangeText: '61 – 80',
    advice: 'Consider reducing intense outdoor physical activities, especially if you experience coughing or irritation.',
    textColor: 'text-orange-700 dark:text-orange-400',
    accentHex: '#c2410c',
    bgTint: 'bg-orange-50 dark:bg-orange-950/40',
    borderTint: 'border-orange-200 dark:border-orange-800',
  },
  {
    label: 'Very Poor',
    shortLabel: 'Very Poor',
    rangeText: '81 – 100',
    advice: 'Limit outdoor exposure for sensitive groups and reduce vigorous exercise outdoors for everyone.',
    textColor: 'text-red-700 dark:text-red-400',
    accentHex: '#b91c1c',
    bgTint: 'bg-red-50 dark:bg-red-950/40',
    borderTint: 'border-red-200 dark:border-red-800',
  },
  {
    label: 'Extremely Poor',
    shortLabel: 'Severe',
    rangeText: '101+',
    advice: 'Avoid outdoor exertion. Stay indoors with filtered air until levels improve.',
    textColor: 'text-rose-900 dark:text-rose-300',
    accentHex: '#881337',
    bgTint: 'bg-rose-50 dark:bg-rose-950/40',
    borderTint: 'border-rose-200 dark:border-rose-800',
  },
];

export function getAqiCategory(value: number, scale: AqiScale): AqiCategory {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (scale === 'eu') {
    if (safe <= 20) return EU_AQI_BANDS[0];
    if (safe <= 40) return EU_AQI_BANDS[1];
    if (safe <= 60) return EU_AQI_BANDS[2];
    if (safe <= 80) return EU_AQI_BANDS[3];
    if (safe <= 100) return EU_AQI_BANDS[4];
    return EU_AQI_BANDS[5];
  }
  if (safe <= 50) return US_AQI_BANDS[0];
  if (safe <= 100) return US_AQI_BANDS[1];
  if (safe <= 150) return US_AQI_BANDS[2];
  if (safe <= 200) return US_AQI_BANDS[3];
  if (safe <= 300) return US_AQI_BANDS[4];
  return US_AQI_BANDS[5];
}

export function getAqiScalePositionPct(value: number, scale: AqiScale): number {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  // Piecewise linear mapping so each labeled band occupies an equal 20% slice of the bar.
  const stops = scale === 'eu' ? [0, 20, 40, 60, 80, 100] : [0, 50, 100, 150, 200, 300];
  const last = stops[stops.length - 1];
  if (safe >= last) return 100;
  for (let i = 0; i < stops.length - 1; i++) {
    const start = stops[i];
    const end = stops[i + 1];
    if (safe <= end) {
      const fraction = (safe - start) / (end - start);
      return Number(((i + fraction) * 20).toFixed(2));
    }
  }
  return 100;
}

export function convertTemperature(tempC: number, unit: TempUnit): number {
  if (unit === 'F') {
    return (tempC * 9) / 5 + 32;
  }
  return tempC;
}

export function formatTemperature(tempC: number, unit: TempUnit): string {
  return `${Math.round(convertTemperature(tempC, unit))}°${unit}`;
}

export function convertWindSpeed(kmh: number, unit: TempUnit): number {
  if (unit === 'F') {
    return kmh * 0.621371;
  }
  return kmh;
}

export function formatWindSpeed(kmh: number, unit: TempUnit): string {
  const val = Math.round(convertWindSpeed(kmh, unit));
  return `${val} ${unit === 'F' ? 'mph' : 'km/h'}`;
}

export function degreesToCompass(deg: number): string {
  if (!Number.isFinite(deg)) return 'N';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return dirs[index];
}

export function formatCoordinates(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

export function describeWeatherCode(code: number): { label: string; icon: WeatherIconKind } {
  switch (code) {
    case 0:
      return { label: 'Clear sky', icon: 'sun' };
    case 1:
      return { label: 'Mainly clear', icon: 'sun' };
    case 2:
      return { label: 'Partly cloudy', icon: 'partly-cloudy' };
    case 3:
      return { label: 'Overcast', icon: 'cloud' };
    case 45:
    case 48:
      return { label: 'Foggy', icon: 'fog' };
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return { label: 'Drizzle', icon: 'drizzle' };
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return { label: 'Rain', icon: 'rain' };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return { label: 'Snow', icon: 'snow' };
    case 95:
    case 96:
    case 99:
      return { label: 'Thunderstorm', icon: 'storm' };
    default:
      return { label: 'Partly cloudy', icon: 'partly-cloudy' };
  }
}

export interface PollutantLevel {
  label: string;
  ratioPct: number;
  textColor: string;
  barColor: string;
}

export function evaluatePollutant(
  value: number | null,
  whoLimit: number,
  highLimit: number,
): PollutantLevel {
  if (value === null || !Number.isFinite(value)) {
    return {
      label: 'Unavailable',
      ratioPct: 0,
      textColor: 'text-slate-400 dark:text-slate-500',
      barColor: 'bg-slate-200 dark:bg-slate-700',
    };
  }
  const safe = Math.max(0, value);
  const ratioPct = Math.min(100, Math.round((safe / highLimit) * 100));

  if (safe <= whoLimit) {
    return {
      label: 'Low',
      ratioPct,
      textColor: 'text-emerald-700 dark:text-emerald-400',
      barColor: 'bg-emerald-600 dark:bg-emerald-500',
    };
  }
  if (safe <= whoLimit * 2.2) {
    return {
      label: 'Moderate',
      ratioPct,
      textColor: 'text-amber-700 dark:text-amber-400',
      barColor: 'bg-amber-600 dark:bg-amber-500',
    };
  }
  return {
    label: 'High',
    ratioPct,
    textColor: 'text-red-700 dark:text-red-400',
    barColor: 'bg-red-600 dark:bg-red-500',
  };
}

export function filterAndSortCitySummaries(
  cities: CitySummary[],
  options: {
    region: RegionFilter;
    query: string;
    sortField: SortField;
    sortDirection: SortDirection;
    scale: AqiScale;
  },
): CitySummary[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = cities.filter((item) => {
    if (options.region !== 'All' && item.city.region !== options.region) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${item.city.name} ${item.city.country} ${item.city.admin1 ?? ''}`.toLowerCase();
      return hay.includes(normalizedQuery);
    }
    return true;
  });

  const dir = options.sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    // Keep pinned cities grouped at top only when sorting isn't overriding strictly?
    // Sorting explicitly by column is clearer and matches user expectations.
    if (options.sortField === 'name') {
      return a.city.name.localeCompare(b.city.name) * dir;
    }
    if (options.sortField === 'temperature') {
      return (a.temperatureC - b.temperatureC) * dir;
    }
    const aAqi = options.scale === 'eu' ? a.euAqi : a.usAqi;
    const bAqi = options.scale === 'eu' ? b.euAqi : b.usAqi;
    return (aAqi - bAqi) * dir;
  });
}

export function formatHourLabel(isoTime: string): string {
  const parts = isoTime.split('T');
  if (parts.length < 2) return isoTime;
  return parts[1].slice(0, 5);
}

export function formatDayLabel(isoDate: string, index: number): string {
  if (index === 0) return 'Today';
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

export function estimateUsAqiFromPm25(pm25: number): number {
  const c = Math.max(0, pm25);
  if (c <= 12.0) return Math.round((50 / 12.0) * c);
  if (c <= 35.4) return Math.round(((100 - 51) / (35.4 - 12.1)) * (c - 12.1) + 51);
  if (c <= 55.4) return Math.round(((150 - 101) / (55.4 - 35.5)) * (c - 35.5) + 101);
  if (c <= 150.4) return Math.round(((200 - 151) / (150.4 - 55.5)) * (c - 55.5) + 151);
  if (c <= 250.4) return Math.round(((300 - 201) / (250.4 - 150.5)) * (c - 150.5) + 201);
  return Math.min(500, Math.round(((500 - 301) / (500.4 - 250.5)) * (c - 250.5) + 301));
}

export function computeTopRankings<
  T extends { usAqi: number; euAqi: number; pm25: number | null; name: string },
>(
  entries: T[],
  options: { mode: 'most' | 'least'; scale: AqiScale; limit?: number },
): T[] {
  const limit = options.limit ?? 10;
  const dir = options.mode === 'most' ? -1 : 1;

  return [...entries]
    .sort((a, b) => {
      const aAqi = options.scale === 'eu' ? a.euAqi : a.usAqi;
      const bAqi = options.scale === 'eu' ? b.euAqi : b.usAqi;
      if (aAqi !== bAqi) return (aAqi - bAqi) * dir;

      const aPm = a.pm25 ?? (options.mode === 'most' ? -1 : Number.POSITIVE_INFINITY);
      const bPm = b.pm25 ?? (options.mode === 'most' ? -1 : Number.POSITIVE_INFINITY);
      if (aPm !== bPm) return (aPm - bPm) * dir;

      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}
