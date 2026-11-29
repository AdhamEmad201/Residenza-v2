'use client';

import 'leaflet/dist/leaflet.css';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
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

function formatCompactPinPrice(price: number | null, txType: string): string {
  if (price === null || Number.isNaN(price) || price <= 0) {
    return txType === 'rent' ? 'إيجار' : 'للبيع';
  }
  if (price >= 1_000_000) {
    const millions = price / 1_000_000;
    const formatted = millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1);
    return `${formatted} م`;
  }
  if (price >= 1_000) {
    return `${Math.round(price / 1_000)} أ`;
  }
  return `${Math.round(price)}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createLuxuryPinIcon(label: string, variant: 'charcoal' | 'bronze' = 'charcoal'): L.DivIcon {
  const bg = variant === 'bronze' ? '#9F7753' : '#403E3D';
  const safeLabel = escapeHtml(label);

  return L.divIcon({
    className: 'residenza-div-icon',
    html: `
      <div class="residenza-pin-pill" style="
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 5px 11px;
        border-radius: 9999px;
        background: ${bg};
        color: #FAF7F2;
        border: 1.5px solid #CEB38F;
        font-family: var(--font-cairo), system-ui, sans-serif;
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
        transform: translate(-50%, -100%);
        cursor: pointer;
      ">
        <span style="width:6px;height:6px;border-radius:9999px;background:#CEB38F;display:inline-block;"></span>
        <span>${safeLabel}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -34],
  });
}

function MapViewportController({
  target,
}: {
  target: { lat: number; lng: number; zoom: number; nonce: number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.flyTo([target.lat, target.lng], target.zoom, { duration: 0.75 });
  }, [map, target]);

  return null;
}

function PickerClickHandler({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(event) {
      const lat = Number(event.latlng.lat.toFixed(7));
      const lng = Number(event.latlng.lng.toFixed(7));
      onSelect(lat, lng);
    },
  });

  return null;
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
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [activeJumpId, setActiveJumpId] = useState<string | null>(null);

  // Showcase state
  const [pins, setPins] = useState<PropertyMapPin[]>(initialPins ?? []);
  const [loadingPins, setLoadingPins] = useState<boolean>(mode === 'showcase' && !initialPins);
  const [selectedAreaId, setSelectedAreaId] = useState<number | 'all'>('all');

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
    const map = new Map<number, { id: number; name_ar: string; count: number }>();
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

  const initialCenter: [number, number] = pickerPosition ?? SOHAG_CENTER;
  const initialZoom = pickerPosition ? 14 : SOHAG_DEFAULT_ZOOM;
  const resolvedHeight = heightClassName ?? (mode === 'picker' ? 'h-[360px]' : 'h-[480px]');

  const isInteractivePicker = mode === 'picker' && !readOnly && Boolean(onChange);
  const pickerIcon = useMemo(() => createLuxuryPinIcon(pinLabel, 'bronze'), [pinLabel]);

  const handleQuickJump = (jumpId: string, lat: number, lng: number, zoom: number) => {
    setActiveJumpId(jumpId);
    setFlyTarget({ lat, lng, zoom, nonce: Date.now() });
  };

  return (
    <div
      dir="rtl"
      className={`residenza-map-container space-y-3 ${className}`}
    >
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
                  onClick={() => handleQuickJump(jump.id, jump.lat, jump.lng, jump.zoom)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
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
              className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              مسح الموقع
            </button>
          )}
        </div>
      )}

      {mode === 'showcase' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CEB38F]/40 bg-[#FAF7F2] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAreaId('all');
                setFlyTarget({
                  lat: SOHAG_CENTER[0],
                  lng: SOHAG_CENTER[1],
                  zoom: SOHAG_DEFAULT_ZOOM,
                  nonce: Date.now(),
                });
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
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
                  const firstInArea = pins.find((p) => p.area?.id === area.id);
                  if (firstInArea) {
                    setFlyTarget({
                      lat: firstInArea.latitude,
                      lng: firstInArea.longitude,
                      zoom: 13,
                      nonce: Date.now(),
                    });
                  }
                }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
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

      <div className="relative overflow-hidden rounded-2xl border border-[#CEB38F]/50 bg-[#F3EAD8]/40 shadow-ambient">
        <MapContainer
          center={initialCenter}
          zoom={initialZoom}
          scrollWheelZoom={mode === 'showcase'}
          className={`z-0 w-full ${resolvedHeight}`}
        >
          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          />

          <MapViewportController target={flyTarget} />

          {isInteractivePicker && onChange && (
            <PickerClickHandler
              onSelect={(lat, lng) => onChange(lat, lng)}
            />
          )}

          {mode === 'picker' && pickerPosition && (
            <Marker
              position={pickerPosition}
              icon={pickerIcon}
              draggable={isInteractivePicker}
              eventHandlers={{
                dragend(event) {
                  if (!isInteractivePicker || !onChange) return;
                  const marker = event.target as L.Marker;
                  const pos = marker.getLatLng();
                  onChange(Number(pos.lat.toFixed(7)), Number(pos.lng.toFixed(7)));
                },
              }}
            />
          )}

          {mode === 'showcase' &&
            filteredPins.map((pin) => {
              const priceLabel = formatCompactPinPrice(pin.price_egp, pin.transaction_type);
              const icon = createLuxuryPinIcon(
                priceLabel,
                pin.transaction_type === 'rent' ? 'bronze' : 'charcoal'
              );
              const imageUrl = pin.primary_image_url
                ? resolveRuntimeUrl(pin.primary_image_url)
                : null;

              return (
                <Marker
                  key={pin.id}
                  position={[pin.latitude, pin.longitude]}
                  icon={icon}
                >
                  <Popup className="residenza-luxury-popup" closeButton>
                    <div dir="rtl" className="overflow-hidden rounded-2xl bg-white text-start shadow-ambient">
                      <div className="relative h-32 w-full bg-[#F3EAD8]">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={pin.title_ar}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[#7D7772]">
                            ريزيدنزا العقارية
                          </div>
                        )}
                        {pin.category?.name_ar && (
                          <span className="absolute end-2.5 top-2.5 rounded-full border border-[#CEB38F]/60 bg-[#403E3D]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#FAF7F2]">
                            {pin.category.name_ar}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2 p-3.5">
                        <h4 className="line-clamp-1 text-sm font-bold text-[#403E3D]">
                          {pin.title_ar}
                        </h4>

                        {pin.area?.name_ar && (
                          <p className="text-xs font-medium text-[#5C5855]">
                            {pin.area.name_ar}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="tabular-nums-west text-sm font-extrabold text-[#9F7753]">
                            {pin.price_egp !== null
                              ? formatPriceEgp(pin.price_egp)
                              : 'السعر عند التواصل'}
                          </span>

                          <Link
                            href={`/properties/${pin.slug}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#403E3D] px-2.5 py-1.5 text-[11px] font-bold text-[#FAF7F2] transition hover:bg-[#9F7753]"
                          >
                            عرض التفاصيل ←
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
        </MapContainer>

        {mode === 'showcase' && !loadingPins && filteredPins.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center bg-[#FAF7F2]/75 p-6 text-center backdrop-blur-[2px]">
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
