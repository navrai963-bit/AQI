import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, LocateFixed, Loader2, Monitor, Moon, Sun } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { DEFAULT_CITY, DEFAULT_WORLD_CITIES } from './data/cities';
import type {
  AqiScale,
  CityLocation,
  CityReading,
  CitySummary,
  TempUnit,
} from './types/weather';
import {
  RANKED_CITIES,
  RANKED_COUNTRIES,
  RANKED_STATES,
} from './data/rankings';
import {
  detectCityByIp,
  fetchBatchAirQuality,
  fetchCityReading,
  fetchWorldSummaries,
  reverseGeocodeCity,
  type CoordAirSnapshot,
} from './services/weatherApi';
import { CitySearch } from './components/CitySearch';
import { AqiOverviewCard } from './components/AqiOverviewCard';
import { PollutantStrip } from './components/PollutantStrip';
import { ForecastChart } from './components/ForecastChart';
import { WorldAqiMap } from './components/WorldAqiMap';
import { AirQualityRankings } from './components/AirQualityRankings';
import { AirQualityAwareness } from './components/AirQualityAwareness';
import { WorldCitiesTable } from './components/WorldCitiesTable';
import { AqiGuideSection } from './components/AqiGuideSection';
import { OverviewSkeleton } from './components/LoadingSkeleton';

type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEYS = {
  unit: 'clearsky_temp_unit',
  scale: 'clearsky_aqi_scale',
  theme: 'clearsky_theme',
  pinned: 'clearsky_pinned_cities',
  lastCity: 'clearsky_last_city',
} as const;

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [unit, setUnit] = useState<TempUnit>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEYS.unit);
    return stored === 'F' ? 'F' : 'C';
  });

  const [scale, setScale] = useState<AqiScale>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEYS.scale);
    return stored === 'eu' ? 'eu' : 'us';
  });

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEYS.theme);
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
  });

  const [prefersDark, setPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const isDark = themeMode === 'dark' || (themeMode === 'system' && prefersDark);

  const [pinnedCities, setPinnedCities] = useState<CityLocation[]>(() =>
    readStoredJson<CityLocation[]>(STORAGE_KEYS.pinned, []),
  );

  const [selectedCity, setSelectedCity] = useState<CityLocation>(() =>
    readStoredJson<CityLocation>(STORAGE_KEYS.lastCity, DEFAULT_CITY),
  );

  const [reading, setReading] = useState<CityReading | null>(null);
  const [isLoadingCity, setIsLoadingCity] = useState(true);
  const [isRefreshingCity, setIsRefreshingCity] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);

  const [worldSummaries, setWorldSummaries] = useState<CitySummary[]>([]);
  const [isLoadingWorld, setIsLoadingWorld] = useState(true);
  const [worldError, setWorldError] = useState<string | null>(null);

  const [rankingSnapshots, setRankingSnapshots] = useState<Map<string, CoordAirSnapshot>>(
    () => new Map(),
  );
  const [isLoadingRankings, setIsLoadingRankings] = useState(true);
  const [rankingsError, setRankingsError] = useState<string | null>(null);
  const [rankingTick, setRankingTick] = useState(0);

  const [isLocating, setIsLocating] = useState(false);
  const [isInspectingPoint, setIsInspectingPoint] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [canUseApproxFallback, setCanUseApproxFallback] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const hasReadingRef = useRef(false);

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.unit, unit);
    } catch {
      // ignore storage quota errors
    }
  }, [unit]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.scale, scale);
    } catch {
      // ignore storage quota errors
    }
  }, [scale]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, themeMode);
    } catch {
      // ignore storage quota errors
    }
  }, [themeMode]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersDark(event.matches);
    };
    setPrefersDark(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pinned, JSON.stringify(pinnedCities));
    } catch {
      // ignore storage quota errors
    }
  }, [pinnedCities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.lastCity, JSON.stringify(selectedCity));
    } catch {
      // ignore storage quota errors
    }
  }, [selectedCity]);

  // Combined list of default world cities plus any user-saved custom cities
  const trackedCities = useMemo(() => {
    const byId = new Map<string, CityLocation>();
    DEFAULT_WORLD_CITIES.forEach((city) => byId.set(city.id, city));
    pinnedCities.forEach((city) => {
      if (!byId.has(city.id)) byId.set(city.id, city);
    });
    return Array.from(byId.values());
  }, [pinnedCities]);

  const pinnedIds = useMemo(
    () => new Set(pinnedCities.map((c) => c.id)),
    [pinnedCities],
  );

  // Fetch active city live weather & AQI
  useEffect(() => {
    const controller = new AbortController();
    const isInitialForCity = !hasReadingRef.current || reading?.city.id !== selectedCity.id;

    if (isInitialForCity) {
      setIsLoadingCity(true);
    } else {
      setIsRefreshingCity(true);
    }
    setCityError(null);

    fetchCityReading(selectedCity, controller.signal)
      .then((data) => {
        hasReadingRef.current = true;
        setReading(data);
        setCityError(null);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setCityError(
            `Could not load live weather and air quality for ${selectedCity.name}. Please check your connection and try again.`,
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingCity(false);
          setIsRefreshingCity(false);
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity, refreshTick]);

  // Batch-fetch global cities overview
  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingWorld(true);
    setWorldError(null);

    fetchWorldSummaries(trackedCities, controller.signal)
      .then((items) => {
        setWorldSummaries(items);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setWorldError('Could not load the global cities overview right now.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingWorld(false);
        }
      });

    return () => controller.abort();
  }, [trackedCities, refreshTick]);

  // Batch-fetch live global air quality readings for Top 10 countries/cities/states rankings
  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingRankings(true);
    setRankingsError(null);

    const allLocations = [...RANKED_COUNTRIES, ...RANKED_CITIES, ...RANKED_STATES];
    fetchBatchAirQuality(allLocations, controller.signal)
      .then((map) => {
        setRankingSnapshots(map);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setRankingsError('Could not load live global rankings right now.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRankings(false);
        }
      });

    return () => controller.abort();
  }, [rankingTick, refreshTick]);

  const handleSelectCity = useCallback((city: CityLocation, scrollToTop = false) => {
    setLocationNotice(null);
    setSelectedCity(city);
    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleTogglePin = useCallback((city: CityLocation) => {
    setPinnedCities((prev) => {
      const exists = prev.some((c) => c.id === city.id);
      if (exists) {
        return prev.filter((c) => c.id !== city.id);
      }
      return [...prev, city];
    });
  }, []);

  const handleInspectCoordinates = useCallback(async (latitude: number, longitude: number) => {
    setIsInspectingPoint(true);
    setLocationNotice(null);
    setCanUseApproxFallback(false);
    try {
      const city = await reverseGeocodeCity(latitude, longitude);
      setSelectedCity(city);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setLocationNotice(
        'Could not inspect air quality at that map point. Try clicking a nearby city or state marker.',
      );
    } finally {
      setIsInspectingPoint(false);
    }
  }, []);

  const handleUseApproximateLocation = async () => {
    setIsLocating(true);
    setLocationNotice(null);
    setCanUseApproxFallback(false);
    try {
      const city = await detectCityByIp();
      setSelectedCity(city);
      setLocationNotice(
        `Showing approximate location (${city.name}, ${city.country}) based on your network. Search any city for exact results.`,
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setLocationNotice(
        'Could not detect your location automatically. Please search for your city above.',
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleUseMyLocation = () => {
    setLocationNotice(null);
    setCanUseApproxFallback(false);
    if (!('geolocation' in navigator)) {
      void handleUseApproximateLocation();
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const city = await reverseGeocodeCity(latitude, longitude);
          setSelectedCity(city);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          setLocationNotice('Could not determine your city from coordinates.');
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        const msg = (error.message || '').toLowerCase();
        const blockedByPolicy =
          msg.includes('permissions policy') || msg.includes('disabled in this document');

        if (error.code === error.PERMISSION_DENIED && !blockedByPolicy) {
          setIsLocating(false);
          setCanUseApproxFallback(true);
          setLocationNotice(
            'Location permission is blocked in your browser. Click the lock/site icon next to the address bar to allow Location, or use an approximate network lookup.',
          );
        } else {
          void handleUseApproximateLocation();
        }
      },
      { timeout: 8000, maximumAge: 300000 },
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f9fb] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
          >
            Air Scope
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#world-map"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              World Map
            </a>
            <a
              href="#rankings"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Rankings
            </a>
            <a
              href="#take-action"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Take Action
            </a>
            <a
              href="#aqi-guide"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              AQI Guide
            </a>
          </nav>

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={isLocating}
            className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-sky-500 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60 text-white dark:text-slate-950 text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            {isLocating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            My Location
          </button>
        </div>
      </header>

      <main id="overview" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-6 scroll-mt-16">
        {/* Search & Scale/Unit Toolbar */}
        <section aria-label="Search and display settings" className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex-1">
              <CitySearch
                onSelectCity={(city) => handleSelectCity(city, false)}
                defaultCities={DEFAULT_WORLD_CITIES}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                role="group"
                aria-label="AQI scale"
                className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg h-11"
              >
                <button
                  type="button"
                  aria-pressed={scale === 'us'}
                  onClick={() => setScale('us')}
                  className={`px-3 h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    scale === 'us'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  US AQI
                </button>
                <button
                  type="button"
                  aria-pressed={scale === 'eu'}
                  onClick={() => setScale('eu')}
                  className={`px-3 h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    scale === 'eu'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  EU AQI
                </button>
              </div>

              <div
                role="group"
                aria-label="Temperature unit"
                className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg h-11"
              >
                <button
                  type="button"
                  aria-pressed={unit === 'C'}
                  onClick={() => setUnit('C')}
                  className={`px-3 h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    unit === 'C'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  °C
                </button>
                <button
                  type="button"
                  aria-pressed={unit === 'F'}
                  onClick={() => setUnit('F')}
                  className={`px-3 h-9 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    unit === 'F'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  °F
                </button>
              </div>

              <div
                role="group"
                aria-label="Color theme"
                className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg h-11"
              >
                {(
                  [
                    { id: 'light', label: 'Light', Icon: Sun },
                    { id: 'dark', label: 'Dark', Icon: Moon },
                    { id: 'system', label: 'System', Icon: Monitor },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={`${label} theme`}
                    title={`${label} theme`}
                    aria-pressed={themeMode === id}
                    onClick={() => setThemeMode(id)}
                    className={`w-9 h-9 inline-flex items-center justify-center rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      themeMode === id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {pinnedCities.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-600 dark:text-slate-300">Saved cities:</span>
              {pinnedCities.map((city) => {
                const isActive = city.id === selectedCity.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => handleSelectCity(city, false)}
                    className={`transition-colors whitespace-nowrap hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded ${
                      isActive ? 'text-sky-700 dark:text-sky-400 font-semibold underline underline-offset-4' : ''
                    }`}
                  >
                    {city.name}
                  </button>
                );
              })}
            </div>
          )}

          {locationNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 text-xs text-amber-900 dark:text-amber-200"
            >
              <span>{locationNotice}</span>
              <div className="flex items-center gap-3 shrink-0">
                {canUseApproxFallback && (
                  <button
                    type="button"
                    onClick={() => void handleUseApproximateLocation()}
                    className="font-semibold text-amber-950 dark:text-amber-100 underline underline-offset-2 whitespace-nowrap"
                  >
                    Use approximate location
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLocationNotice(null);
                    setCanUseApproxFallback(false);
                  }}
                  className="font-medium underline underline-offset-2 whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </section>

        {/* City error state */}
        {cityError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 rounded-xl border border-red-200 dark:border-red-900/80 bg-red-50 dark:bg-red-950/50 text-sm text-red-900 dark:text-red-200"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
              <span>{cityError}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950 transition-colors whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Active City Overview */}
        {isLoadingCity && !reading ? (
          <OverviewSkeleton />
        ) : reading ? (
          <>
            <AqiOverviewCard
              reading={reading}
              scale={scale}
              unit={unit}
              isPinned={pinnedIds.has(reading.city.id)}
              isRefreshing={isRefreshingCity}
              onTogglePin={() => handleTogglePin(reading.city)}
              onRefresh={() => setRefreshTick((t) => t + 1)}
            />

            <PollutantStrip pollutants={reading.pollutants} />

            <ForecastChart
              hourly={reading.hourly}
              daily={reading.daily}
              scale={scale}
              unit={unit}
              isDark={isDark}
            />
          </>
        ) : null}

        {worldError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>{worldError}</span>
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        <WorldAqiMap
          snapshots={rankingSnapshots}
          selectedReading={reading}
          scale={scale}
          isDark={isDark}
          isLoading={isLoadingRankings}
          isInspectingPoint={isInspectingPoint}
          onSelectCity={(city) => handleSelectCity(city, true)}
          onInspectCoordinates={(lat, lon) => void handleInspectCoordinates(lat, lon)}
        />

        <AirQualityRankings
          snapshots={rankingSnapshots}
          scale={scale}
          isLoading={isLoadingRankings}
          error={rankingsError}
          onRetry={() => setRankingTick((t) => t + 1)}
          onSelectCity={(city) => handleSelectCity(city, true)}
        />

        <WorldCitiesTable
          summaries={worldSummaries}
          pinnedIds={pinnedIds}
          selectedCityId={selectedCity.id}
          scale={scale}
          unit={unit}
          isLoading={isLoadingWorld}
          onSelectCity={(city) => handleSelectCity(city, true)}
          onTogglePin={handleTogglePin}
        />

        <AirQualityAwareness reading={reading} scale={scale} />

        <AqiGuideSection scale={scale} />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-12 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-200">Air Scope</span>
            <span aria-hidden="true">·</span>
            <span>Open to everyone, no sign-in required</span>
            <span aria-hidden="true">·</span>
            <span>Saved cities stay in your browser</span>
          </div>
          <div>
            Weather and air quality data provided by{' '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
              className="text-slate-700 dark:text-slate-200 underline underline-offset-2 hover:text-slate-900 dark:hover:text-white"
            >
              Open-Meteo
            </a>
          </div>
        </div>
      </footer>
      <Analytics />
    </div>
  );
}
