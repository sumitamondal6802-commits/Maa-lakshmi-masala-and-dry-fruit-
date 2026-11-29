import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LatLngPoint } from './mapsConfig';
import { notifyIfQuotaError } from './mapsConfig';

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
  midpoint?: LatLngPoint;
}

interface RoutePolylineLayerProps {
  origin: LatLngPoint;
  destination: LatLngPoint;
  strokeColor?: string;
  onRouteComputed?: (metrics: RouteMetrics | null) => void;
  onRouteError?: (message: string | null) => void;
}

/**
 * Modern Routes API renderer via useMapsLibrary('routes') -> Route.computeRoutes().
 * Replaces legacy DirectionsService / DirectionsRenderer per GMP zero-legacy standard:
 * https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
interface PolylineLike {
  setOptions: (opts: { strokeColor?: string; strokeOpacity?: number; strokeWeight?: number }) => void;
  setMap: (map: unknown) => void;
}

interface LatLngLike {
  lat: () => number;
  lng: () => number;
}

export function RoutePolylineLayer({
  origin,
  destination,
  strokeColor = '#1B5E3A',
  onRouteComputed,
  onRouteError,
}: RoutePolylineLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<PolylineLike[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    let cancelled = false;

    // Clear previous polylines
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    onRouteError?.(null);

    const request = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const routeCtor = routesLib.Route as unknown as {
      computeRoutes: (req: typeof request) => Promise<{
        routes?: Array<{
          distanceMeters?: number;
          durationMillis?: number;
          viewport?: Parameters<typeof map.fitBounds>[0];
          path?: LatLngLike[];
          createPolylines: () => PolylineLike[];
        }>;
      }>;
    };

    routeCtor
      .computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const primaryRoute = res?.routes?.[0];
        if (!primaryRoute) {
          onRouteComputed?.(null);
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor,
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 48, right: 48, bottom: 48, left: 48 });
        }

        let midpoint: LatLngPoint | undefined;
        if (primaryRoute.path && primaryRoute.path.length > 0) {
          const midPt = primaryRoute.path[Math.floor(primaryRoute.path.length * 0.55)];
          if (midPt) {
            midpoint = { lat: midPt.lat(), lng: midPt.lng() };
          }
        }

        const distanceKm = Number(((primaryRoute.distanceMeters ?? 0) / 1000).toFixed(1));
        const durationMin = Math.max(1, Math.round((primaryRoute.durationMillis ?? 0) / 60000));
        onRouteComputed?.({ distanceKm, durationMin, midpoint });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        notifyIfQuotaError(err);
        onRouteComputed?.(null);
        onRouteError?.('রুট হিসাব করতে সাময়িক সমস্যা হয়েছে।');
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, strokeColor]);

  return null;
}
