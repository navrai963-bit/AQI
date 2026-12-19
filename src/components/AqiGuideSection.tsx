import type { AqiScale } from '../types/weather';
import { EU_AQI_BANDS, US_AQI_BANDS } from '../utils/airQuality';

interface AqiGuideSectionProps {
  scale: AqiScale;
}

export function AqiGuideSection({ scale }: AqiGuideSectionProps) {
  const bands = scale === 'eu' ? EU_AQI_BANDS : US_AQI_BANDS;
  const heading = scale === 'eu' ? 'European AQI Scale' : 'US EPA AQI Scale';

  return (
    <section
      id="aqi-guide"
      aria-labelledby="aqi-guide-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden scroll-mt-20 transition-colors"
    >
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="aqi-guide-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Understanding the {heading}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Higher values indicate greater levels of air pollution
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100 dark:bg-slate-800">
        {bands.map((band) => (
          <div
            key={band.label}
            className="p-5 bg-white dark:bg-slate-900 flex flex-col gap-2"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className={`text-sm font-semibold ${band.textColor}`}>
                {band.label}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {band.rangeText}
              </span>
            </div>
            <div
              aria-hidden="true"
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: band.accentHex }}
            />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{band.advice}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
