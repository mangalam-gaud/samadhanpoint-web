import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search, RefreshCw, MapPin, X } from 'lucide-react';
import { LanguageCode } from '../types';
import {
  MUMBAI_DEFAULT_CENTER,
  findNearestMumbaiWard,
  searchMumbaiLocationsLocal,
} from '../utils/mumbaiWardsGeo';
import { safeResponseJson } from '../lib/csrf';

export interface ResolvedLocationPayload {
  lat: number;
  lng: number;
  accuracy?: number;
  ward?: string;
  pincode?: string;
  locality?: string;
  streetAddress?: string;
  landmark?: string;
  displayName?: string;
  source: 'GPS' | 'MAP_PIN' | 'SEARCH';
}

interface LocationMinimapProps {
  coordinates: [number, number] | null;
  focusCenter?: [number, number] | null;
  accuracyMeters?: number | null;
  onLocationSelect?: (payload: ResolvedLocationPayload) => void;
  onClear?: () => void;
  activeLang: LanguageCode;
  t: (key: string, lang?: LanguageCode) => string;
  readOnly?: boolean;
  heightClass?: string;
  resolvedLabel?: string;
}

interface SearchOption {
  label: string;
  lat: number;
  lng: number;
  ward?: string;
  pincode?: string;
  locality?: string;
  streetAddress?: string;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'samadhan-map-pin',
    html: `<div style="width:28px;height:36px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 8px rgba(17,17,16,0.28));">
      <svg width="26" height="34" viewBox="0 0 26 34" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M13 1C6.373 1 1 6.373 1 13C1 21.25 13 33 13 33C13 33 25 21.25 25 13C25 6.373 19.627 1 13 1Z" fill="#1e1d1b" stroke="#f6f5f0" stroke-width="2"/>
        <circle cx="13" cy="13" r="4.2" fill="#d4b98c"/>
      </svg>
    </div>`,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
  });
}

export const LocationMinimap: React.FC<LocationMinimapProps> = ({
  coordinates,
  focusCenter,
  accuracyMeters,
  onLocationSelect,
  onClear,
  activeLang,
  t,
  readOnly = false,
  heightClass = 'h-56 sm:h-64',
  resolvedLabel,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);

  const [isLocating, setIsLocating] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [placeLabel, setPlaceLabel] = useState<string>(resolvedLabel || '');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchOption[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const onLocationSelectRef = useRef(onLocationSelect);
  onLocationSelectRef.current = onLocationSelect;

  const reverseGeocodePoint = useCallback(
    async (lat: number, lng: number, source: 'GPS' | 'MAP_PIN' | 'SEARCH', accuracy?: number) => {
      setIsResolving(true);
      setGeoError(null);
      const nearest = findNearestMumbaiWard(lat, lng);

      // Immediate responsive update with nearest ward before network completes
      const quickPayload: ResolvedLocationPayload = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        accuracy,
        ward: nearest.ward,
        pincode: nearest.pincode,
        locality: nearest.locality,
        displayName: `${nearest.shortName}, Mumbai`,
        source,
      };
      setPlaceLabel(quickPayload.displayName || '');
      onLocationSelectRef.current?.(quickPayload);

      try {
        const res = await fetch(
          `/api/geo/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        );
        const json = await safeResponseJson(res, { autoTranslate: false });
        if (json?.success && json.data) {
          const d = json.data;
          const fullPayload: ResolvedLocationPayload = {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            accuracy,
            ward: d.ward || nearest.ward,
            pincode: d.pincode || nearest.pincode,
            locality: d.locality || nearest.locality,
            streetAddress: d.streetAddress || undefined,
            landmark: d.landmark || undefined,
            displayName: d.displayName || quickPayload.displayName,
            source,
          };
          setPlaceLabel(fullPayload.displayName || '');
          onLocationSelectRef.current?.(fullPayload);
        }
      } catch {
        // Quick Mumbai ward fallback already applied
      } finally {
        setIsResolving(false);
      }
    },
    []
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialCenter: [number, number] = coordinates || focusCenter || MUMBAI_DEFAULT_CENTER;
    const initialZoom = coordinates ? 16 : 12;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: !readOnly,
      attributionControl: false,
      dragging: !readOnly,
      scrollWheelZoom: !readOnly,
      doubleClickZoom: !readOnly,
      touchZoom: !readOnly,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);

    if (!readOnly) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        reverseGeocodePoint(e.latlng.lat, e.latlng.lng, 'MAP_PIN');
      });
    }

    mapInstanceRef.current = map;

    // Ensure crisp tile layout inside wizard step transitions
    const resizeTimer = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {
        // ignore
      }
    }, 180);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, [readOnly, reverseGeocodePoint]);

  // Sync pin & accuracy circle when coordinates update
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (coordinates) {
      const [lat, lng] = coordinates;
      if (!markerRef.current) {
        const marker = L.marker([lat, lng], {
          icon: createPinIcon(),
          draggable: !readOnly,
        }).addTo(map);

        if (!readOnly) {
          marker.on('dragend', () => {
            const pos = marker.getLatLng();
            reverseGeocodePoint(pos.lat, pos.lng, 'MAP_PIN');
          });
        }
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }

      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      if (accuracyMeters && accuracyMeters > 0 && accuracyMeters < 2000) {
        accuracyCircleRef.current = L.circle([lat, lng], {
          radius: accuracyMeters,
          color: '#7d6340',
          fillColor: '#d4b98c',
          fillOpacity: 0.16,
          weight: 1,
        }).addTo(map);
      }

      map.flyTo([lat, lng], Math.max(map.getZoom(), 15), { duration: 0.55 });
    } else {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
    }
  }, [coordinates?.[0], coordinates?.[1], accuracyMeters, readOnly, reverseGeocodePoint]);

  // Pan smoothly when user chooses a ward or enters a pincode without an active GPS pin
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusCenter || coordinates) return;
    map.flyTo(focusCenter, 13, { duration: 0.5 });
  }, [focusCenter?.[0], focusCenter?.[1], coordinates]);

  // Debounced location search
  useEffect(() => {
    if (readOnly) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    // Immediate local Mumbai ward matches while network lookup runs
    const localOpts: SearchOption[] = searchMumbaiLocationsLocal(q).map((w) => ({
      label: `${w.shortName}, Mumbai (${w.pincode})`,
      lat: w.lat,
      lng: w.lng,
      ward: w.ward,
      pincode: w.pincode,
      locality: w.locality,
    }));
    if (localOpts.length > 0) {
      setSearchResults(localOpts);
      setShowDropdown(true);
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/geo/search?q=${encodeURIComponent(q)}`);
        const json = await safeResponseJson(res, { autoTranslate: false });
        if (json?.success && Array.isArray(json.results) && json.results.length > 0) {
          setSearchResults(json.results);
          setShowDropdown(true);
        }
      } catch {
        // Keep local results
      } finally {
        setIsSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [searchQuery, readOnly]);

  const handleUseCurrentLocation = () => {
    if (readOnly) return;
    if (!navigator.geolocation) {
      setGeoError(t('Location detection is unavailable on this browser. Tap on the map to place a pin.', activeLang));
      return;
    }

    setIsLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const acc = Math.round(position.coords.accuracy);
        reverseGeocodePoint(lat, lng, 'GPS', acc);
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(t('Location access was denied. Tap anywhere on the map or search your street.', activeLang));
        } else {
          setGeoError(t('Could not detect your current position. Tap on the map to place a pin.', activeLang));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePickSearchOption = (opt: SearchOption) => {
    setShowDropdown(false);
    setSearchQuery('');
    setPlaceLabel(opt.label);
    onLocationSelect?.({
      lat: opt.lat,
      lng: opt.lng,
      ward: opt.ward,
      pincode: opt.pincode,
      locality: opt.locality,
      streetAddress: opt.streetAddress,
      displayName: opt.label,
      source: 'SEARCH',
    });
  };

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <div className="flex flex-col sm:flex-row gap-2">
          {/* Search street or area */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
              placeholder={t('Search street, landmark, or pincode...', activeLang)}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-surface border border-surface-border text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:border-foreground/45"
            />
            {(isSearching || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowDropdown(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={t('Clear', activeLang)}
              >
                {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
              </button>
            )}

            {showDropdown && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-[500] rounded-xl bg-surface border border-surface-border shadow-lg py-1 max-h-52 overflow-y-auto">
                {searchResults.map((opt, idx) => (
                  <button
                    key={`${opt.lat}-${opt.lng}-${idx}`}
                    type="button"
                    onClick={() => handlePickSearchOption(opt)}
                    className="w-full px-3 py-2 text-left text-xs text-foreground hover:bg-surface-hover flex items-start gap-2 cursor-pointer transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c] shrink-0 mt-0.5" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Use current location button */}
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-surface-border bg-surface hover:bg-surface-hover text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          >
            {isLocating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{t('Locating...', activeLang)}</span>
              </>
            ) : (
              <>
                <Crosshair className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                <span>{t('Use current location', activeLang)}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Map Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-surface-border bg-[#efece4] dark:bg-[#191817]">
        <div
          ref={mapContainerRef}
          className={`w-full ${heightClass} z-0`}
        />

        {/* Quiet status strip below/over bottom-left when resolving */}
        {isResolving && (
          <div className="absolute bottom-2.5 left-2.5 z-[400] px-2.5 py-1 rounded-full bg-surface/92 backdrop-blur-sm border border-surface-border text-[11px] text-foreground flex items-center gap-1.5 shadow-xs">
            <RefreshCw className="w-3 h-3 animate-spin text-[#7d6340] dark:text-[#d4b98c]" />
            <span>{t('Finding address...', activeLang)}</span>
          </div>
        )}
      </div>

      {/* Subtle footer line */}
      {!readOnly && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">
            {coordinates
              ? placeLabel || `${coordinates[0].toFixed(4)}, ${coordinates[1].toFixed(4)}`
              : t('Tap anywhere on the map or drag the pin to mark the spot.', activeLang)}
          </span>
          {coordinates && onClear && (
            <button
              type="button"
              onClick={() => {
                setPlaceLabel('');
                onClear();
              }}
              className="text-muted-foreground hover:text-foreground underline underline-offset-2 shrink-0 cursor-pointer"
            >
              {t('Remove pin', activeLang)}
            </button>
          )}
        </div>
      )}

      {geoError && (
        <p className="text-xs text-amber-700 dark:text-amber-300">{geoError}</p>
      )}
    </div>
  );
};
