export type AqiScale = 'us' | 'eu';
export type TempUnit = 'C' | 'F';
export type RegionFilter = 'All' | 'Asia' | 'Europe' | 'Americas' | 'Africa' | 'Oceania';
export type SortField = 'name' | 'temperature' | 'aqi';
export type SortDirection = 'asc' | 'desc';

export interface CityLocation {
  id: string;
  name: string;
  country: string;
  admin1?: string;
  region: Exclude<RegionFilter, 'All'>;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export type WeatherIconKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'storm';

export interface HourlyPoint {
  time: string;
  hourLabel: string;
  temperatureC: number;
  weatherCode: number;
  usAqi: number | null;
  euAqi: number | null;
  pm25: number | null;
}

export interface DailyPoint {
  date: string;
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  weatherCode: number;
  precipitationProb: number;
}

export interface PollutantReadings {
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  nitrogenDioxide: number | null;
  sulphurDioxide: number | null;
  carbonMonoxide: number | null;
}

export interface CityReading {
  city: CityLocation;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  surfacePressureHpa: number;
  cloudCover: number;
  uvIndex: number | null;
  weatherCode: number;
  isDay: boolean;
  usAqi: number;
  euAqi: number;
  pollutants: PollutantReadings;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  updatedAt: string;
  isFallback?: boolean;
}

export interface CitySummary {
  city: CityLocation;
  temperatureC: number;
  weatherCode: number;
  usAqi: number;
  euAqi: number;
  pm25: number | null;
  windSpeedKmh: number;
  humidity: number;
  isPinned?: boolean;
  isFallback?: boolean;
}

export interface AqiCategory {
  label: string;
  shortLabel: string;
  rangeText: string;
  advice: string;
  textColor: string;
  accentHex: string;
  bgTint: string;
  borderTint: string;
}
