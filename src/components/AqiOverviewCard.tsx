import { Bookmark, RefreshCw } from 'lucide-react';
import type { AqiScale, CityReading, TempUnit } from '../types/weather';
import {
  degreesToCompass,
  describeWeatherCode,
  formatCoordinates,
  formatTemperature,
  formatWindSpeed,
  getAqiCategory,
  getAqiScalePositionPct,
} from '../utils/airQuality';
import { WeatherIcon } from './WeatherIcon';

interface AqiOverviewCardProps {
  reading: CityReading;
  scale: AqiScale;
  unit: TempUnit;
  isPinned: boolean;
  isRefreshing: boolean;
  onTogglePin: () => void;
  onRefresh: () => void;
}

export function AqiOverviewCard({
  reading,
  scale,
  unit,
  isPinned,
  isRefreshing,
  onTogglePin,
  onRefresh,
}: AqiOverviewCardProps) {
  const aqiValue = scale === 'eu' ? reading.euAqi : reading.usAqi;
  const category = getAqiCategory(aqiValue, scale);
  const markerPct = getAqiScalePositionPct(aqiValue, scale);
  const weatherDesc = describeWeatherCode(reading.weatherCode);
  const scaleName = scale === 'eu' ? 'European AQI' : 'US EPA AQI';

  const spectrumGradient =
    scale === 'eu'
      ? 'linear-gradient(90deg, #16a34a 0%, #0d9488 20%, #d97706 40%, #ea580c 60%, #dc2626 80%, #881337 100%)'
      : 'linear-gradient(90deg, #16a34a 0%, #d97706 20%, #ea580c 40%, #dc2626 60%, #7e22ce 80%, #881337 100%)';

  const scaleTicks =
    scale === 'eu'
      ? ['0', '20', '40', '60', '80', '100+']
      : ['0', '50', '100', '150', '200', '300+'];

  const updatedLabel = reading.updatedAt.includes('T')
    ? reading.updatedAt.split('T')[1].slice(0, 5)
    : reading.updatedAt;

  return (
    <section
      aria-label={`Current weather and air quality in ${reading.city.name}`}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-7 transition-colors">
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {reading.city.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                {[reading.city.admin1, reading.city.country].filter(Boolean).join(', ')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                {formatCoordinates(reading.city.latitude, reading.city.longitude)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                Updated {updatedLabel} local
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onTogglePin}
              aria-pressed={isPinned}
              className={`h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                isPinned
                  ? 'border-sky-600 dark:border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Bookmark
                className="w-3.5 h-3.5"
                fill={isPinned ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              {isPinned ? 'Saved' : 'Save city'}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label={`Refresh weather and AQI for ${reading.city.name}`}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 inline-flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-8">
          <div className="shrink-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{scaleName}</div>
            <div
              data-testid="current-aqi-value"
              className={`mt-1 font-mono text-6xl sm:text-7xl font-semibold tracking-tight tabular-nums leading-none ${category.textColor}`}
            >
              {aqiValue}
            </div>
          </div>

          <div className="min-w-0 pb-1">
            <div
              data-testid="current-aqi-label"
              className={`text-xl font-semibold tracking-tight ${category.textColor}`}
            >
              {category.label}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-md">
              {category.advice}
            </p>
          </div>
        </div>

        <div>
          <div
            className="relative h-2.5 rounded-full overflow-visible"
            style={{ background: spectrumGradient }}
          >
            <span
              aria-hidden="true"
              style={{ left: `${markerPct}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-[3px] border-slate-900 dark:border-slate-950 shadow-sm transition-all duration-300"
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {scaleTicks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Current weather
            </div>
            <div
              data-testid="current-temp-value"
              className="mt-1 font-mono text-5xl sm:text-6xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none"
            >
              {formatTemperature(reading.temperatureC, unit)}
            </div>
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {weatherDesc.label}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="tabular-nums">
                Feels like {formatTemperature(reading.feelsLikeC, unit)}
              </span>
            </div>
          </div>

          <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0">
            <WeatherIcon code={reading.weatherCode} className="w-6 h-6" />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Humidity</dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {Math.round(reading.humidity)}%
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Wind</dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatWindSpeed(reading.windSpeedKmh, unit)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {degreesToCompass(reading.windDirectionDeg)}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">UV index</dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {reading.uvIndex !== null ? reading.uvIndex.toFixed(1) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Pressure</dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {Math.round(reading.surfacePressureHpa)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">hPa</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Cloud cover</dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {Math.round(reading.cloudCover)}%
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              {scale === 'eu' ? 'US EPA AQI' : 'European AQI'}
            </dt>
            <dd className="mt-0.5 font-mono text-base font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {scale === 'eu' ? reading.usAqi : reading.euAqi}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {getAqiCategory(
                  scale === 'eu' ? reading.usAqi : reading.euAqi,
                  scale === 'eu' ? 'us' : 'eu',
                ).shortLabel}
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
