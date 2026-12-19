import type { CityLocation, RegionFilter } from '../types/weather';

export const DEFAULT_WORLD_CITIES: CityLocation[] = [
  {
    id: 'tokyo-jp',
    name: 'Tokyo',
    country: 'Japan',
    admin1: 'Tokyo',
    region: 'Asia',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
  },
  {
    id: 'new-york-us',
    name: 'New York',
    country: 'United States',
    admin1: 'New York',
    region: 'Americas',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'America/New_York',
  },
  {
    id: 'london-gb',
    name: 'London',
    country: 'United Kingdom',
    admin1: 'England',
    region: 'Europe',
    latitude: 51.5072,
    longitude: -0.1276,
    timezone: 'Europe/London',
  },
  {
    id: 'new-delhi-in',
    name: 'New Delhi',
    country: 'India',
    admin1: 'Delhi',
    region: 'Asia',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'paris-fr',
    name: 'Paris',
    country: 'France',
    admin1: 'Île-de-France',
    region: 'Europe',
    latitude: 48.8566,
    longitude: 2.3522,
    timezone: 'Europe/Paris',
  },
  {
    id: 'sydney-au',
    name: 'Sydney',
    country: 'Australia',
    admin1: 'New South Wales',
    region: 'Oceania',
    latitude: -33.8688,
    longitude: 151.2093,
    timezone: 'Australia/Sydney',
  },
  {
    id: 'singapore-sg',
    name: 'Singapore',
    country: 'Singapore',
    region: 'Asia',
    latitude: 1.3521,
    longitude: 103.8198,
    timezone: 'Asia/Singapore',
  },
  {
    id: 'cairo-eg',
    name: 'Cairo',
    country: 'Egypt',
    admin1: 'Cairo Governorate',
    region: 'Africa',
    latitude: 30.0444,
    longitude: 31.2357,
    timezone: 'Africa/Cairo',
  },
  {
    id: 'sao-paulo-br',
    name: 'São Paulo',
    country: 'Brazil',
    admin1: 'São Paulo',
    region: 'Americas',
    latitude: -23.5505,
    longitude: -46.6333,
    timezone: 'America/Sao_Paulo',
  },
  {
    id: 'seoul-kr',
    name: 'Seoul',
    country: 'South Korea',
    admin1: 'Seoul',
    region: 'Asia',
    latitude: 37.5665,
    longitude: 126.978,
    timezone: 'Asia/Seoul',
  },
  {
    id: 'cape-town-za',
    name: 'Cape Town',
    country: 'South Africa',
    admin1: 'Western Cape',
    region: 'Africa',
    latitude: -33.9249,
    longitude: 18.4241,
    timezone: 'Africa/Johannesburg',
  },
  {
    id: 'toronto-ca',
    name: 'Toronto',
    country: 'Canada',
    admin1: 'Ontario',
    region: 'Americas',
    latitude: 43.6532,
    longitude: -79.3832,
    timezone: 'America/Toronto',
  },
];

export const DEFAULT_CITY = DEFAULT_WORLD_CITIES[2]; // London

export function inferRegionFromCountryCode(
  countryCode?: string,
  latitude = 0,
  longitude = 0,
): Exclude<RegionFilter, 'All'> {
  const code = (countryCode || '').toUpperCase();
  const oceania = new Set(['AU', 'NZ', 'FJ', 'PG', 'WS', 'TO', 'VU', 'SB', 'NC', 'PF']);
  const africa = new Set([
    'EG', 'ZA', 'NG', 'KE', 'MA', 'DZ', 'TN', 'GH', 'ET', 'TZ', 'UG', 'SN', 'CM', 'CI',
    'AO', 'MZ', 'ZW', 'ZM', 'BW', 'NA', 'SD', 'LY', 'RW', 'ML', 'BF', 'MG',
  ]);
  const europe = new Set([
    'GB', 'UK', 'FR', 'DE', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'AT', 'SE', 'NO', 'FI',
    'DK', 'IE', 'PL', 'CZ', 'HU', 'RO', 'BG', 'GR', 'HR', 'SK', 'SI', 'RS', 'UA', 'BY',
    'IS', 'LU', 'EE', 'LV', 'LT', 'MT', 'CY', 'AL', 'BA', 'MK', 'ME', 'MD',
  ]);
  const americas = new Set([
    'US', 'CA', 'MX', 'BR', 'AR', 'CL', 'CO', 'PE', 'VE', 'EC', 'UY', 'PY', 'BO', 'CR',
    'PA', 'GT', 'CU', 'DO', 'PR', 'JM', 'HN', 'SV', 'NI', 'HT', 'TT', 'BS', 'BB',
  ]);

  if (oceania.has(code)) return 'Oceania';
  if (africa.has(code)) return 'Africa';
  if (europe.has(code)) return 'Europe';
  if (americas.has(code)) return 'Americas';
  if (code) return 'Asia';

  // Fallback by rough coordinates
  if (longitude < -30) return 'Americas';
  if (longitude > 110 && latitude < -10) return 'Oceania';
  if (longitude >= -25 && longitude <= 55 && latitude < 35) return 'Africa';
  if (longitude >= -25 && longitude <= 45 && latitude >= 35) return 'Europe';
  return 'Asia';
}
