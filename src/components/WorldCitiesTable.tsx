import { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Bookmark, Search } from 'lucide-react';
import type {
  AqiScale,
  CityLocation,
  CitySummary,
  RegionFilter,
  SortDirection,
  SortField,
  TempUnit,
} from '../types/weather';
import {
  describeWeatherCode,
  filterAndSortCitySummaries,
  formatTemperature,
  getAqiCategory,
} from '../utils/airQuality';
import { WeatherIcon } from './WeatherIcon';

const REGIONS: RegionFilter[] = ['All', 'Asia', 'Europe', 'Americas', 'Africa', 'Oceania'];

interface WorldCitiesTableProps {
  summaries: CitySummary[];
  pinnedIds: Set<string>;
  selectedCityId: string;
  scale: AqiScale;
  unit: TempUnit;
  isLoading: boolean;
  onSelectCity: (city: CityLocation) => void;
  onTogglePin: (city: CityLocation) => void;
}

export function WorldCitiesTable({
  summaries,
  pinnedIds,
  selectedCityId,
  scale,
  unit,
  isLoading,
  onSelectCity,
  onTogglePin,
}: WorldCitiesTableProps) {
  const [region, setRegion] = useState<RegionFilter>('All');
  const [query, setQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('aqi');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const rows = filterAndSortCitySummaries(summaries, {
    region,
    query,
    sortField,
    sortDirection,
    scale,
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'temperature' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
    );
  };

  return (
    <section
      id="world-cities"
      aria-labelledby="world-cities-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden scroll-mt-20 transition-colors"
    >
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="world-cities-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              World Cities
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compare live air quality and weather across major regions and your saved cities
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {rows.length} {rows.length === 1 ? 'city' : 'cities'}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter cities by region"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full"
          >
            {REGIONS.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={region === item}
                onClick={() => setRegion(item)}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  region === item
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <label htmlFor="world-filter-input" className="sr-only">
              Filter world cities table
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="world-filter-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter cities..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-600 dark:focus:border-sky-500 focus:ring-2 focus:ring-sky-600/15"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th scope="col" className="py-3 pl-4 sm:pl-6 pr-2 sm:pr-3">
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                >
                  City {renderSortIcon('name')}
                </button>
              </th>
              <th scope="col" className="py-3 px-3 hidden sm:table-cell">
                Region
              </th>
              <th scope="col" className="py-3 px-2 sm:px-3">
                <span className="hidden sm:inline">Condition</span>
                <span className="sr-only sm:hidden">Condition</span>
              </th>
              <th scope="col" className="py-3 px-2 sm:px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('temperature')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white whitespace-nowrap ml-auto"
                >
                  Temp {renderSortIcon('temperature')}
                </button>
              </th>
              <th scope="col" className="py-3 px-2 sm:px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('aqi')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white whitespace-nowrap ml-auto"
                >
                  {scale === 'eu' ? 'EU AQI' : 'US AQI'} {renderSortIcon('aqi')}
                </button>
              </th>
              <th scope="col" className="py-3 px-3 hidden md:table-cell text-right">
                PM2.5
              </th>
              <th scope="col" className="relative py-3 pl-2 sm:pl-3 pr-4 sm:pr-6 text-right">
                <span className="sr-only">Save city</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {isLoading && summaries.length === 0 ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
                  </td>
                  <td className="py-3.5 px-3 hidden sm:table-cell">
                    <div className="h-4 w-16 bg-slate-100 dark:bg-slate-800 rounded" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-12 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-20 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-3 hidden md:table-cell">
                    <div className="h-4 w-14 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3.5 pl-3 pr-6" />
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  No cities match your current filter.
                  <button
                    type="button"
                    onClick={() => {
                      setRegion('All');
                      setQuery('');
                    }}
                    className="ml-2 text-sky-700 dark:text-sky-400 font-medium hover:underline"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              rows.map((item) => {
                const aqiVal = scale === 'eu' ? item.euAqi : item.usAqi;
                const cat = getAqiCategory(aqiVal, scale);
                const desc = describeWeatherCode(item.weatherCode);
                const isSelected = item.city.id === selectedCityId;
                const isPinned = pinnedIds.has(item.city.id);

                return (
                  <tr
                    key={item.city.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-sky-950/35'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-3 pl-4 sm:pl-6 pr-2 sm:pr-3">
                      <button
                        type="button"
                        onClick={() => onSelectCity(item.city)}
                        className="text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
                          {item.city.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.city.country}</div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell whitespace-nowrap">
                      {item.city.region}
                    </td>
                    <td className="py-3 px-2 sm:px-3">
                      <span className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <WeatherIcon code={item.weatherCode} className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <span className="hidden lg:inline">{desc.label}</span>
                      </span>
                    </td>
                    <td className="py-3 px-2 sm:px-3 text-right font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {formatTemperature(item.temperatureC, unit)}
                    </td>
                    <td className="py-3 px-2 sm:px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-baseline justify-end gap-2.5">
                        <span className={`font-mono text-sm font-semibold tabular-nums ${cat.textColor}`}>
                          {aqiVal}
                        </span>
                        <span className={`text-xs font-medium ${cat.textColor} hidden sm:inline w-[6.25rem] text-left whitespace-nowrap`}>
                          {cat.shortLabel}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums hidden md:table-cell whitespace-nowrap">
                      {item.pm25 !== null ? `${item.pm25.toFixed(1)} μg/m³` : '—'}
                    </td>
                    <td className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-6 text-right">
                      <button
                        type="button"
                        onClick={() => onTogglePin(item.city)}
                        aria-label={isPinned ? `Remove ${item.city.name} from saved cities` : `Save ${item.city.name}`}
                        aria-pressed={isPinned}
                        className={`p-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          isPinned
                            ? 'text-sky-700 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-950/60'
                            : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark
                          className="w-4 h-4"
                          fill={isPinned ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
