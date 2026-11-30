'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Map, {
  Marker,
  NavigationControl,
  type MapLayerMouseEvent,
  type MapRef,
} from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import { getPublicMapPins } from '@/lib/api/public';
import { resolveRuntimeUrl } from '@/lib/api/client';
import { formatPriceEgp } from '@/lib/utils/format';
import type { PropertyMapPin } from '@/types/api';
import {
  SOHAG_CENTER,
  SOHAG_DEFAULT_ZOOM,
  SOHAG_QUICK_JUMPS,
  type SohagLuxuryMapProps,
} from './SohagLuxuryMap';

type MapThemeMode = '3d' | 'satellite' | 'dark';

const ARCHITECTURAL_3D_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-architectural-base': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Tiles &copy; Esri | 3D &copy; OpenFreeMap',
    },
    'openfreemap-buildings': {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
  },
  layers: [
    {
      id: 'esri-architectural-base-layer',
      type: 'raster',
      source: 'esri-architectural-base',
      paint: {
        'raster-saturation': -0.55,
        'raster-brightness-min': 0.06,
        'raster-contrast': 0.04,
      },
    },
    {
      id: 'openfreemap-buildings-3d',
      type: 'fill-extrusion',
      source: 'openfreemap-buildings',
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        'fill-extrusion-color': '#E5DDD0',
        'fill-extrusion-opacity': 0.85,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      },
    },
  ],
};

const SATELLITE_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: 'Tiles &copy; Esri',
    },
    'esri-labels-overlay': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    {
      id: 'esri-world-imagery-layer',
      type: 'raster',
      source: 'esri-world-imagery',
    },
    {
      id: 'esri-labels-overlay-layer',
      type: 'raster',
      source: 'esri-labels-overlay',
      paint: {
        'raster-opacity': 0.78,
      },
    },
  ],
};

const DARK_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-street-dark': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri',
    },
  },
  layers: [
    {
      id: 'esri-street-dark-layer',
      type: 'raster',
      source: 'esri-street-dark',
      paint: {
        'raster-saturation': -0.82,
        'raster-brightness-max': 0.36,
        'raster-contrast': 0.35,
      },
    },
  ],
};

const MAP_STYLES: Record<MapThemeMode, StyleSpecification> = {
  '3d': ARCHITECTURAL_3D_STYLE,
  satellite: SATELLITE_MAP_STYLE,
  dark: DARK_MAP_STYLE,
};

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
  const [mapTheme, setMapTheme] = useState<MapThemeMode>('3d');
  const [activeJumpId, setActiveJumpId] = useState<string | null>(null);

  // Showcase state
  const [pins, setPins] = useState<PropertyMapPin[]>(initialPins ?? []);
  const [loadingPins, setLoadingPins] = useState<boolean>(mode === 'showcase' && !initialPins);
  const [selectedAreaId, setSelectedAreaId] = useState<number | 'all'>('all');
  const [selectedProperty, setSelectedProperty] = useState<PropertyMapPin | null>(null);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const currentZoom = map.getZoom();
    const shouldTilt = mapTheme === '3d' && currentZoom >= 13;
    map.easeTo({
      pitch: shouldTilt ? 35 : 0,
      bearing: shouldTilt ? -12 : 0,
      duration: 550,
    });
  }, [mapTheme]);

  const sync3DPitchWithZoom = useCallback(() => {
    if (mapTheme !== '3d') return;
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();
    const currentPitch = map.getPitch();
    if (zoom >= 13 && currentPitch < 10) {
      map.easeTo({ pitch: 35, bearing: -12, duration: 450 });
    } else if (zoom < 13 && currentPitch > 5) {
      map.easeTo({ pitch: 0, bearing: 0, duration: 450 });
    }
  }, [mapTheme]);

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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CEB38F]/40 bg-[#FAF7F2] px-3.5 py-2.5">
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

          {pickerPosition && onChange && (
            <button
              type="button"
              onClick={() => onChange(null, null)}
              className="cursor-pointer rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              مسح الموقع
            </button>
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
      <div className={`relative w-full overflow-hidden rounded-3xl border border-[#CEB38F]/35 bg-[#FAF7F2] shadow-ambient ${resolvedHeight}`}>
        <Map
          ref={mapRef}
          initialViewState={{
            latitude: initialCenter[0],
            longitude: initialCenter[1],
            zoom: initialZoom,
            pitch: mapTheme === '3d' && initialZoom >= 13 ? 35 : 0,
            bearing: mapTheme === '3d' && initialZoom >= 13 ? -12 : 0,
          }}
          mapStyle={MAP_STYLES[mapTheme]}
          maxZoom={18}
          scrollZoom={mode === 'showcase'}
          onLoad={() => {
            if (mode === 'showcase' && filteredPins.length > 0) {
              fitPinsBounds(filteredPins);
            }
          }}
          onZoomEnd={sync3DPitchWithZoom}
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

          {/* Showcase Mode 2-Part Architectural Price Pins */}
          {mode === 'showcase' &&
            filteredPins.map((pin) => {
              const isSelected = selectedProperty?.id === pin.id;
              const priceLabel = formatCompactPinPrice(pin.price_egp, pin.transaction_type);

              return (
                <Marker
                  key={pin.id}
                  latitude={pin.latitude}
                  longitude={pin.longitude}
                  anchor="bottom"
                  style={{ zIndex: isSelected ? 50 : 10 }}
                  onClick={(e) => {
                    e.originalEvent.stopPropagation();
                    setSelectedProperty(pin);
                    flyToLocation(pin.latitude, pin.longitude, 13.5);
                  }}
                >
                  <div
                    className={`flex cursor-pointer flex-col items-center transition-transform duration-200 ${
                      isSelected ? 'scale-110' : 'hover:scale-105'
                    }`}
                  >
                    {/* Compact Architectural Price Pill */}
                    <div
                      dir="ltr"
                      className={`rounded-full px-3 py-1 text-xs font-extrabold tracking-tight shadow-md transition-colors duration-200 tabular-nums-west ${
                        isSelected
                          ? 'border border-[#FAF7F2] bg-[#9F7753] text-white'
                          : 'border border-[#CEB38F] bg-[#1C1B1A] text-white hover:border-white'
                      }`}
                    >
                      {priceLabel}
                    </div>

                    {/* Tiny Downward Pointer Triangle */}
                    <div
                      className={`h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent transition-colors duration-200 ${
                        isSelected ? 'border-t-[#9F7753]' : 'border-t-[#1C1B1A]'
                      }`}
                    />

                    {/* Glowing Bronze Anchor Dot */}
                    <span className="mt-0.5 h-2.5 w-2.5 rounded-full bg-[#9F7753] ring-4 ring-[#9F7753]/30" />
                  </div>
                </Marker>
              );
            })}
        </Map>

        {/* Subtle Inner Vignette */}
        <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-black/5" />

        {/* 3-Mode Architectural / Satellite / Dark Switcher (Top-Left visually in RTL) */}
        <div className="absolute end-3 top-3 z-20 flex items-center gap-0.5 rounded-full border border-[#CEB38F]/50 bg-white/95 p-1 shadow-md backdrop-blur-md">
          {(
            [
              { id: '3d', label: 'معماري 3D' },
              { id: 'satellite', label: 'قمر صناعي' },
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

        {/* Sleek Floating Horizontal Preview Card */}
        {mode === 'showcase' && selectedProperty && (
          <div className="absolute inset-x-4 bottom-4 z-30 rounded-2xl border border-[#CEB38F]/30 bg-white/95 p-3 shadow-ambient-lg backdrop-blur-md transition-all duration-200 sm:inset-x-auto sm:start-4 sm:w-[400px]">
            <div className="flex items-center gap-3">
              {/* Thumbnail */}
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F3EAD8]">
                {selectedImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedImageUrl}
                    alt={selectedProperty.title_ar}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#9F7753]">
                    ريزيدنزا
                  </div>
                )}

                {selectedProperty.category?.name_ar && (
                  <span className="absolute start-1.5 top-1.5 rounded-full bg-[#403E3D]/90 px-2 py-0.5 text-[10px] font-bold text-[#FAF7F2]">
                    {selectedProperty.category.name_ar}
                  </span>
                )}
              </div>

              {/* Compact Details Stack */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-1 text-sm font-extrabold text-[#403E3D]">
                    {selectedProperty.title_ar}
                  </h4>
                  <button
                    type="button"
                    aria-label="إغلاق المعاينة"
                    onClick={() => setSelectedProperty(null)}
                    className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-xs font-bold text-[#5C5855] transition hover:bg-[#403E3D] hover:text-white"
                  >
                    ×
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <p className="line-clamp-1 text-xs text-[#5C5855]">
                    {selectedProperty.area?.name_ar || 'محافظة سوهاج'}
                  </p>
                  {selectedProperty.transaction_type === 'sale' && (
                    <span className="shrink-0 rounded-full bg-[#F3EAD8] px-2 py-0.5 text-[10px] font-bold text-[#9F7753]">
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
