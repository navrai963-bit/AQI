import { useState } from 'react';
import type { AqiScale, CityReading } from '../types/weather';
import { getAqiCategory } from '../utils/airQuality';

type AwarenessTab = 'everyday' | 'home' | 'community';

interface ActionItem {
  number: string;
  focus: string;
  title: string;
  description: string;
  impact: string;
}

const ACTIONS_BY_TAB: Record<AwarenessTab, ActionItem[]> = {
  everyday: [
    {
      number: '01',
      focus: 'Transport',
      title: 'Walk, cycle, or use public transit',
      description:
        'Swapping even two short car trips per week lowers tailpipe nitrogen oxides (NO₂) and brake-dust particulates on neighborhood streets.',
      impact: 'Cuts NO₂ and PM2.5 at street level',
    },
    {
      number: '02',
      focus: 'Driving habits',
      title: 'Avoid idling your engine',
      description:
        'Turn off engines while parked or waiting at crossings and keep tires properly inflated to burn less fuel and cut exhaust fumes.',
      impact: 'Immediate drop in localized CO and exhaust',
    },
    {
      number: '03',
      focus: 'Clean errands',
      title: 'Combine trips and carpool',
      description:
        'Planning errands into a single route avoids cold-start emissions, which produce significantly more pollutants than warm engines.',
      impact: 'Reduces daily ozone precursors',
    },
    {
      number: '04',
      focus: 'Zero burning',
      title: 'Never burn leaves, plastic, or trash',
      description:
        'Open burning releases dense smoke, dioxins, and microscopic particles that linger indoors and harm lungs for miles downwind.',
      impact: 'Prevents toxic PM2.5 spikes',
    },
    {
      number: '05',
      focus: 'Peak-hour awareness',
      title: 'Schedule fuel use off-peak',
      description:
        'Refuel cars and avoid gas-powered lawn tools on hot afternoons when sunlight turns fumes into ground-level ozone (smog).',
      impact: 'Lowers afternoon smog formation',
    },
    {
      number: '06',
      focus: 'Personal protection',
      title: 'Check AQI before outdoor workouts',
      description:
        'On moderate or unhealthy days, exercise early morning or indoors and wear a fitted N95/FFP2 mask when smoke or haze is visible.',
      impact: 'Protects lungs and heart health',
    },
  ],
  home: [
    {
      number: '01',
      focus: 'Clean energy',
      title: 'Reduce electricity demand',
      description:
        'Switch to LED bulbs, unplug idle chargers, and run appliances off-peak. Less fossil-fuel generation means cleaner regional air.',
      impact: 'Lowers SO₂ and power-plant emissions',
    },
    {
      number: '02',
      focus: 'Heating & cooking',
      title: 'Ventilate stoves and skip wood smoke',
      description:
        'Use exhaust hoods while cooking, transition to electric or induction cooking when possible, and avoid unnecessary wood fires.',
      impact: 'Cuts indoor PM2.5 up to 60%',
    },
    {
      number: '03',
      focus: 'Indoor filtration',
      title: 'Use a HEPA purifier during haze',
      description:
        'Close windows when outdoor AQI climbs above 100 and run a properly sized HEPA purifier in bedrooms and living spaces.',
      impact: 'Removes fine dust, smoke, and pollen',
    },
    {
      number: '04',
      focus: 'Low-VOC choices',
      title: 'Pick low-VOC paints and cleaners',
      description:
        'Choose water-based paints and fragrance-free cleaners to reduce volatile organic compounds that pollute indoor air and feed ozone.',
      impact: 'Reduces chemical fumes indoors',
    },
    {
      number: '05',
      focus: 'Smart cooling',
      title: 'Seal drafts and insulate rooms',
      description:
        'Weather-stripping windows keeps cool air in and outdoor smog out, cutting both air-conditioning energy use and dust infiltration.',
      impact: 'Saves energy and blocks outdoor haze',
    },
    {
      number: '06',
      focus: 'Waste reduction',
      title: 'Compost organics and recycle',
      description:
        'Diverting waste from landfills and incinerators reduces methane emissions and prevents smoky backyard or dump-site fires.',
      impact: 'Cuts landfill gases and smoke',
    },
  ],
  community: [
    {
      number: '01',
      focus: 'Urban canopy',
      title: 'Plant and protect local trees',
      description:
        'Street trees and neighborhood parks filter coarse dust, cool asphalt to slow ozone creation, and buffer homes from busy roads.',
      impact: 'Natural long-term air filtration',
    },
    {
      number: '02',
      focus: 'Public awareness',
      title: 'Share local AQI alerts with neighbors',
      description:
        'Help schools, sports groups, and older adults check air quality forecasts before planning outdoor events during hazy seasons.',
      impact: 'Protects vulnerable community members',
    },
    {
      number: '03',
      focus: 'Local policy',
      title: 'Support clean transit and bike lanes',
      description:
        'Back city investments in electric buses, safe cycling routes, anti-idling zones near schools, and dust control on construction sites.',
      impact: 'Scales clean-air benefits citywide',
    },
    {
      number: '04',
      focus: 'Workplaces',
      title: 'Encourage flexible or remote days',
      description:
        'During high-pollution alerts, remote work options and staggered commutes take thousands of vehicles off congested corridors.',
      impact: 'Eases rush-hour emission peaks',
    },
    {
      number: '05',
      focus: 'Schools',
      title: 'Promote no-idling school drop-offs',
      description:
        'Children breathe more air per body weight than adults. Turning off engines at pickup protects students immediately.',
      impact: 'Lowers children’s daily exposure',
    },
    {
      number: '06',
      focus: 'Open data',
      title: 'Back community air monitoring',
      description:
        'Public monitoring networks reveal pollution hotspots and hold industrial emitters accountable to health-based air standards.',
      impact: 'Drives measurable air policy action',
    },
  ],
};

interface AirQualityAwarenessProps {
  reading: CityReading | null;
  scale: AqiScale;
}

export function AirQualityAwareness({ reading, scale }: AirQualityAwarenessProps) {
  const [tab, setTab] = useState<AwarenessTab>('everyday');

  const actions = ACTIONS_BY_TAB[tab];
  const activeAqi = reading ? (scale === 'eu' ? reading.euAqi : reading.usAqi) : null;
  const activeCategory = activeAqi !== null ? getAqiCategory(activeAqi, scale) : null;

  const isElevated = activeAqi !== null && (scale === 'eu' ? activeAqi > 40 : activeAqi > 50);

  return (
    <section
      id="take-action"
      aria-labelledby="awareness-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden scroll-mt-20 transition-colors"
    >
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 id="awareness-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              What You Can Do to Improve Air Quality
            </h2>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 mt-1">
              Clean air depends on everyday choices and community action. Sharing practical steps
              helps cut fine particles (PM2.5), nitrogen dioxide (NO₂), and ground-level ozone.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Air quality action categories"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start shrink-0"
          >
            {[
              { id: 'everyday' as const, label: 'Everyday' },
              { id: 'home' as const, label: 'At Home' },
              { id: 'community' as const, label: 'Community' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {reading && activeCategory && activeAqi !== null && (
          <p className="text-xs text-slate-600 dark:text-slate-300 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="font-medium text-slate-800 dark:text-slate-100">
              Local awareness for {reading.city.name} ({activeAqi} {scale === 'eu' ? 'EU' : 'US'} AQI ·{' '}
              <span className={activeCategory.textColor}>{activeCategory.shortLabel}</span>):
            </span>{' '}
            {isElevated
              ? 'Pollution is elevated today. Prioritize public transit or carpooling, keep windows shut during peak traffic hours, and alert sensitive neighbors before outdoor events.'
              : 'Air is relatively clean today—help keep it that way by walking short distances, avoiding engine idling, and minimizing waste burning.'}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100 dark:bg-slate-800">
        {actions.map((action) => (
          <article key={action.number} className="p-6 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                  {action.number}.
                </span>
                <span>{action.focus}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {action.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {action.description}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-sky-800 dark:text-sky-400">
              {action.impact}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
