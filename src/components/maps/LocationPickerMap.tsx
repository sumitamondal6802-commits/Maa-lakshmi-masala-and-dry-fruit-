import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Search } from 'lucide-react';
import {
  GMP_ATTRIBUTION_IDS,
  GMP_MAP_ID,
  GOOGLE_MAPS_API_KEY,
  STORE_HUB_COORDS,
  notifyIfQuotaError,
  type LatLngPoint,
} from './mapsConfig';

interface PlaceSuggestionItem {
  placeId: string;
  mainText: string;
  secondaryText: string;
  prediction: {
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<{
        place: {
          formattedAddress?: string;
          location?: { lat: () => number; lng: () => number };
          addressComponents?: Array<{ longText?: string; types?: string[] }>;
        };
      }>;
    };
  };
}

interface LocationPickerMapProps {
  selectedCoords: LatLngPoint | null;
  onSelectCoords: (
    coords: LatLngPoint,
    resolved?: { formattedAddress?: string; pincode?: string }
  ) => void;
}

function CameraController({ target }: { target: LatLngPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (map && target) {
      map.panTo(target);
      if ((map.getZoom() ?? 12) < 14) {
        map.setZoom(15);
      }
    }
  }, [map, target?.lat, target?.lng]);
  return null;
}

function PlacesSearchBox({
  onPlaceChosen,
}: {
  onPlaceChosen: (
    coords: LatLngPoint,
    formattedAddress?: string,
    pincode?: string
  ) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [queryText, setQueryText] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);

  const ensureToken = useCallback(() => {
    if (!placesLib) return null;
    if (!sessionTokenRef.current) {
      const TokenCtor = (
        placesLib as unknown as { AutocompleteSessionToken?: new () => unknown }
      ).AutocompleteSessionToken;
      if (TokenCtor) {
        sessionTokenRef.current = new TokenCtor();
      }
    }
    return sessionTokenRef.current;
  }, [placesLib]);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (!placesLib || trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        const AutocompleteSuggestion = (
          placesLib as unknown as {
            AutocompleteSuggestion?: {
              fetchAutocompleteSuggestions: (req: Record<string, unknown>) => Promise<{
                suggestions?: Array<{
                  placePrediction?: {
                    placeId: string;
                    mainText?: { text?: string };
                    secondaryText?: { text?: string };
                    toPlace: PlaceSuggestionItem['prediction']['toPlace'];
                  };
                }>;
              }>;
            };
          }
        ).AutocompleteSuggestion;

        if (!AutocompleteSuggestion) return;

        const token = ensureToken();
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: token ?? undefined,
          includedRegionCodes: ['in'],
        });

        const parsed: PlaceSuggestionItem[] = [];
        for (const item of res?.suggestions ?? []) {
          const pred = item.placePrediction;
          if (!pred) continue;
          parsed.push({
            placeId: pred.placeId,
            mainText: pred.mainText?.text || '',
            secondaryText: pred.secondaryText?.text || '',
            prediction: { toPlace: pred.toPlace.bind(pred) },
          });
        }
        setSuggestions(parsed.slice(0, 5));
      } catch (err) {
        notifyIfQuotaError(err);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [queryText, placesLib, ensureToken]);

  const handleSelectSuggestion = async (item: PlaceSuggestionItem) => {
    try {
      const place = item.prediction.toPlace();
      const { place: details } = await place.fetchFields({
        fields: ['formattedAddress', 'location', 'addressComponents'],
      });
      // Reset session token after Place Details completes per Places billing best practice
      sessionTokenRef.current = null;

      if (details?.location) {
        const coords = {
          lat: details.location.lat(),
          lng: details.location.lng(),
        };
        const postalComp = details.addressComponents?.find((c) =>
          c.types?.includes('postal_code')
        );
        onPlaceChosen(coords, details.formattedAddress, postalComp?.longText);
      }
      setQueryText(item.mainText || details?.formattedAddress || '');
      setSuggestions([]);
    } catch (err) {
      notifyIfQuotaError(err);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#6B736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="এলাকা বা রাস্তার নাম খুঁজুন (Google Places)..."
          aria-label="ম্যাপে এলাকা খুঁজুন"
          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
        />
      </div>
      {loading && (
        <p className="text-[11px] text-[#5B635C] mt-1">এলাকা খোঁজা হচ্ছে...</p>
      )}
      {suggestions.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1 bg-white border border-[#D4DBD3] rounded-lg shadow-lg divide-y divide-[#EEF1ED] max-h-48 overflow-y-auto">
          {suggestions.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                onClick={() => void handleSelectSuggestion(item)}
                className="w-full text-left px-3 py-2 text-xs hover:bg-[#F2F4F1] transition-colors cursor-pointer"
              >
                <p className="font-semibold text-[#181A18] truncate">{item.mainText}</p>
                {item.secondaryText && (
                  <p className="text-[11px] text-[#5B635C] truncate">{item.secondaryText}</p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LocationPickerMap({
  selectedCoords,
  onSelectCoords,
}: LocationPickerMapProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="p-3.5 bg-[#F7F8F6] border border-[#DCE2DA] rounded-xl text-xs text-[#4B524C]">
        ম্যাপ লোড করার জন্য Google Maps API কী অনুপস্থিত। উপরে হাতে ঠিকানা লিখে অর্ডার করতে পারেন।
      </div>
    );
  }

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    setGeoError('');
    onSelectCoords({ lat: latLng.lat, lng: latLng.lng });
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('আপনার ব্রাউজারে লোকেশন সুবিধা সমর্থিত নয়।');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onSelectCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setLocating(false);
        setGeoError('লোকেশন অনুমতি পাওয়া যায়নি। ম্যাপে সরাসরি ক্লিক করে পিন বসান।');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#181A18] inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#1B5E3A]" />
          <span>ম্যাপে ডেলিভারি পিন বসান</span>
        </span>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#1B5E3A] bg-[#EEF6F0] hover:bg-[#DCECE1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{locating ? 'লোকেশন খুঁজছে...' : 'আমার বর্তমান লোকেশন'}</span>
        </button>
      </div>

      <PlacesSearchBox
        onPlaceChosen={(coords, formattedAddress, pincode) => {
          setGeoError('');
          onSelectCoords(coords, { formattedAddress, pincode });
        }}
      />

      {/* Explicit container height prevents CF2 map collapse */}
      <div className="w-full h-56 rounded-xl overflow-hidden border border-[#D4DBD3] bg-[#F2F4F1]">
        <GoogleMap
          mapId={GMP_MAP_ID}
          defaultCenter={selectedCoords ?? STORE_HUB_COORDS}
          defaultZoom={13}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          <CameraController target={selectedCoords} />

          {/* Store Hub Marker */}
          <AdvancedMarker position={STORE_HUB_COORDS} title="মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট হাব">
            <Pin background="#1B5E3A" borderColor="#123D25" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {/* Customer Selected Delivery Pin (Click map or drag pin to adjust) */}
          {selectedCoords && (
            <AdvancedMarker
              position={selectedCoords}
              title="ডেলিভারি লোকেশন (টেনে সরাতে পারেন)"
              draggable
              onDragEnd={(e) => {
                const pos = e.latLng;
                if (!pos) return;
                setGeoError('');
                onSelectCoords({ lat: pos.lat(), lng: pos.lng() });
              }}
            >
              <Pin background="#B91C1C" borderColor="#7F1D1D" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>

      {selectedCoords ? (
        <p className="text-[11px] text-[#1B5E3A] font-mono-num">
          ডেলিভারি পিন সেট হয়েছে: {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)} (পিন টেনে বা ম্যাপে ক্লিক করে সরাতে পারেন)
        </p>
      ) : (
        <p className="text-[11px] text-[#5B635C]">
          সঠিক ডেলিভারির জন্য ম্যাপে আপনার বাড়ির অবস্থানে ক্লিক করুন অথবা উপরে এলাকা খুঁজুন।
        </p>
      )}
      {geoError && <p className="text-[11px] text-[#B91C1C]">{geoError}</p>}
    </div>
  );
}
