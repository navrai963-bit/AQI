import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTopRankings,
  convertTemperature,
  degreesToCompass,
  describeWeatherCode,
  estimateUsAqiFromPm25,
  evaluatePollutant,
  filterAndSortCitySummaries,
  formatCoordinates,
  getAqiCategory,
  getAqiScalePositionPct,
} from './airQuality';
import type { CitySummary } from '../types/weather';

test('getAqiCategory classifies US AQI bands accurately', () => {
  assert.equal(getAqiCategory(0, 'us').label, 'Good');
  assert.equal(getAqiCategory(50, 'us').label, 'Good');
  assert.equal(getAqiCategory(51, 'us').label, 'Moderate');
  assert.equal(getAqiCategory(120, 'us').label, 'Unhealthy for Sensitive Groups');
  assert.equal(getAqiCategory(180, 'us').label, 'Unhealthy');
  assert.equal(getAqiCategory(245, 'us').label, 'Very Unhealthy');
  assert.equal(getAqiCategory(380, 'us').label, 'Hazardous');
});

test('getAqiCategory classifies EU AQI bands accurately', () => {
  assert.equal(getAqiCategory(15, 'eu').label, 'Good');
  assert.equal(getAqiCategory(35, 'eu').label, 'Fair');
  assert.equal(getAqiCategory(55, 'eu').label, 'Moderate');
  assert.equal(getAqiCategory(75, 'eu').label, 'Poor');
  assert.equal(getAqiCategory(95, 'eu').label, 'Very Poor');
  assert.equal(getAqiCategory(120, 'eu').label, 'Extremely Poor');
});

test('getAqiScalePositionPct maps piecewise bands evenly and clamps', () => {
  assert.equal(getAqiScalePositionPct(-10, 'us'), 0);
  assert.equal(getAqiScalePositionPct(50, 'us'), 20);
  assert.equal(getAqiScalePositionPct(150, 'us'), 60);
  assert.equal(getAqiScalePositionPct(600, 'us'), 100);
  assert.equal(getAqiScalePositionPct(50, 'eu'), 50);
  assert.equal(getAqiScalePositionPct(100, 'eu'), 100);
});

test('convertTemperature and degreesToCompass handle standard values', () => {
  assert.equal(convertTemperature(0, 'F'), 32);
  assert.equal(convertTemperature(100, 'F'), 212);
  assert.equal(convertTemperature(21, 'C'), 21);
  assert.equal(degreesToCompass(0), 'N');
  assert.equal(degreesToCompass(90), 'E');
  assert.equal(degreesToCompass(225), 'SW');
  assert.equal(degreesToCompass(359), 'N');
});

test('formatCoordinates formats hemispheres cleanly', () => {
  assert.equal(formatCoordinates(51.5072, -0.1276), '51.51°N, 0.13°W');
  assert.equal(formatCoordinates(-33.8688, 151.2093), '33.87°S, 151.21°E');
});

test('describeWeatherCode maps WMO codes to labels and icon kinds', () => {
  assert.deepEqual(describeWeatherCode(0), { label: 'Clear sky', icon: 'sun' });
  assert.deepEqual(describeWeatherCode(63), { label: 'Rain', icon: 'rain' });
  assert.deepEqual(describeWeatherCode(95), { label: 'Thunderstorm', icon: 'storm' });
});

test('evaluatePollutant handles null, low, moderate, and high values', () => {
  assert.equal(evaluatePollutant(null, 15, 75).label, 'Unavailable');
  assert.equal(evaluatePollutant(8, 15, 75).label, 'Low');
  assert.equal(evaluatePollutant(25, 15, 75).label, 'Moderate');
  assert.equal(evaluatePollutant(65, 15, 75).label, 'High');
});

test('estimateUsAqiFromPm25 follows EPA breakpoints', () => {
  assert.equal(estimateUsAqiFromPm25(0), 0);
  assert.equal(estimateUsAqiFromPm25(12), 50);
  assert.ok(estimateUsAqiFromPm25(35.4) >= 99 && estimateUsAqiFromPm25(35.4) <= 101);
  assert.ok(estimateUsAqiFromPm25(150.4) >= 199 && estimateUsAqiFromPm25(150.4) <= 201);
});

test('filterAndSortCitySummaries filters by region/query and sorts by AQI scale', () => {
  const sample: CitySummary[] = [
    {
      city: { id: 'a', name: 'Tokyo', country: 'Japan', region: 'Asia', latitude: 35, longitude: 139 },
      temperatureC: 18,
      weatherCode: 1,
      usAqi: 42,
      euAqi: 24,
      pm25: 10,
      windSpeedKmh: 12,
      humidity: 55,
    },
    {
      city: { id: 'b', name: 'New Delhi', country: 'India', region: 'Asia', latitude: 28, longitude: 77 },
      temperatureC: 27,
      weatherCode: 45,
      usAqi: 185,
      euAqi: 92,
      pm25: 112,
      windSpeedKmh: 6,
      humidity: 42,
    },
    {
      city: { id: 'c', name: 'London', country: 'United Kingdom', region: 'Europe', latitude: 51, longitude: 0 },
      temperatureC: 12,
      weatherCode: 3,
      usAqi: 28,
      euAqi: 18,
      pm25: 6,
      windSpeedKmh: 18,
      humidity: 72,
    },
  ];

  const asiaOnly = filterAndSortCitySummaries(sample, {
    region: 'Asia',
    query: '',
    sortField: 'aqi',
    sortDirection: 'desc',
    scale: 'us',
  });
  assert.deepEqual(asiaOnly.map((c) => c.city.name), ['New Delhi', 'Tokyo']);

  const searchLondon = filterAndSortCitySummaries(sample, {
    region: 'All',
    query: 'united kingdom',
    sortField: 'name',
    sortDirection: 'asc',
    scale: 'eu',
  });
  assert.deepEqual(searchLondon.map((c) => c.city.name), ['London']);
});

test('computeTopRankings orders most and least polluted with PM2.5 tie-breaker', () => {
  const entries = [
    { name: 'Alpha', usAqi: 120, euAqi: 60, pm25: 42 },
    { name: 'Beta', usAqi: 120, euAqi: 62, pm25: 55 },
    { name: 'Gamma', usAqi: 18, euAqi: 12, pm25: 3.2 },
    { name: 'Delta', usAqi: 18, euAqi: 14, pm25: 1.9 },
    { name: 'Epsilon', usAqi: 210, euAqi: 95, pm25: 130 },
  ];

  const mostUs = computeTopRankings(entries, { mode: 'most', scale: 'us', limit: 3 });
  assert.deepEqual(mostUs.map((e) => e.name), ['Epsilon', 'Beta', 'Alpha']);

  const leastUs = computeTopRankings(entries, { mode: 'least', scale: 'us', limit: 3 });
  assert.deepEqual(leastUs.map((e) => e.name), ['Delta', 'Gamma', 'Alpha']);

  const leastEu = computeTopRankings(entries, { mode: 'least', scale: 'eu', limit: 2 });
  assert.deepEqual(leastEu.map((e) => e.name), ['Gamma', 'Delta']);
});
