import type { PollutantReadings } from '../types/weather';
import { evaluatePollutant } from '../utils/airQuality';

interface PollutantStripProps {
  pollutants: PollutantReadings;
}

interface PollutantSpec {
  key: keyof PollutantReadings;
  symbol: string;
  name: string;
  unit: string;
  whoLimit: number;
  highLimit: number;
  decimals: number;
}

const POLLUTANT_SPECS: PollutantSpec[] = [
  { key: 'pm25', symbol: 'PM2.5', name: 'Fine particles', unit: 'μg/m³', whoLimit: 15, highLimit: 75, decimals: 1 },
  { key: 'pm10', symbol: 'PM10', name: 'Coarse dust', unit: 'μg/m³', whoLimit: 45, highLimit: 150, decimals: 1 },
  { key: 'ozone', symbol: 'O₃', name: 'Ozone', unit: 'μg/m³', whoLimit: 100, highLimit: 240, decimals: 0 },
  { key: 'nitrogenDioxide', symbol: 'NO₂', name: 'Nitrogen dioxide', unit: 'μg/m³', whoLimit: 25, highLimit: 120, decimals: 1 },
  { key: 'sulphurDioxide', symbol: 'SO₂', name: 'Sulphur dioxide', unit: 'μg/m³', whoLimit: 40, highLimit: 125, decimals: 1 },
  { key: 'carbonMonoxide', symbol: 'CO', name: 'Carbon monoxide', unit: 'μg/m³', whoLimit: 4000, highLimit: 10000, decimals: 0 },
];

export function PollutantStrip({ pollutants }: PollutantStripProps) {
  return (
    <section
      aria-labelledby="pollutants-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
    >
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pollutants-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Pollutant Breakdown
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Measured in micrograms per cubic metre (μg/m³) relative to WHO 24-hour guidelines
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-100 dark:bg-slate-800">
        {POLLUTANT_SPECS.map((spec) => {
          const val = pollutants[spec.key];
          const level = evaluatePollutant(val, spec.whoLimit, spec.highLimit);
          return (
            <div key={spec.key} className="p-5 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {spec.symbol}
                  </span>
                  <span className={`text-xs font-medium ${level.textColor}`}>
                    {level.label}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{spec.name}</div>
              </div>

              <div>
                <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums leading-none">
                  {val !== null && Number.isFinite(val) ? val.toFixed(spec.decimals) : '—'}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  {spec.unit} · Ref ≤ {spec.whoLimit}
                </div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${level.barColor}`}
                    style={{
                      width: `${level.ratioPct}%`,
                      minWidth: val !== null && val > 0 ? '4px' : undefined,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
