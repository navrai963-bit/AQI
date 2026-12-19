import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { CityLocation } from '../types/weather';
import { searchCities } from '../services/weatherApi';

interface CitySearchProps {
  onSelectCity: (city: CityLocation) => void;
  defaultCities: CityLocation[];
}

export function CitySearch({ onSelectCity, defaultCities }: CitySearchProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityLocation[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setErrorMsg(null);
      setIsLoading(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const items = await searchCities(trimmed, controller.signal);
        setResults(items);
        setActiveIndex(items.length > 0 ? 0 : -1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          // Local match fallback so major cities still work even if geocoding times out
          const fallback = defaultCities.filter((c) =>
            `${c.name} ${c.country}`.toLowerCase().includes(trimmed.toLowerCase()),
          );
          setResults(fallback);
          setActiveIndex(fallback.length > 0 ? 0 : -1);
          setErrorMsg(fallback.length ? null : 'Could not reach city search. Please try again.');
        }
      } finally {
        setIsLoading(false);
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, defaultCities]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayedItems =
    query.trim().length < 2 ? defaultCities.slice(0, 6) : results;

  const handleChoose = (city: CityLocation) => {
    onSelectCity(city);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) =>
        displayedItems.length ? (prev + 1) % displayedItems.length : -1,
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        displayedItems.length ? (prev - 1 + displayedItems.length) % displayedItems.length : -1,
      );
    } else if (event.key === 'Enter' && displayedItems.length > 0) {
      event.preventDefault();
      const target = activeIndex >= 0 ? displayedItems[activeIndex] : displayedItems[0];
      if (target) handleChoose(target);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <label htmlFor={inputId} className="sr-only">
        Search any city worldwide
      </label>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search any city worldwide..."
          className="w-full h-11 pl-10 pr-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-600 dark:focus:border-sky-500 focus:ring-2 focus:ring-sky-600/15 transition-colors"
        />
        {isLoading ? (
          <Loader2
            className="w-4 h-4 text-slate-400 absolute right-3.5 animate-spin"
            aria-label="Searching cities"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setActiveIndex(-1);
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="City suggestions"
          className="absolute z-30 left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden max-h-80 overflow-y-auto"
        >
          <li className="px-3.5 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
            {query.trim().length < 2 ? 'Popular cities' : 'Search results'}
          </li>

          {errorMsg && (
            <li className="px-3.5 py-3 text-sm text-red-700 dark:text-red-400">{errorMsg}</li>
          )}

          {!isLoading && !errorMsg && displayedItems.length === 0 && (
            <li className="px-3.5 py-4 text-sm text-slate-500 dark:text-slate-400">
              No cities found matching &ldquo;{query.trim()}&rdquo;.
            </li>
          )}

          {displayedItems.map((city, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li
                key={city.id}
                role="option"
                aria-selected={isActive}
              >
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleChoose(city)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-4 transition-colors ${
                    isActive
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-slate-900 dark:text-white'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="truncate text-sm font-medium">{city.name}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {[city.admin1, city.country].filter(Boolean).join(', ')}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
