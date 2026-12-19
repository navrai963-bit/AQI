import { useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import {
  RANKED_CITIES,
  RANKED_COUNTRIES,
  RANKED_STATES,
  type RankingLocation,
  type RankingScope,
} from '../data/rankings';
import type { AqiScale, CityLocation } from '../types/weather';
import { coordKey, type CoordAirSnapshot } from '../services/weatherApi';
import { computeTopRankings, getAqiCategory } from '../utils/airQuality';

type RankingMode = 'most' | 'least';

interface AirQualityRankingsProps {
  snapshots: Map<string, CoordAirSnapshot>;
  scale: AqiScale;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectCity: (city: CityLocation) => void;
}

const SCOPE_LABELS: Record<RankingScope, string> = {
  cities: 'Cities',
  countries: 'Countries',
  states: 'States',
};

const SCOPE_DATA: Record<RankingScope, RankingLocation[]> = {
  cities: RANKED_CITIES,
  countries: RANKED_COUNTRIES,
  states: RANKED_STATES,
};

export function AirQualityRankings({
  snapshots,
  scale,
  isLoading,
  error,
  onRetry,
  onSelectCity,
}: AirQualityRankingsProps) {
  const [scope, setScope] = useState<RankingScope>('countries');
  const [mode, setMode] = useState<RankingMode>('most');

  const sourceList = SCOPE_DATA[scope];

  const rankedItems = useMemo(() => {
    if (snapshots.size === 0) return [];
    const hydrated = sourceList
      .map((loc) => {
        const snap = snapshots.get(coordKey(loc.latitude, loc.longitude));
        if (!snap) return null;
        return {
          ...loc,
          usAqi: snap.usAqi,
          euAqi: snap.euAqi,
          pm25: snap.pm25,
          pm10: snap.pm10,
        };
      })
      .filter((item): item is RankingLocation & CoordAirSnapshot => item !== null);

    return computeTopRankings(hydrated, { mode, scale, limit: 10 });
  }, [sourceList, snapshots, mode, scale]);

  const barCeiling = useMemo(() => {
    if (!rankedItems.length) return scale === 'eu' ? 100 : 300;
    const vals = rankedItems.map((item) => (scale === 'eu' ? item.euAqi : item.usAqi));
    const maxVal = Math.max(...vals);
    return scale === 'eu'
      ? Math.max(40, Math.min(120, maxVal))
      : Math.max(100, Math.min(300, maxVal));
  }, [rankedItems, scale]);

  const titleDirection = mode === 'most' ? 'Most Polluted' : 'Least Polluted';
  const titleScope = SCOPE_LABELS[scope];

  return (
    <section
      id="rankings"
      aria-labelledby="rankings-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden scroll-mt-20 transition-colors"
    >
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="rankings-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Top 10 {titleDirection} {titleScope}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live rankings across {RANKED_COUNTRIES.length} sampled countries,{' '}
              {RANKED_CITIES.length} cities, and {RANKED_STATES.length} states/regions · Click any row to inspect
            </p>
          </div>

          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            aria-label="Refresh global air quality rankings"
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Ranking category"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start"
          >
            {(['countries', 'cities', 'states'] as RankingScope[]).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={scope === item}
                onClick={() => setScope(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  scope === item
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {SCOPE_LABELS[item]}
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="Ranking order"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'most'}
              onClick={() => setMode('most')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                mode === 'most'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Most Polluted
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'least'}
              onClick={() => setMode('least')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                mode === 'least'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Least Polluted
            </button>
          </div>
        </div>
      </div>

      {error && rankedItems.length === 0 ? (
        <div
          role="alert"
          className="px-6 py-8 flex flex-wrap items-center justify-between gap-3 text-sm text-red-900 dark:text-red-200 bg-red-50/60 dark:bg-red-950/40"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={onRetry}
            className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950 transition-colors"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-3 pl-4 sm:pl-6 pr-2 w-12">
                  Rank
                </th>
                <th scope="col" className="py-3 px-2 sm:px-3">
                  {scope === 'countries' ? 'Country' : scope === 'states' ? 'State / Region' : 'City'}
                </th>
                <th scope="col" className="py-3 px-3 hidden sm:table-cell">
                  Region
                </th>
                <th scope="col" className="py-3 px-3 hidden md:table-cell w-44">
                  Relative level
                </th>
                <th scope="col" className="py-3 px-2 sm:px-3 text-right">
                  {scale === 'eu' ? 'EU AQI' : 'US AQI'}
                </th>
                <th scope="col" className="py-3 px-2 sm:px-3 hidden sm:table-cell w-32">
                  Status
                </th>
                <th scope="col" className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-6 text-right">
                  PM2.5
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {isLoading && rankedItems.length === 0
                ? Array.from({ length: 10 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-3.5 pl-4 sm:pl-6 pr-2">
                        <div className="h-4 w-5 bg-slate-100 dark:bg-slate-800 rounded" />
                      </td>
                      <td className="py-3.5 px-2 sm:px-3">
                        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                      </td>
                      <td className="py-3.5 px-3 hidden sm:table-cell">
                        <div className="h-4 w-16 bg-slate-100 dark:bg-slate-800 rounded" />
                      </td>
                      <td className="py-3.5 px-3 hidden md:table-cell">
                        <div className="h-2 w-32 bg-slate-100 dark:bg-slate-800 rounded-full" />
                      </td>
                      <td className="py-3.5 px-2 sm:px-3">
                        <div className="h-4 w-12 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                      </td>
                      <td className="py-3.5 px-2 sm:px-3 hidden sm:table-cell">
                        <div className="h-4 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
                      </td>
                      <td className="py-3.5 pl-2 sm:pl-3 pr-4 sm:pr-6">
                        <div className="h-4 w-16 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                      </td>
                    </tr>
                  ))
                : rankedItems.map((item, idx) => {
                    const aqiVal = scale === 'eu' ? item.euAqi : item.usAqi;
                    const cat = getAqiCategory(aqiVal, scale);
                    const barWidthPct = Math.min(100, Math.round((aqiVal / barCeiling) * 100));

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 pl-4 sm:pl-6 pr-2 font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-2 sm:px-3">
                          <button
                            type="button"
                            onClick={() =>
                              onSelectCity({
                                id: item.id,
                                name: item.name,
                                country: item.country,
                                admin1: item.admin1,
                                region: item.region,
                                latitude: item.latitude,
                                longitude: item.longitude,
                              })
                            }
                            className="text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
                          >
                            <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
                              {item.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</div>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell whitespace-nowrap">
                          {item.region}
                        </td>
                        <td className="py-3 px-3 hidden md:table-cell">
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${barWidthPct}%`,
                                minWidth: aqiVal > 0 ? '4px' : undefined,
                                backgroundColor: cat.accentHex,
                              }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-2 sm:px-3 text-right whitespace-nowrap">
                          <span className={`font-mono text-sm font-semibold tabular-nums ${cat.textColor}`}>
                            {aqiVal}
                          </span>
                        </td>
                        <td className="py-3 px-2 sm:px-3 hidden sm:table-cell whitespace-nowrap">
                          <span className={`text-xs font-medium ${cat.textColor}`}>
                            {cat.shortLabel}
                          </span>
                        </td>
                        <td className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-6 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {item.pm25 !== null ? `${item.pm25.toFixed(1)} μg/m³` : '—'}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
