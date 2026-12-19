import { useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry } from 'geojson';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import type { AqiScale, CityLocation, CityReading } from '../types/weather';
import { RANKED_CITIES, RANKED_COUNTRIES, RANKED_STATES } from '../data/rankings';
import { coordKey, type CoordAirSnapshot } from '../services/weatherApi';
import { getAqiCategory } from '../utils/airQuality';

type MapFilter = 'all' | 'good' | 'bad';
type MapLayer = 'all' | 'cities' | 'states';

interface MapMarkerPoint {
  id: string;
  city: CityLocation;
  kind: 'city' | 'state';
  x: number;
  y: number;
  usAqi: number;
  euAqi: number;
  pm25: number | null;
  isSelected: boolean;
}

interface RegionPreset {
  id: string;
  label: string;
  lon: number;
  lat: number;
  zoom: number;
}

const REGION_PRESETS: RegionPreset[] = [
  { id: 'world', label: 'World', lon: 12, lat: 18, zoom: 1 },
  { id: 'india', label: 'India', lon: 79, lat: 22.5, zoom: 5.5 },
  { id: 'usa', label: 'USA', lon: -98, lat: 39, zoom: 3.8 },
  { id: 'europe', label: 'Europe', lon: 12, lat: 51, zoom: 4.4 },
  { id: 'east-asia', label: 'East Asia', lon: 118, lat: 32, zoom: 3.9 },
  { id: 'africa', label: 'Africa', lon: 20, lat: 4, zoom: 2.6 },
  { id: 's-america', label: 'S. America', lon: -60, lat: -20, zoom: 2.9 },
  { id: 'oceania', label: 'Oceania', lon: 145, lat: -30, zoom: 3.8 },
];

interface WorldAqiMapProps {
  snapshots: Map<string, CoordAirSnapshot>;
  selectedReading: CityReading | null;
  scale: AqiScale;
  isDark: boolean;
  isLoading: boolean;
  isInspectingPoint: boolean;
  onSelectCity: (city: CityLocation) => void;
  onInspectCoordinates: (latitude: number, longitude: number) => void;
}

const MAP_WIDTH = 960;
const MAP_HEIGHT = 460;
const MIN_ZOOM = 1;
const MAX_ZOOM = 14;

/** Green (good) -> Amber (moderate) -> Orange (sensitive) -> Red / Deep Red (bad) */
function getMapMarkerColor(value: number, scale: AqiScale): string {
  if (scale === 'eu') {
    if (value <= 20) return '#15803d';
    if (value <= 40) return '#22c55e';
    if (value <= 60) return '#d97706';
    if (value <= 80) return '#ea580c';
    if (value <= 100) return '#dc2626';
    return '#991b1b';
  }
  if (value <= 50) return '#16a34a';
  if (value <= 100) return '#d97706';
  if (value <= 150) return '#ea580c';
  if (value <= 200) return '#dc2626';
  return '#991b1b';
}

function isGoodReading(value: number, scale: AqiScale): boolean {
  return scale === 'eu' ? value <= 40 : value <= 50;
}

function isBadReading(value: number, scale: AqiScale): boolean {
  return scale === 'eu' ? value > 60 : value > 100;
}

export function WorldAqiMap({
  snapshots,
  selectedReading,
  scale,
  isDark,
  isLoading,
  isInspectingPoint,
  onSelectCity,
  onInspectCoordinates,
}: WorldAqiMapProps) {
  const [filter, setFilter] = useState<MapFilter>('all');
  const [layer, setLayer] = useState<MapLayer>('all');
  const [activeRegion, setActiveRegion] = useState('world');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { countryPaths, borderPath, projection } = useMemo(() => {
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const allCountries = feature(
      topology,
      topology.objects.countries,
    ) as unknown as FeatureCollection<Geometry>;

    const filteredFeatures = allCountries.features.filter(
      (f) => String(f.id) !== '010',
    );
    const landCollection: FeatureCollection<Geometry> = {
      type: 'FeatureCollection',
      features: filteredFeatures,
    };

    const proj = geoNaturalEarth1().fitExtent(
      [
        [16, 18],
        [MAP_WIDTH - 16, MAP_HEIGHT - 16],
      ],
      landCollection,
    );
    const pathGen = geoPath(proj);

    const borders = mesh(
      topology,
      topology.objects.countries,
      (a, b) => a !== b && String(a.id) !== '010' && String(b.id) !== '010',
    );

    return {
      countryPaths: filteredFeatures.map((f, idx) => ({
        key: String(f.id ?? idx),
        d: pathGen(f) || '',
      })),
      borderPath: pathGen(borders) || '',
      projection: proj,
    };
  }, []);

  // Build station markers combining cities, countries, AND states/provinces
  const markers = useMemo<MapMarkerPoint[]>(() => {
    const items: MapMarkerPoint[] = [];
    const seen = new Set<string>();
    const selectedCoord = selectedReading
      ? coordKey(selectedReading.city.latitude, selectedReading.city.longitude)
      : null;

    const addStation = (
      city: CityLocation,
      kind: 'city' | 'state',
      usAqi: number,
      euAqi: number,
      pm25: number | null,
      allowDuplicateCoord = false,
    ) => {
      const key = allowDuplicateCoord
        ? `${kind}-${city.id}`
        : `${kind}-${coordKey(city.latitude, city.longitude)}`;
      if (seen.has(key)) return;
      const projected = projection([city.longitude, city.latitude]);
      if (!projected) return;
      seen.add(key);
      items.push({
        id: `${kind}-${city.id}`,
        city,
        kind,
        x: projected[0],
        y: projected[1],
        usAqi,
        euAqi,
        pm25,
        isSelected: coordKey(city.latitude, city.longitude) === selectedCoord,
      });
    };

    // Cities & country hubs
    [...RANKED_CITIES, ...RANKED_COUNTRIES].forEach((loc) => {
      const snap = snapshots.get(coordKey(loc.latitude, loc.longitude));
      if (!snap) return;
      addStation(
        {
          id: loc.id,
          name: loc.name === loc.country ? loc.subtitle.replace(/^Sampled at\s+/, '') : loc.name,
          country: loc.country,
          admin1: loc.admin1,
          region: loc.region,
          latitude: loc.latitude,
          longitude: loc.longitude,
        },
        'city',
        snap.usAqi,
        snap.euAqi,
        snap.pm25,
      );
    });

    // States / provinces / regions (shown prominently in States layer or when zoomed in)
    RANKED_STATES.forEach((loc) => {
      const snap = snapshots.get(coordKey(loc.latitude, loc.longitude));
      if (!snap) return;
      addStation(
        {
          id: loc.id,
          name: loc.name,
          country: loc.country,
          admin1: loc.admin1,
          region: loc.region,
          latitude: loc.latitude,
          longitude: loc.longitude,
        },
        'state',
        snap.usAqi,
        snap.euAqi,
        snap.pm25,
      );
    });

    // Always include active inspected city even if searched/clicked outside preset lists
    if (selectedReading) {
      const alreadyPresent = items.some((m) => m.isSelected);
      if (!alreadyPresent) {
        addStation(
          selectedReading.city,
          'city',
          selectedReading.usAqi,
          selectedReading.euAqi,
          selectedReading.pollutants.pm25,
          true,
        );
      }
    }

    return items;
  }, [snapshots, selectedReading, projection]);

  // Deduplicate overlapping city+state coordinates when viewing "All" so two dots don't stack on top of each other
  const layeredMarkers = useMemo(() => {
    if (layer === 'cities') {
      return markers.filter((m) => m.kind === 'city' || m.isSelected);
    }
    if (layer === 'states') {
      return markers.filter((m) => m.kind === 'state' || m.isSelected);
    }
    // In "All" mode, show states at zoom >= 2.2 when unique, otherwise prioritize city hubs to keep globe tidy
    const byCoord = new Map<string, MapMarkerPoint>();
    markers.forEach((m) => {
      const key = coordKey(m.city.latitude, m.city.longitude);
      const existing = byCoord.get(key);
      if (!existing) {
        if (m.kind === 'city' || zoom >= 1.9 || m.isSelected) {
          byCoord.set(key, m);
        }
      } else if (m.isSelected && !existing.isSelected) {
        byCoord.set(key, m);
      } else if (zoom >= 3.2 && m.kind === 'state' && existing.kind === 'city') {
        // When zoomed to regional/state scale, display the state label cleanly
        byCoord.set(key, m);
      }
    });
    return Array.from(byCoord.values());
  }, [markers, layer, zoom]);

  const counts = useMemo(() => {
    let good = 0;
    let bad = 0;
    for (const m of layeredMarkers) {
      const v = scale === 'eu' ? m.euAqi : m.usAqi;
      if (isGoodReading(v, scale)) good += 1;
      if (isBadReading(v, scale)) bad += 1;
    }
    return { all: layeredMarkers.length, good, bad };
  }, [layeredMarkers, scale]);

  const visibleMarkers = useMemo(() => {
    const filtered = layeredMarkers.filter((m) => {
      if (m.isSelected) return true;
      const v = scale === 'eu' ? m.euAqi : m.usAqi;
      if (filter === 'good') return isGoodReading(v, scale);
      if (filter === 'bad') return isBadReading(v, scale);
      return true;
    });
    return [...filtered].sort((a, b) => Number(a.isSelected) - Number(b.isSelected));
  }, [layeredMarkers, filter, scale]);

  const hoveredMarker = useMemo(
    () => (hoveredId ? visibleMarkers.find((m) => m.id === hoveredId) ?? null : null),
    [hoveredId, visibleMarkers],
  );

  const cx = MAP_WIDTH / 2;
  const cy = MAP_HEIGHT / 2;

  const clampPan = (x: number, y: number, z: number) => {
    const maxX = ((z - 1) * MAP_WIDTH) / 2;
    const maxY = ((z - 1) * MAP_HEIGHT) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const applyZoom = (nextZoom: number, focal?: { mapX: number; mapY: number }) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom.toFixed(2))));
    if (clamped === 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setActiveRegion('world');
      return;
    }
    setActiveRegion('');
    setZoom(clamped);
    setPan((prev) => {
      if (!focal) {
        return clampPan(prev.x * (clamped / zoom), prev.y * (clamped / zoom), clamped);
      }
      // Keep the geographic point beneath the cursor anchored during wheel/double-click zoom
      const worldX = (focal.mapX - cx - prev.x) / zoom + cx;
      const worldY = (focal.mapY - cy - prev.y) / zoom + cy;
      const nextPanX = focal.mapX - cx - (worldX - cx) * clamped;
      const nextPanY = focal.mapY - cy - (worldY - cy) * clamped;
      return clampPan(nextPanX, nextPanY, clamped);
    });
  };

  const focusRegion = (preset: RegionPreset) => {
    setActiveRegion(preset.id);
    if (preset.zoom <= 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const target = projection([preset.lon, preset.lat]);
    if (!target) return;
    setZoom(preset.zoom);
    const nextPanX = -(target[0] - cx) * preset.zoom;
    const nextPanY = -(target[1] - cy) * preset.zoom;
    setPan(clampPan(nextPanX, nextPanY, preset.zoom));
  };

  const handleResetView = () => {
    setActiveRegion('world');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const clientToMapCoords = (clientX: number, clientY: number) => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    return {
      mapX: ((clientX - rect.left) / rect.width) * MAP_WIDTH,
      mapY: ((clientY - rect.top) / rect.height) * MAP_HEIGHT,
      scaleX: MAP_WIDTH / rect.width,
      scaleY: MAP_HEIGHT / rect.height,
    };
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && !e.metaKey && zoom === 1 && e.deltaY > 0) {
      return;
    }
    e.preventDefault();
    const pos = clientToMapCoords(e.clientX, e.clientY);
    if (!pos) return;
    const factor = e.deltaY < 0 ? 1.35 : 0.74;
    applyZoom(zoom * factor, { mapX: pos.mapX, mapY: pos.mapY });
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-map-marker="true"]')) return;
    const pos = clientToMapCoords(e.clientX, e.clientY);
    if (!pos) return;
    applyZoom(Math.min(MAX_ZOOM, zoom * 1.9), { mapX: pos.mapX, mapY: pos.mapY });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-map-marker="true"]')) return;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    if (zoom > 1) {
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStartRef.current || !svgRef.current) return;
    const dxPx = e.clientX - dragStartRef.current.clientX;
    const dyPx = e.clientY - dragStartRef.current.clientY;
    if (Math.hypot(dxPx, dyPx) > 4) {
      dragStartRef.current.moved = true;
    }
    if (zoom <= 1 || !dragStartRef.current.moved) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dx = dxPx * (MAP_WIDTH / rect.width);
    const dy = dyPx * (MAP_HEIGHT / rect.height);
    setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setIsDragging(false);

    // Clicking empty land/map area (not a marker and not a drag) inspects that exact coordinate
    if (
      start &&
      !start.moved &&
      e.button === 0 &&
      !(e.target as Element).closest('[data-map-marker="true"]') &&
      projection.invert
    ) {
      const pos = clientToMapCoords(e.clientX, e.clientY);
      if (pos) {
        const worldX = (pos.mapX - cx - pan.x) / zoom + cx;
        const worldY = (pos.mapY - cy - pan.y) / zoom + cy;
        const lonLat = projection.invert([worldX, worldY]);
        if (lonLat && zoom >= 2.2) {
          const [lon, lat] = lonLat;
          if (Math.abs(lat) <= 85 && Math.abs(lon) <= 180) {
            onInspectCoordinates(lat, lon);
          }
        }
      }
    }
  };

  const transform = `translate(${cx + pan.x}, ${cy + pan.y}) scale(${zoom}) translate(${-cx}, ${-cy})`;

  // Screen-space collision avoidance for marker labels so adjacent states & cities never overlap
  const labelPlacements = useMemo(() => {
    const map = new Map<string, 'right' | 'left' | 'top' | 'bottom'>();
    const zoomScale = Math.pow(zoom, 0.92);
    const screenScaleFactor = zoom / zoomScale;

    type Rect = { x1: number; y1: number; x2: number; y2: number };
    const overlaps = (a: Rect, b: Rect) =>
      a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

    const toScreen = (m: MapMarkerPoint) => ({
      sx: (m.x - cx) * zoom + cx + pan.x,
      sy: (m.y - cy) * zoom + cy + pan.y,
    });

    const nodeRects: Array<{ id: string; rect: Rect; rScreen: number; sx: number; sy: number }> =
      visibleMarkers.map((m) => {
        const { sx, sy } = toScreen(m);
        const showNumber = zoom >= 1.8 || m.id === hoveredId || m.isSelected;
        const baseR = m.isSelected ? 10 : m.kind === 'state' ? 7.8 : 7.5;
        const rScreen = (showNumber ? Math.max(baseR, 10.5) : 6.2) * screenScaleFactor;
        const pad = 2;
        return {
          id: m.id,
          sx,
          sy,
          rScreen,
          rect: {
            x1: sx - rScreen - pad,
            y1: sy - rScreen - pad,
            x2: sx + rScreen + pad,
            y2: sy + rScreen + pad,
          },
        };
      });

    const nodeById = new Map(nodeRects.map((n) => [n.id, n]));
    const placedLabels: Rect[] = [];

    // Prioritize hovered, then selected, then states, then cities so key labels win conflicts
    const ordered = [...visibleMarkers].sort((a, b) => {
      const score = (m: MapMarkerPoint) =>
        (m.id === hoveredId ? 100 : 0) +
        (m.isSelected ? 50 : 0) +
        (m.kind === 'state' ? 10 : 0);
      return score(b) - score(a);
    });

    const fontPx = 10.2 * screenScaleFactor;
    const labelH = fontPx * 1.25;

    for (const marker of ordered) {
      const shouldShow =
        zoom >= 3.2 || (marker.kind === 'state' && zoom >= 2.2) || marker.id === hoveredId;
      if (!shouldShow) continue;

      const node = nodeById.get(marker.id);
      if (!node) continue;

      // Skip markers outside the visible viewport
      if (node.sx < -20 || node.sx > MAP_WIDTH + 20 || node.sy < -20 || node.sy > MAP_HEIGHT + 20) {
        continue;
      }

      const estW = Math.max(36, marker.city.name.length * (fontPx * 0.57) + 6);
      const gap = node.rScreen + 4;

      const candidates: Array<{ side: 'right' | 'left' | 'top' | 'bottom'; rect: Rect }> = [
        {
          side: 'right',
          rect: {
            x1: node.sx + gap,
            y1: node.sy - labelH / 2,
            x2: node.sx + gap + estW,
            y2: node.sy + labelH / 2,
          },
        },
        {
          side: 'left',
          rect: {
            x1: node.sx - gap - estW,
            y1: node.sy - labelH / 2,
            x2: node.sx - gap,
            y2: node.sy + labelH / 2,
          },
        },
        {
          side: 'top',
          rect: {
            x1: node.sx - estW / 2,
            y1: node.sy - gap - labelH,
            x2: node.sx + estW / 2,
            y2: node.sy - gap,
          },
        },
        {
          side: 'bottom',
          rect: {
            x1: node.sx - estW / 2,
            y1: node.sy + gap,
            x2: node.sx + estW / 2,
            y2: node.sy + gap + labelH,
          },
        },
      ];

      for (const cand of candidates) {
        const outOfBounds =
          cand.rect.x1 < 4 ||
          cand.rect.x2 > MAP_WIDTH - 4 ||
          cand.rect.y1 < 4 ||
          cand.rect.y2 > MAP_HEIGHT - 4;
        if (outOfBounds) continue;

        const hitsNode = nodeRects.some((n) => n.id !== marker.id && overlaps(cand.rect, n.rect));
        if (hitsNode) continue;

        const hitsLabel = placedLabels.some((l) => overlaps(cand.rect, l));
        if (hitsLabel) continue;

        map.set(marker.id, cand.side);
        placedLabels.push(cand.rect);
        break;
      }
    }

    return map;
  }, [visibleMarkers, zoom, pan.x, pan.y, cx, cy, hoveredId]);

  const tooltipStyle = hoveredMarker
    ? (() => {
        const sx = (hoveredMarker.x - cx) * zoom + cx + pan.x;
        const sy = (hoveredMarker.y - cy) * zoom + cy + pan.y;
        const leftPct = Math.max(14, Math.min(86, (sx / MAP_WIDTH) * 100));
        const showBelow = sy < 110;
        const topPct = Math.max(6, Math.min(92, (sy / MAP_HEIGHT) * 100));
        return {
          left: `${leftPct}%`,
          top: `${topPct}%`,
          transform: showBelow ? 'translate(-50%, 16px)' : 'translate(-50%, calc(-100% - 14px))',
        };
      })()
    : undefined;

  const legendItems =
    scale === 'eu'
      ? [
          { label: 'Good (0–20)', color: '#15803d' },
          { label: 'Fair (21–40)', color: '#22c55e' },
          { label: 'Moderate (41–60)', color: '#d97706' },
          { label: 'Poor (61–80)', color: '#ea580c' },
          { label: 'Very Poor (81–100)', color: '#dc2626' },
          { label: 'Severe (101+)', color: '#991b1b' },
        ]
      : [
          { label: 'Good (0–50)', color: '#16a34a' },
          { label: 'Moderate (51–100)', color: '#d97706' },
          { label: 'Sensitive (101–150)', color: '#ea580c' },
          { label: 'Unhealthy (151–200)', color: '#dc2626' },
          { label: 'Severe (201+)', color: '#991b1b' },
        ];

  const oceanBg = isDark ? '#0c1624' : '#eaf1f7';
  const landFill = isDark ? '#182436' : '#ffffff';
  const borderStroke = isDark ? '#2c3d55' : '#cbd5e1';
  const selectedRingStroke = isDark ? '#f8fafc' : '#0f172a';
  const labelTextFill = isDark ? '#e2e8f0' : '#0f172a';
  const labelHaloStroke = isDark ? '#0c1624' : '#ffffff';

  return (
    <section
      id="world-map"
      aria-labelledby="world-map-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden scroll-mt-20 transition-colors"
    >
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="world-map-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Global Air Quality Map
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Zoom in to explore states and cities — green means good air, red means unhealthy · Click any marker or zoomed spot to inspect
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mr-1.5">
              {zoom.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => applyZoom(zoom / 1.4)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out map"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom * 1.45)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in map"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
              aria-label="Reset map view"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center gap-1 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Air quality filter */}
            <div
              role="tablist"
              aria-label="Filter map markers by air quality"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              {[
                { id: 'all' as const, label: `All (${counts.all})` },
                { id: 'good' as const, label: `Good (${counts.good})` },
                { id: 'bad' as const, label: `Unhealthy (${counts.bad})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  onClick={() => setFilter(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    filter === item.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Layer filter: All / Cities / States */}
            <div
              role="tablist"
              aria-label="Map location layer"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              {[
                { id: 'all' as const, label: 'All Levels' },
                { id: 'cities' as const, label: 'Cities' },
                { id: 'states' as const, label: 'States' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={layer === item.id}
                  onClick={() => setLayer(item.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    layer === item.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick region zoom shortcuts */}
          <div
            aria-label="Quick zoom to region"
            className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5 lg:pb-0"
          >
            {REGION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => focusRegion(preset)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  activeRegion === preset.id
                    ? 'text-sky-700 dark:text-sky-400 font-semibold bg-sky-50 dark:bg-sky-950/60'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive SVG world map canvas */}
      <div
        className="relative overflow-hidden select-none transition-colors"
        style={{ backgroundColor: oceanBg }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          role="img"
          aria-label="Interactive world map showing color-coded air quality index markers for countries, states, and cities"
          className={`w-full h-auto block ${
            zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
          onWheel={handleWheel}
          onDoubleClick={handleDoubleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onMouseLeave={() => setHoveredId(null)}
        >
          <g transform={transform}>
            {/* Country land silhouettes */}
            <g>
              {countryPaths.map((country) => (
                <path
                  key={country.key}
                  d={country.d}
                  fill={landFill}
                  stroke={borderStroke}
                  strokeWidth={Math.max(0.25, 0.55 / Math.pow(zoom, 0.85))}
                />
              ))}
            </g>

            {borderPath && (
              <path
                d={borderPath}
                fill="none"
                stroke={borderStroke}
                strokeWidth={Math.max(0.2, 0.5 / Math.pow(zoom, 0.85))}
                pointerEvents="none"
              />
            )}

            {/* Color-coded live AQI markers */}
            <g>
              {visibleMarkers.map((marker) => {
                const aqiVal = scale === 'eu' ? marker.euAqi : marker.usAqi;
                const fill = getMapMarkerColor(aqiVal, scale);
                const isHovered = marker.id === hoveredId;
                const zoomScale = Math.pow(zoom, 0.92);
                const baseRadius = marker.isSelected ? 10 : marker.kind === 'state' ? 7.8 : 7.5;
                const r = (isHovered ? baseRadius + 1.8 : baseRadius) / zoomScale;
                const showNumber = zoom >= 1.8 || isHovered || marker.isSelected;
                const textRadius = showNumber ? Math.max(r, 10.5 / zoomScale) : Math.min(r, 6.2 / zoomScale);
                const labelSide = labelPlacements.get(marker.id);
                const cat = getAqiCategory(aqiVal, scale);
                const labelGap = textRadius + 4 / zoomScale;
                const labelFontPx = 10.2 / zoomScale;

                const labelProps =
                  labelSide === 'left'
                    ? { x: -labelGap, y: 3.3 / zoomScale, textAnchor: 'end' as const }
                    : labelSide === 'top'
                      ? { x: 0, y: -(labelGap + 2.5 / zoomScale), textAnchor: 'middle' as const }
                      : labelSide === 'bottom'
                        ? { x: 0, y: labelGap + 9.2 / zoomScale, textAnchor: 'middle' as const }
                        : { x: labelGap, y: 3.3 / zoomScale, textAnchor: 'start' as const };

                return (
                  <g
                    key={marker.id}
                    data-map-marker="true"
                    transform={`translate(${marker.x}, ${marker.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${marker.city.name}, ${marker.city.country}: ${aqiVal} ${scale === 'eu' ? 'EU' : 'US'} AQI, ${cat.label}`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setHoveredId(marker.id)}
                    onFocus={() => setHoveredId(marker.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => onSelectCity(marker.city)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectCity(marker.city);
                      }
                    }}
                  >
                    {marker.isSelected && (
                      <circle
                        r={textRadius + 4.5 / zoomScale}
                        fill="none"
                        stroke={selectedRingStroke}
                        strokeWidth={1.6 / zoomScale}
                        strokeDasharray={`${3 / zoomScale} ${2 / zoomScale}`}
                      />
                    )}
                    <circle
                      r={textRadius}
                      fill={fill}
                      stroke={landFill}
                      strokeWidth={1.6 / zoomScale}
                      opacity={0.96}
                    />
                    {showNumber && (
                      <text
                        y={(aqiVal > 999 ? 2.4 : 3.0) / zoomScale}
                        textAnchor="middle"
                        className="fill-white font-mono font-semibold pointer-events-none"
                        style={{
                          fontSize: `${(aqiVal > 999 ? 6.6 : 8.5) / zoomScale}px`,
                        }}
                      >
                        {aqiVal > 999 ? '999+' : aqiVal}
                      </text>
                    )}
                    {labelSide && (
                      <text
                        {...labelProps}
                        className="font-sans font-medium pointer-events-none"
                        style={{
                          fontSize: `${labelFontPx}px`,
                          fill: labelTextFill,
                          stroke: labelHaloStroke,
                          strokeWidth: 2.8 / zoomScale,
                          paintOrder: 'stroke',
                        }}
                      >
                        {marker.city.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {isLoading && markers.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/70 backdrop-blur-[1px] text-sm text-slate-600 dark:text-slate-300">
            Loading live AQI markers across the world…
          </div>
        )}

        {isInspectingPoint && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 shadow-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" aria-hidden="true" />
            Checking live AQI at selected point…
          </div>
        )}

        {/* Hover/focus tooltip */}
        {hoveredMarker && (
          <div
            role="tooltip"
            style={tooltipStyle}
            className="pointer-events-none absolute z-10 min-w-[208px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-3.5 py-2.5 shadow-md"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {hoveredMarker.city.name}
              </span>
              <span className="text-[10px] text-slate-400 whitespace-nowrap">
                {hoveredMarker.kind === 'state' ? 'State / Region' : 'City'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {hoveredMarker.city.country}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-4 whitespace-nowrap">
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  getAqiCategory(
                    scale === 'eu' ? hoveredMarker.euAqi : hoveredMarker.usAqi,
                    scale,
                  ).textColor
                }`}
              >
                {scale === 'eu' ? hoveredMarker.euAqi : hoveredMarker.usAqi}{' '}
                <span className="text-[11px] font-sans font-medium">
                  {getAqiCategory(
                    scale === 'eu' ? hoveredMarker.euAqi : hoveredMarker.usAqi,
                    scale,
                  ).shortLabel}
                </span>
              </span>
              {hoveredMarker.pm25 !== null && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {hoveredMarker.pm25.toFixed(1)} μg/m³
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Clear legend & interaction hint */}
      <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {legendItems.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-2 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {zoom >= 2.2
            ? 'Drag to pan · Click any marker or spot to check AQI'
            : 'Double-click, pick a region, or use + to zoom to states & cities'}
        </span>
      </div>
    </section>
  );
}
