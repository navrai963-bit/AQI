import { useState } from 'react';
import type { AqiScale, DailyPoint, HourlyPoint, TempUnit } from '../types/weather';
import {
  convertTemperature,
  describeWeatherCode,
  formatTemperature,
  getAqiCategory,
} from '../utils/airQuality';
import { WeatherIcon } from './WeatherIcon';

type ChartMetric = 'aqi' | 'pm25' | 'temp';

interface ForecastChartProps {
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  scale: AqiScale;
  unit: TempUnit;
  isDark: boolean;
}

export function ForecastChart({ hourly, daily, scale, unit, isDark }: ForecastChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('aqi');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 880;
  const height = 220;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const series = hourly.map((pt) => {
    if (metric === 'aqi') {
      return scale === 'eu' ? pt.euAqi : pt.usAqi;
    }
    if (metric === 'pm25') {
      return pt.pm25;
    }
    return convertTemperature(pt.temperatureC, unit);
  });

  const validValues = series.filter((v): v is number => v !== null && Number.isFinite(v));
  const rawMin = validValues.length ? Math.min(...validValues) : 0;
  const rawMax = validValues.length ? Math.max(...validValues) : 100;

  let yMin = metric === 'temp' ? Math.floor(rawMin - 2) : 0;
  let yMax =
    metric === 'temp'
      ? Math.ceil(rawMax + 2)
      : Math.max(metric === 'pm25' ? 20 : 50, Math.ceil(rawMax * 1.2));
  if (yMax <= yMin) yMax = yMin + 10;

  const xFor = (idx: number) =>
    hourly.length > 1 ? padLeft + (idx / (hourly.length - 1)) * innerW : padLeft + innerW / 2;

  const yFor = (val: number) => padTop + (1 - (val - yMin) / (yMax - yMin)) * innerH;

  const points: Array<{ idx: number; x: number; y: number; value: number }> = [];
  series.forEach((val, idx) => {
    if (val !== null && Number.isFinite(val)) {
      points.push({ idx, x: xFor(idx), y: yFor(val), value: val });
    }
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const strokeColor = isDark
    ? metric === 'temp'
      ? '#38bdf8'
      : metric === 'pm25'
        ? '#2dd4bf'
        : '#60a5fa'
    : metric === 'temp'
      ? '#0284c7'
      : metric === 'pm25'
        ? '#0f766e'
        : '#2563eb';

  const fillTint = isDark
    ? metric === 'temp'
      ? 'rgba(56, 189, 248, 0.14)'
      : metric === 'pm25'
        ? 'rgba(45, 212, 191, 0.14)'
        : 'rgba(96, 165, 250, 0.14)'
    : metric === 'temp'
      ? 'rgba(2, 132, 199, 0.10)'
      : metric === 'pm25'
        ? 'rgba(15, 118, 110, 0.10)'
        : 'rgba(37, 99, 235, 0.10)';

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const yTicks = [yMin, yMin + (yMax - yMin) / 2, yMax].map((v) => Math.round(v));
  const activePoint =
    hoveredIdx !== null ? points.find((p) => p.idx === hoveredIdx) ?? null : null;

  const formatMetricValue = (val: number) => {
    if (metric === 'temp') return `${Math.round(val)}°${unit}`;
    if (metric === 'pm25') return `${val.toFixed(1)} μg/m³`;
    return `${Math.round(val)} ${scale === 'eu' ? 'EU' : 'US'} AQI`;
  };

  return (
    <section
      aria-labelledby="forecast-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
    >
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="forecast-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            24-Hour Outlook
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activePoint ? (
              <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                {hourly[activePoint.idx].hourLabel} · {formatMetricValue(activePoint.value)}
                {metric === 'aqi' && ` (${getAqiCategory(activePoint.value, scale).shortLabel})`}
              </span>
            ) : (
              'Hover or focus any hour along the chart to inspect values'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chart metric"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
        >
          {[
            { id: 'aqi' as const, label: scale === 'eu' ? 'EU AQI' : 'US AQI' },
            { id: 'pm25' as const, label: 'PM2.5' },
            { id: 'temp' as const, label: 'Temperature' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={metric === tab.id}
              onClick={() => setMetric(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                metric === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 sm:px-6 pt-5 pb-3">
        {points.length < 2 ? (
          <div className="h-[220px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Hourly data is unavailable for this location right now.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label={`24-hour ${metric} forecast chart`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke={gridStroke}
                    strokeWidth="1"
                    strokeDasharray={tick === yMin ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 font-mono text-[11px]"
                  >
                    {metric === 'temp' ? `${tick}°` : tick}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill={fillTint} />}
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {hourly.map((pt, idx) => {
              if (idx % 3 !== 0 && idx !== hourly.length - 1) return null;
              return (
                <text
                  key={pt.time}
                  x={xFor(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[11px]"
                >
                  {pt.hourLabel}
                </text>
              );
            })}

            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={padTop}
                  y2={padTop + innerH}
                  stroke={isDark ? '#475569' : '#94a3b8'}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="5"
                  fill={isDark ? '#0f172a' : '#ffffff'}
                  stroke={strokeColor}
                  strokeWidth="2.5"
                />
              </g>
            )}

            {points.map((p) => {
              const slotW = innerW / Math.max(1, hourly.length - 1);
              return (
                <rect
                  key={p.idx}
                  x={p.x - slotW / 2}
                  y={padTop}
                  width={slotW}
                  height={innerH}
                  fill="transparent"
                  className="cursor-crosshair focus:outline-none"
                  onMouseEnter={() => setHoveredIdx(p.idx)}
                  onFocus={() => setHoveredIdx(p.idx)}
                  tabIndex={0}
                  aria-label={`${hourly[p.idx].hourLabel}: ${formatMetricValue(p.value)}`}
                />
              );
            })}
          </svg>
        )}
      </div>

      {daily.length > 0 && (
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60">
          <div className="px-6 pt-4 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            7-day weather outlook
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-px bg-slate-100 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-800">
            {daily.map((day) => {
              const desc = describeWeatherCode(day.weatherCode);
              return (
                <div
                  key={day.date}
                  className="flex flex-col gap-1.5 py-3.5 px-4 bg-white dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {day.dayLabel}
                    </span>
                    <WeatherIcon
                      code={day.weatherCode}
                      className="w-4 h-4 text-sky-700 dark:text-sky-400"
                    />
                  </div>
                  <div className="font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100">
                    <span className="font-semibold">{formatTemperature(day.tempMaxC, unit)}</span>{' '}
                    <span className="text-slate-400 dark:text-slate-500 text-xs">
                      {formatTemperature(day.tempMinC, unit)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {day.precipitationProb >= 15
                      ? `${day.precipitationProb}% rain`
                      : desc.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
