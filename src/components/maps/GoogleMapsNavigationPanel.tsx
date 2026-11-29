import { useMemo, useState } from 'react';
import {
  Bike,
  Car,
  Check,
  Copy,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import { STORE_HUB_COORDS, hasValidCoords, type LatLngPoint } from './mapsConfig';

export type NavTravelMode = 'two-wheeler' | 'driving' | 'bicycling' | 'walking';
export type NavOriginMode = 'current' | 'hub';

export interface NavigationDestination {
  title: string;
  subtitle?: string;
  address: string;
  landmark?: string;
  pincode?: string;
  lat?: number;
  lng?: number;
}

/**
 * Builds an official cross-platform Google Maps Directions URL:
 * https://developers.google.com/maps/documentation/urls/get-started?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
export function buildGoogleMapsDirectionsUrl(
  dest: NavigationDestination,
  travelMode: NavTravelMode,
  originMode: NavOriginMode
): string {
  const params = new URLSearchParams();
  params.set('api', '1');

  if (originMode === 'hub') {
    params.set('origin', `${STORE_HUB_COORDS.lat},${STORE_HUB_COORDS.lng}`);
  }

  if (hasValidCoords(dest.lat, dest.lng)) {
    params.set('destination', `${dest.lat},${dest.lng}`);
  } else {
    const queryParts = [dest.address, dest.landmark, dest.pincode]
      .filter((s): s is string => Boolean(s && s.trim()))
      .join(', ');
    params.set('destination', queryParts || dest.title);
  }

  params.set('travelmode', travelMode);
  if (originMode === 'current') {
    params.set('dir_action', 'navigate');
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsPinUrl(dest: NavigationDestination): string {
  const params = new URLSearchParams();
  params.set('api', '1');

  if (hasValidCoords(dest.lat, dest.lng)) {
    params.set('query', `${dest.lat},${dest.lng}`);
  } else {
    const queryParts = [dest.address, dest.landmark, dest.pincode]
      .filter((s): s is string => Boolean(s && s.trim()))
      .join(', ');
    params.set('query', queryParts || dest.title);
  }

  return `https://www.google.com/maps/search/?${params.toString()}`;
}

const TRAVEL_MODES: Array<{
  id: NavTravelMode;
  label: string;
  icon: typeof Bike;
}> = [
  { id: 'two-wheeler', label: 'বাইক', icon: Bike },
  { id: 'driving', label: 'গাড়ি', icon: Car },
  { id: 'bicycling', label: 'সাইকেল', icon: Bike },
  { id: 'walking', label: 'হাঁটা', icon: Footprints },
];

interface GoogleMapsNavigationPanelProps {
  destination: NavigationDestination;
  defaultOrigin?: NavOriginMode;
  showOriginSelector?: boolean;
  onClose?: () => void;
  compact?: boolean;
}

export function GoogleMapsNavigationPanel({
  destination,
  defaultOrigin = 'current',
  showOriginSelector = true,
  onClose,
  compact = false,
}: GoogleMapsNavigationPanelProps) {
  const [travelMode, setTravelMode] = useState<NavTravelMode>('two-wheeler');
  const [originMode, setOriginMode] = useState<NavOriginMode>(defaultOrigin);
  const [copied, setCopied] = useState(false);

  const pinnedCoords: LatLngPoint | null = hasValidCoords(destination.lat, destination.lng)
    ? { lat: destination.lat!, lng: destination.lng! }
    : null;

  const directionsUrl = useMemo(
    () => buildGoogleMapsDirectionsUrl(destination, travelMode, originMode),
    [destination, travelMode, originMode]
  );

  const pinUrl = useMemo(() => buildGoogleMapsPinUrl(destination), [destination]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directionsUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className={`bg-[#F7F8F6] border border-[#DCE2DA] rounded-xl ${
        compact ? 'p-4 space-y-3.5' : 'p-5 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A]">
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span>লোকেশনে যাওয়ার গুগল ম্যাপ প্যানেল</span>
          </div>
          <p className="text-sm font-bold text-[#181A18] truncate">{destination.title}</p>
          <p className="text-xs text-[#4B524C] leading-relaxed">
            {destination.address}
            {destination.landmark ? `, ${destination.landmark}` : ''}
            {destination.pincode ? ` — ${destination.pincode}` : ''}
          </p>
          {pinnedCoords && (
            <p className="text-[11px] font-mono-num text-[#5B635C]">
              GPS পিন: {pinnedCoords.lat.toFixed(5)}, {pinnedCoords.lng.toFixed(5)}
            </p>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="প্যানেল বন্ধ করুন"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5B635C] hover:bg-[#E8ECE7] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Controls: Origin & Travel Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {showOriginSelector && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-[#5B635C]">
              যাত্রা শুরু করবেন কোথা থেকে
            </span>
            <div className="inline-flex w-full p-1 bg-white border border-[#DCE2DA] rounded-lg gap-1">
              <button
                type="button"
                onClick={() => setOriginMode('current')}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  originMode === 'current'
                    ? 'bg-[#1B5E3A] text-white font-semibold'
                    : 'text-[#4B524C] hover:text-[#181A18]'
                }`}
              >
                বর্তমান অবস্থান
              </button>
              <button
                type="button"
                onClick={() => setOriginMode('hub')}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  originMode === 'hub'
                    ? 'bg-[#1B5E3A] text-white font-semibold'
                    : 'text-[#4B524C] hover:text-[#181A18]'
                }`}
              >
                দোকান (হাব)
              </button>
            </div>
          </div>
        )}

        <div className={`space-y-1.5 ${showOriginSelector ? '' : 'sm:col-span-2'}`}>
          <span className="block text-[11px] font-semibold text-[#5B635C]">
            যানবাহনের ধরন
          </span>
          <div className="inline-flex w-full p-1 bg-white border border-[#DCE2DA] rounded-lg gap-1">
            {TRAVEL_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = travelMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTravelMode(mode.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#181A18] text-white font-semibold'
                      : 'text-[#4B524C] hover:text-[#181A18]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Buttons: Open Google Maps Navigation / View Pin / Copy Link */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap"
        >
          <Navigation className="w-4 h-4 shrink-0" />
          <span>গুগল ম্যাপে নেভিগেশন চালু করুন</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>

        <a
          href={pinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-[#181A18] bg-white border border-[#D4DBD3] hover:bg-[#EEF1ED] rounded-lg transition-colors whitespace-nowrap"
        >
          <MapPin className="w-3.5 h-3.5 text-[#1B5E3A]" />
          <span>ম্যাপে পিন দেখুন</span>
        </a>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-[#3F4640] bg-white border border-[#D4DBD3] hover:bg-[#EEF1ED] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#1B5E3A]" />
              <span className="text-[#1B5E3A]">লিংক কপি হয়েছে</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>লিংক কপি</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
