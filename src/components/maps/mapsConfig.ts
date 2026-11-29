export const GOOGLE_MAPS_API_KEY: string =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const GMP_ATTRIBUTION_IDS: string[] = ['gmp_mcp_codeassist_v1_aistudio'];
export const GMP_MAP_ID = 'DEMO_MAP_ID';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

// Central regional hub coordinates for the vegetable dispatch center (Kolkata metropolitan center)
export const STORE_HUB_COORDS: LatLngPoint = {
  lat: 22.5726,
  lng: 88.3639,
};

export function hasValidCoords(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    (Math.abs(lat) > 0.0001 || Math.abs(lng) > 0.0001) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Tier 2 quota detection for async Google Maps SDK promises (Places / Routes).
 * Avoids false positives on zero-result or network errors.
 */
export function notifyIfQuotaError(error: unknown): boolean {
  const text =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : JSON.stringify(error ?? '');
  const upper = text.toUpperCase();
  const isQuota =
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA') ||
    upper.includes('429');

  if (isQuota) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  return isQuota;
}
