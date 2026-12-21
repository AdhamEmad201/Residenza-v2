'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Building2, X } from 'lucide-react';
import Map, {
  Marker,
  NavigationControl,
  type MapLayerMouseEvent,
  type MapRef,
} from 'react-map-gl/maplibre';
import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl';

if (typeof window !== 'undefined') {
  setWorkerUrl('/maplibre-gl-worker.mjs');
}
import { getPublicMapPins } from '@/lib/api/public';
import { resolveRuntimeUrl } from '@/lib/api/client';
import { formatPriceEgp } from '@/lib/utils/format';
import { CompareToggleButton } from '@/components/compare/CompareToggleButton';
import { FavoriteToggleButton } from '@/components/favorites/FavoriteToggleButton';
import type { PropertyMapPin } from '@/types/api';
import {
  SOHAG_CENTER,
  SOHAG_DEFAULT_ZOOM,
  SOHAG_QUICK_JUMPS,
  type SohagLuxuryMapProps,
} from './SohagLuxuryMap';

type MapThemeMode = 'satellite' | 'streets' | 'dark';

const SATELLITE_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: 'Tiles &copy; Esri',
    },
    'esri-transportation-overlay': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
    'esri-labels-overlay': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
  },
  layers: [
    {
      id: 'esri-world-imagery-layer',
      type: 'raster',
      source: 'esri-world-imagery',
    },
    {
      id: 'esri-transportation-overlay-layer',
      type: 'raster',
      source: 'esri-transportation-overlay',
      paint: {
        'raster-opacity': 0.65,
      },
    },
    {
      id: 'esri-labels-overlay-layer',
      type: 'raster',
      source: 'esri-labels-overlay',
      paint: {
        'raster-opacity': 0.85,
      },
    },
  ],
};

const STREETS_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'osm-streets': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-streets-layer',
      type: 'raster',
      source: 'osm-streets',
    },
  ],
};

const DARK_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-dark-base': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: 'Tiles &copy; Esri',
    },
    'esri-dark-reference': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    {
      id: 'esri-dark-base-layer',
      type: 'raster',
      source: 'esri-dark-base',
    },
    {
      id: 'esri-dark-reference-layer',
      type: 'raster',
      source: 'esri-dark-reference',
    },
  ],
};

const MAP_STYLES: Record<MapThemeMode, StyleSpecification> = {
  satellite: SATELLITE_MAP_STYLE,
  streets: STREETS_MAP_STYLE,
  dark: DARK_MAP_STYLE,
};

function parseCoordinatesInput(raw: string): [number, number] | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match @lat,lng (Google Maps URLs), ?q=lat,lng, ll=lat,lng, or plain "lat, lng" / "lat lng"
  const match =
    trimmed.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) ||
    trimmed.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/) ||
    trimmed.match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/);

  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return [Number(lat.toFixed(7)), Number(lng.toFixed(7))];
}

function isWebGLSupported(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (!('WebGLRenderingContext' in window)) return false;
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')
    );
  } catch {
    return false;
  }
}

function formatCompactPinPrice(price: number | null, txType: string): string {
  if (price === null || Number.isNaN(price) || price <= 0) {
    return txType === 'rent' ? 'إيجار' : 'للبيع';
  }
  if (price >= 1_000_000) {
    const millions = price / 1_000_000;
    const formatted = millions % 1 === 0 ? millions.toFixed(0) : Number(millions.toFixed(2)).toString();
    return `${formatted}M`;
  }
  if (price >= 1_000) {
    return `${Math.round(price / 1_000)}K`;
  }
  return `${Math.round(price)}`;
}

export default function SohagLuxuryMapClient({
  mode,
  latitude = null,
  longitude = null,
  onChange,
  readOnly = false,
  pinLabel = 'موقع العقار',
  initialPins,
  heightClassName,
  className = '',
}: SohagLuxuryMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean>(true);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [mapTheme, setMapTheme] = useState<MapThemeMode>('satellite');
  const [activeJumpId, setActiveJumpId] = useState<string | null>(null);
  const [coordsInput, setCoordsInput] = useState<string>('');
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  useEffect(() => {
    setWebGLSupported(isWebGLSupported());
  }, []);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      try {
        mapRef.current?.resize();
      } catch {
        // Ignore resize calls before map canvas is ready
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Showcase state
  const [pins, setPins] = useState<PropertyMapPin[]>(initialPins ?? []);
  const [loadingPins, setLoadingPins] = useState<boolean>(mode === 'showcase' && !initialPins);
  const [selectedAreaId, setSelectedAreaId] = useState<number | 'all'>('all');
  const [selectedProperty, setSelectedProperty] = useState<PropertyMapPin | null>(null);
  const [selectedProjectGroup, setSelectedProjectGroup] = useState<{
    id: number;
    name: string;
    slug: string;
    latitude: number;
    longitude: number;
    units: PropertyMapPin[];
  } | null>(null);

  useEffect(() => {
    if (mode !== 'showcase') return;
    let active = true;

    const loadPins = async () => {
      if (!initialPins) {
        setLoadingPins(true);
      }
      const fetched = await getPublicMapPins();
      if (active) {
        setPins(fetched);
        setLoadingPins(false);
      }
    };

    void loadPins();
    return () => {
      active = false;
    };
  }, [mode, initialPins]);

  const areas = useMemo(() => {
    const map = new globalThis.Map<number, { id: number; name_ar: string; count: number }>();
    for (const pin of pins) {
      if (!pin.area) continue;
      const existing = map.get(pin.area.id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(pin.area.id, { id: pin.area.id, name_ar: pin.area.name_ar, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [pins]);

  const filteredPins = useMemo(() => {
    if (selectedAreaId === 'all') return pins;
    return pins.filter((pin) => pin.area?.id === selectedAreaId);
  }, [pins, selectedAreaId]);

  const { projectGroups, standalonePins } = useMemo(() => {
    const groupsMap = new globalThis.Map<
      number,
      {
        id: number;
        name: string;
        slug: string;
        latitude: number;
        longitude: number;
        units: PropertyMapPin[];
      }
    >();
    const standalone: PropertyMapPin[] = [];

    for (const pin of filteredPins) {
      if (pin.project?.id) {
        const existing = groupsMap.get(pin.project.id);
        if (existing) {
          existing.units.push(pin);
        } else {
          groupsMap.set(pin.project.id, {
            id: pin.project.id,
            name: pin.project.name,
            slug: pin.project.slug,
            latitude: pin.project.latitude ?? pin.latitude,
            longitude: pin.project.longitude ?? pin.longitude,
            units: [pin],
          });
        }
      } else {
        standalone.push(pin);
      }
    }

    return {
      projectGroups: Array.from(groupsMap.values()),
      standalonePins: standalone,
    };
  }, [filteredPins]);

  const pickerPosition: [number, number] | null =
    latitude !== null &&
    longitude !== null &&
    !Number.isNaN(Number(latitude)) &&
    !Number.isNaN(Number(longitude))
      ? [Number(latitude), Number(longitude)]
      : null;

  const initialCenter = pickerPosition ?? SOHAG_CENTER;
  const initialZoom = pickerPosition ? 14 : SOHAG_DEFAULT_ZOOM;
  const resolvedHeight = heightClassName ?? (mode === 'picker' ? 'h-[360px]' : 'h-[480px]');
  const isInteractivePicker = mode === 'picker' && !readOnly && Boolean(onChange);

  const flyToLocation = useCallback((lat: number, lng: number, zoom: number) => {
    mapRef.current?.flyTo({
      center: [lng, lat],
      zoom,
      duration: 750,
    });
  }, []);

  const handleApplyCoords = useCallback(() => {
    if (!onChange) return;
    const parsed = parseCoordinatesInput(coordsInput);
    if (!parsed) {
      setPickerError('أدخل إحداثيات صحيحة (مثال: 26.5569, 31.6948) أو الصق رابط خرائط جوجل.');
      return;
    }
    const [lat, lng] = parsed;
    setPickerError(null);
    setActiveJumpId(null);
    onChange(lat, lng);
    flyToLocation(lat, lng, 16);
    setCoordsInput(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
  }, [coordsInput, flyToLocation, onChange]);

  const handleUseMyLocation = useCallback(() => {
    if (!onChange) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPickerError('المتصفح الحالي لا يدعم تحديد الموقع الجغرافي.');
      return;
    }

    setPickerError(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7));
        const lng = Number(pos.coords.longitude.toFixed(7));
        setActiveJumpId(null);
        onChange(lat, lng);
        flyToLocation(lat, lng, 16);
        setCoordsInput(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
        setIsLocating(false);
      },
      (err) => {
        setPickerError(
          err.code === err.PERMISSION_DENIED
            ? 'يرجى السماح للمتصفح بالوصول إلى موقعك الحالي من إعدادات الأذونات.'
            : 'تعذر تحديد موقعك الحالي. يمكنك الضغط على الخريطة أو إدخال الإحداثيات يدويًا.'
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [flyToLocation, onChange]);

  const fitPinsBounds = useCallback((pinsToFit: PropertyMapPin[]) => {
    const map = mapRef.current;
    if (!map || pinsToFit.length === 0) return;

    if (pinsToFit.length === 1) {
      map.flyTo({
        center: [pinsToFit[0].longitude, pinsToFit[0].latitude],
        zoom: 13.5,
        duration: 750,
      });
      return;
    }

    let minLng = pinsToFit[0].longitude;
    let maxLng = pinsToFit[0].longitude;
    let minLat = pinsToFit[0].latitude;
    let maxLat = pinsToFit[0].latitude;

    for (const pin of pinsToFit) {
      if (pin.longitude < minLng) minLng = pin.longitude;
      if (pin.longitude > maxLng) maxLng = pin.longitude;
      if (pin.latitude < minLat) minLat = pin.latitude;
      if (pin.latitude > maxLat) maxLat = pin.latitude;
    }

    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      {
        padding: { top: 64, bottom: 96, left: 48, right: 48 },
        maxZoom: 14,
        duration: 750,
      }
    );
  }, []);

  useEffect(() => {
    if (mode !== 'showcase' || filteredPins.length === 0) return;
    fitPinsBounds(filteredPins);
  }, [mode, filteredPins, fitPinsBounds]);

  const handleMapClick = (event: MapLayerMouseEvent) => {
    if (isInteractivePicker && onChange) {
      const lat = Number(event.lngLat.lat.toFixed(7));
      const lng = Number(event.lngLat.lng.toFixed(7));
      onChange(lat, lng);
      return;
    }

    if (mode === 'showcase') {
      setSelectedProperty(null);
    }
  };

  const selectedImageUrl = selectedProperty?.primary_image_url
    ? resolveRuntimeUrl(selectedProperty.primary_image_url)
    : null;

  return (
    <div dir="rtl" className={`residenza-map-container space-y-3 ${className}`}>
      {isInteractivePicker && (
        <div className="space-y-2.5 rounded-2xl border border-[#CEB38F]/40 bg-[#FAF7F2] px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#403E3D]">انتقال سريع:</span>
              {SOHAG_QUICK_JUMPS.map((jump) => {
                const isActive = activeJumpId === jump.id;
                return (
                  <button
                    key={jump.id}
                    type="button"
                    onClick={() => {
                      setActiveJumpId(jump.id);
                      setPickerError(null);
                      flyToLocation(jump.lat, jump.lng, jump.zoom);
                    }}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      isActive
                        ? 'border-[#9F7753] bg-[#9F7753] text-[#FAF7F2]'
                        : 'border-[#CEB38F]/60 bg-white text-[#403E3D] hover:border-[#9F7753] hover:bg-[#F3EAD8]'
                    }`}
                  >
                    {jump.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={isLocating}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#9F7753]/50 bg-white px-3 py-1 text-xs font-bold text-[#9F7753] transition hover:bg-[#9F7753] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-3.5 w-3.5"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                </svg>
                <span>{isLocating ? 'جاري تحديد موقعك...' : 'موقعي الحالي'}</span>
              </button>

              {pickerPosition && onChange && (
                <button
                  type="button"
                  onClick={() => {
                    setCoordsInput('');
                    setPickerError(null);
                    onChange(null, null);
                  }}
                  className="cursor-pointer rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  مسح الموقع
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#CEB38F]/25 pt-2.5 sm:flex-row sm:items-center">
            <label
              htmlFor="picker-coords-input"
              className="shrink-0 text-xs font-bold text-[#403E3D]"
            >
              أو أدخل الإحداثيات / رابط جوجل:
            </label>
            <div className="flex flex-1 items-center gap-2">
              <input
                id="picker-coords-input"
                type="text"
                dir="ltr"
                value={coordsInput}
                onChange={(e) => {
                  setCoordsInput(e.target.value);
                  if (pickerError) setPickerError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyCoords();
                  }
                }}
                placeholder="26.5569, 31.6948 أو رابط Google Maps"
                className="w-full rounded-full border border-[#CEB38F]/60 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#403E3D] placeholder:text-[#7D7772] focus:border-[#9F7753] focus:outline-none tabular-nums-west"
              />
              <button
                type="button"
                onClick={handleApplyCoords}
                className="shrink-0 cursor-pointer rounded-full bg-[#403E3D] px-4 py-1.5 text-xs font-bold text-[#FAF7F2] transition hover:bg-[#9F7753]"
              >
                تطبيق
              </button>
            </div>
          </div>

          {pickerError && (
            <p role="alert" className="text-xs font-semibold text-rose-700">
              {pickerError}
            </p>
          )}
        </div>
      )}

      {mode === 'showcase' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CEB38F]/40 bg-[#FAF7F2] px-4 py-3">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap">
            <button
              type="button"
              onClick={() => {
                setSelectedAreaId('all');
                setSelectedProperty(null);
                flyToLocation(SOHAG_CENTER[0], SOHAG_CENTER[1], SOHAG_DEFAULT_ZOOM);
              }}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                selectedAreaId === 'all'
                  ? 'border-[#CEB38F] bg-[#403E3D] text-[#FAF7F2]'
                  : 'border-[#CEB38F]/50 bg-white text-[#403E3D] hover:bg-[#F3EAD8]'
              }`}
            >
              الكل ({pins.length})
            </button>
            {areas.map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => {
                  setSelectedAreaId(area.id);
                  setSelectedProperty(null);
                  const firstInArea = pins.find((p) => p.area?.id === area.id);
                  if (firstInArea) {
                    flyToLocation(firstInArea.latitude, firstInArea.longitude, 13);
                  }
                }}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedAreaId === area.id
                    ? 'border-[#CEB38F] bg-[#9F7753] text-[#FAF7F2]'
                    : 'border-[#CEB38F]/50 bg-white text-[#403E3D] hover:bg-[#F3EAD8]'
                }`}
              >
                {area.name_ar} ({area.count})
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-[#5C5855]">
            {loadingPins ? 'جاري تحديث الخريطة...' : `${filteredPins.length} عقار على الخريطة`}
          </div>
        </div>
      )}

      {/* Map Frame Container */}
      <div
        ref={mapContainerRef}
        className={`relative w-full overflow-hidden rounded-3xl border border-[#CEB38F]/35 bg-[#FAF7F2] shadow-ambient ${resolvedHeight}`}
      >
        {!webGLSupported || webglLost ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EAD8] text-[#9F7753]">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-6 w-6"
              >
                <path d="M12 9v4m0 4h.01" />
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              </svg>
            </span>
            <h3 className="text-base font-extrabold text-[#403E3D]">
              تعذر تشغيل الخريطة التفاعلية على هذا المتصفح
            </h3>
            <p className="max-w-md text-xs leading-relaxed text-[#5C5855]">
              يرجى تفعيل تسريع الرسوميات Hardware Acceleration في إعدادات المتصفح لعرض الخريطة التفاعلية
            </p>
            {mode === 'showcase' && (
              <Link
                href="/properties"
                className="mt-1 rounded-full bg-[#9F7753] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346]"
              >
                تصفح جميع العقارات في القائمة ←
              </Link>
            )}
          </div>
        ) : (
        <div className="relative z-0 h-full w-full">
        <Map
          ref={mapRef}
          initialViewState={{
            latitude: initialCenter[0],
            longitude: initialCenter[1],
            zoom: initialZoom,
            pitch: 0,
            bearing: 0,
          }}
          mapStyle={MAP_STYLES[mapTheme]}
          maxZoom={18}
          scrollZoom={mode === 'showcase'}
          onLoad={(event) => {
            try {
              event.target.resize();
              const canvas = event.target.getCanvas();
              canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setWebglLost(true);
              });
              canvas.addEventListener('webglcontextrestored', () => {
                setWebglLost(false);
                event.target.resize();
              });
            } catch {
              // Ignore listener errors
            }
            if (mode === 'showcase' && filteredPins.length > 0) {
              fitPinsBounds(filteredPins);
            }
          }}
          onError={(event) => {
            const msg = event?.error?.message || '';
            if (msg.toLowerCase().includes('webgl')) {
              setWebGLSupported(false);
            } else {
              console.warn('MapLibre non-fatal error:', msg);
            }
          }}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          <NavigationControl position="bottom-left" showCompass={false} />

          {/* Picker Mode Bespoke SVG Teardrop Pin */}
          {mode === 'picker' && pickerPosition && (
            <Marker
              latitude={pickerPosition[0]}
              longitude={pickerPosition[1]}
              anchor="bottom"
              draggable={isInteractivePicker}
              onDragEnd={(event) => {
                if (!isInteractivePicker || !onChange) return;
                onChange(
                  Number(event.lngLat.lat.toFixed(7)),
                  Number(event.lngLat.lng.toFixed(7))
                );
              }}
            >
              <div className="flex flex-col items-center drop-shadow-lg" title={pinLabel}>
                <svg
                  width="36"
                  height="44"
                  viewBox="0 0 36 44"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-label={pinLabel}
                >
                  <path
                    d="M18 0C8.05887 0 0 8.05887 0 18C0 29.25 18 44 18 44C18 44 36 29.25 36 18C36 8.05887 27.9411 0 18 0Z"
                    fill="#9F7753"
                  />
                  <circle cx="18" cy="17.5" r="7" fill="#FAF7F2" />
                </svg>
              </div>
            </Marker>
          )}

          {/* Showcase Mode: Grouped Project Pins (Minimalist Luxury Charcoal + Gold Badge) */}
          {mode === 'showcase' &&
            projectGroups.map((group) => {
              const isSelected = selectedProjectGroup?.id === group.id;
              return (
                <Marker
                  key={`project-${group.id}`}
                  latitude={group.latitude}
                  longitude={group.longitude}
                  anchor="bottom"
                  style={{ zIndex: isSelected ? 20 : 10 }}
                  onClick={(e) => {
                    e.originalEvent.stopPropagation();
                    setSelectedProperty(null);
                    setSelectedProjectGroup(group);
                    flyToLocation(group.latitude, group.longitude, 14);
                  }}
                >
                  <div
                    className={`flex cursor-pointer flex-col items-center transition-transform duration-200 ${
                      isSelected ? 'z-20 scale-105' : 'z-10 hover:z-20 hover:scale-105'
                    }`}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-full border bg-[#1A1A1A]/95 py-1 ps-2.5 pe-1 text-[11px] font-bold leading-none text-[#FAF7F2] shadow-[0_4px_14px_rgba(0,0,0,0.28)] backdrop-blur-sm transition-colors duration-200 ${
                        isSelected
                          ? 'border-[#B08D57] ring-2 ring-[#B08D57]/40'
                          : 'border-white/20 hover:border-[#B08D57]/70'
                      }`}
                    >
                      <Building2
                        className="h-3 w-3 shrink-0 text-[#B08D57]"
                        aria-hidden="true"
                      />
                      <span className="max-w-[140px] truncate">{group.name}</span>
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B08D57] px-1.5 text-[10px] font-black text-white tabular-nums-west">
                        {group.units.length}
                      </span>
                    </div>
                    <div
                      className={`h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent ${
                        isSelected ? 'border-t-[#B08D57]' : 'border-t-[#1A1A1A]/95'
                      }`}
                    />
                  </div>
                </Marker>
              );
            })}

          {/* Showcase Mode: Standalone Unit Pins (Crisp Ivory/White Price Pills) */}
          {mode === 'showcase' &&
            standalonePins.map((pin) => {
              const isSelected = selectedProperty?.id === pin.id;
              const priceLabel = formatCompactPinPrice(pin.price_egp, pin.transaction_type);

              return (
                <Marker
                  key={pin.id}
                  latitude={pin.latitude}
                  longitude={pin.longitude}
                  anchor="bottom"
                  style={{ zIndex: isSelected ? 20 : 10 }}
                  onClick={(e) => {
                    e.originalEvent.stopPropagation();
                    setSelectedProjectGroup(null);
                    setSelectedProperty(pin);
                    flyToLocation(pin.latitude, pin.longitude, 13.5);
                  }}
                >
                  <div
                    className={`flex cursor-pointer flex-col items-center transition-transform duration-200 ${
                      isSelected ? 'z-20 scale-105' : 'z-10 hover:z-20 hover:scale-105'
                    }`}
                  >
                    {/* Compact Ivory Price Pill */}
                    <div
                      dir="ltr"
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold leading-tight tracking-tight shadow-md transition-colors duration-200 tabular-nums-west ${
                        isSelected
                          ? 'border border-white bg-[#B08D57] text-white ring-2 ring-[#B08D57]/35'
                          : 'border border-[#CEB38F] bg-[#FAF7F2]/95 text-[#1A1A1A] hover:border-[#B08D57] hover:bg-white'
                      }`}
                    >
                      {priceLabel}
                    </div>

                    {/* Tiny Downward Pointer Triangle */}
                    <div
                      className={`h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent transition-colors duration-200 ${
                        isSelected ? 'border-t-[#B08D57]' : 'border-t-[#FAF7F2]/95'
                      }`}
                    />
                  </div>
                </Marker>
              );
            })}
        </Map>
        </div>
        )}

        {/* Subtle Inner Vignette */}
        <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-black/5" />

        {/* 3-Mode Satellite / Streets / Dark Switcher (Top-Left visually in RTL) */}
        <div className="absolute end-3 top-3 z-20 flex items-center gap-0.5 rounded-full border border-[#CEB38F]/50 bg-white/95 p-1 shadow-md backdrop-blur-md">
          {(
            [
              { id: 'satellite', label: 'قمر صناعي' },
              { id: 'streets', label: 'شوارع وأحياء' },
              { id: 'dark', label: 'ليلي' },
            ] as const
          ).map((item) => {
            const active = mapTheme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMapTheme(item.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? item.id === 'dark'
                      ? 'bg-[#9F7753] text-white'
                      : 'bg-[#403E3D] text-[#FAF7F2]'
                    : 'text-[#5C5855] hover:text-[#403E3D]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Side/Bottom-Docked Project Units Drawer (Grouped Pin Click) */}
        {mode === 'showcase' && selectedProjectGroup && (
          <div className="motion-sheet-up absolute inset-x-3 bottom-3 z-50 rounded-2xl border border-[#CEB38F]/60 bg-white/98 p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:start-4 sm:bottom-4 sm:w-[390px]">
            <div className="flex items-start justify-between gap-3 border-b border-[#EFE7DA] pb-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1A1A1A] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FAF7F2] tabular-nums-west">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                    {selectedProjectGroup.units.length} وحدة متاحة
                  </span>
                  <Link
                    href={`/projects/${selectedProjectGroup.slug}`}
                    className="text-[11px] font-bold text-[#9F7753] transition hover:text-[#7D5B3C] hover:underline"
                  >
                    صفحة المشروع ←
                  </Link>
                </div>
                <h4 className="truncate text-sm font-black leading-snug text-[#1A1A1A]">
                  {selectedProjectGroup.name}
                </h4>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProjectGroup(null)}
                aria-label="إغلاق قائمة وحدات المشروع"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-[#403E3D] transition hover:bg-[#1A1A1A] hover:text-white focus-visible:outline-2 focus-visible:outline-[#B08D57]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pe-1">
              {selectedProjectGroup.units.map((unit) => (
                <Link
                  key={unit.id}
                  href={`/properties/${unit.slug}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EFE7DA] bg-[#FAF7F2]/80 px-3.5 py-2.5 transition hover:border-[#B08D57] hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#2B2B2B]">
                      {unit.title_ar}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#5C5855] tabular-nums-west">
                      {unit.area_sqm ? `${unit.area_sqm} م²` : ''}
                      {unit.price_per_sqm
                        ? `${unit.area_sqm ? ' • ' : ''}${formatPriceEgp(unit.price_per_sqm)} / م²`
                        : ''}
                    </p>
                  </div>

                  <span className="shrink-0 text-xs font-black text-[#9F7753] tabular-nums-west">
                    {unit.price_egp !== null ? formatPriceEgp(unit.price_egp) : 'تواصل'}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Sleek Floating Horizontal Preview Card */}
        {mode === 'showcase' && selectedProperty && (
          <div className="motion-sheet-up absolute inset-x-4 bottom-4 z-50 rounded-2xl border border-[#CEB38F]/30 bg-white/95 p-3 shadow-ambient-lg backdrop-blur-md sm:inset-x-auto sm:start-4 sm:w-[400px]">
            <div className="flex items-center gap-3">
              {/* Thumbnail */}
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F3EAD8]">
                {selectedImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedImageUrl}
                    alt={selectedProperty.title_ar}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#9F7753]">
                    ريزيدنزا
                  </div>
                )}
              </div>

              {/* Compact Details Stack */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-1 text-sm font-extrabold text-[#403E3D]">
                    {selectedProperty.title_ar}
                  </h4>
                  <button
                    type="button"
                    aria-label="إغلاق المعاينة"
                    onClick={() => setSelectedProperty(null)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-xs font-bold text-[#5C5855] transition hover:bg-[#403E3D] hover:text-white focus-visible:outline-2 focus-visible:outline-[#9F7753] sm:h-7 sm:w-7"
                  >
                    ×
                  </button>
                </div>

                <p className="line-clamp-1 text-xs text-[#5C5855]">
                  {selectedProperty.area?.name_ar || 'محافظة سوهاج'}
                </p>

                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedProperty.is_platform_managed && (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#403E3D] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FAF7F2]">
                      <span>{selectedProperty.publisher_name || 'إدارة منصة RESIDENZA'}</span>
                      <span className="text-[#CEB38F]">✔</span>
                    </span>
                  )}
                  {selectedProperty.category?.name_ar && (
                    <span className="whitespace-nowrap rounded-full bg-[#403E3D] px-2.5 py-0.5 text-[10px] font-bold text-[#FAF7F2]">
                      {selectedProperty.category.name_ar}
                    </span>
                  )}
                  {selectedProperty.transaction_type === 'sale' && (
                    <span className="whitespace-nowrap rounded-full bg-[#F3EAD8] px-2.5 py-0.5 text-[10px] font-bold text-[#9F7753]">
                      {selectedProperty.payment_option === 'installments'
                        ? selectedProperty.installment_years
                          ? `تقسيط حتى ${selectedProperty.installment_years} سنوات`
                          : 'تقسيط'
                        : selectedProperty.payment_option === 'both'
                          ? 'كاش أو تقسيط'
                          : 'كاش'}
                    </span>
                  )}
                </div>

                {selectedProperty.payment_option === 'installments' &&
                  selectedProperty.down_payment_egp !== null &&
                  selectedProperty.down_payment_egp !== undefined && (
                    <p className="tabular-nums-west text-[11px] font-bold text-[#5C5855]">
                      مقدم {formatPriceEgp(selectedProperty.down_payment_egp)}
                    </p>
                  )}

                <div className="flex items-center justify-between gap-2 pt-1.5">
                  <span className="tabular-nums-west text-sm font-black text-[#9F7753]">
                    {selectedProperty.price_egp !== null
                      ? formatPriceEgp(selectedProperty.price_egp)
                      : 'السعر عند التواصل'}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <FavoriteToggleButton
                      variant="compact"
                      item={{
                        id: selectedProperty.id,
                        slug: selectedProperty.slug,
                        title_ar: selectedProperty.title_ar,
                        price_egp: selectedProperty.price_egp,
                        area_name: selectedProperty.area?.name_ar || 'محافظة سوهاج',
                        area_sqm: selectedProperty.area_sqm,
                        thumbnail_url: selectedImageUrl,
                        transaction_type: selectedProperty.transaction_type,
                        reference_code: selectedProperty.reference_code,
                      }}
                    />

                    <CompareToggleButton
                      variant="compact"
                      item={{
                        id: selectedProperty.id,
                        slug: selectedProperty.slug,
                        title_ar: selectedProperty.title_ar,
                        price_egp: selectedProperty.price_egp,
                        area_name: selectedProperty.area?.name_ar || 'محافظة سوهاج',
                        thumbnail_url: selectedImageUrl,
                        transaction_type: selectedProperty.transaction_type,
                      }}
                    />

                    <Link
                      href={`/properties/${selectedProperty.slug}`}
                      className="shrink-0 rounded-full bg-[#403E3D] px-3.5 py-1.5 text-xs font-bold !text-[#FAF7F2] transition hover:bg-[#9F7753]"
                    >
                      التفاصيل ←
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === 'showcase' && !loadingPins && filteredPins.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#FAF7F2]/75 p-6 text-center backdrop-blur-[2px]">
            <div className="max-w-sm rounded-2xl border border-[#CEB38F]/50 bg-white px-6 py-5 shadow-ambient">
              <p className="text-sm font-bold text-[#403E3D]">
                لا توجد عقارات محددة على الخريطة في هذا النطاق حاليًا
              </p>
              <p className="mt-1 text-xs text-[#5C5855]">
                اختر منطقة أخرى أو تصفح جميع العقارات المتاحة في سوهاج.
              </p>
            </div>
          </div>
        )}
      </div>

      {isInteractivePicker && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5855]">
          <span>
            اضغط على الخريطة أو اسحب الدبوس لتحديد الموقع الدقيق للعقار (اختياري).
          </span>
          {pickerPosition && (
            <span className="tabular-nums-west rounded-full bg-[#F3EAD8] px-3 py-1 font-semibold text-[#403E3D]">
              {pickerPosition[0].toFixed(5)}, {pickerPosition[1].toFixed(5)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
