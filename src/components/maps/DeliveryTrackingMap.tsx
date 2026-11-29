import { useCallback, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { Navigation } from 'lucide-react';
import type { Order } from '../../types';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../../types';
import {
  GMP_ATTRIBUTION_IDS,
  GMP_MAP_ID,
  GOOGLE_MAPS_API_KEY,
  STORE_HUB_COORDS,
  hasValidCoords,
  type LatLngPoint,
} from './mapsConfig';
import { RoutePolylineLayer, type RouteMetrics } from './RoutePolylineLayer';
import { GoogleMapsNavigationPanel } from './GoogleMapsNavigationPanel';

interface StoreHubMarkerProps {
  onClick?: () => void;
}

function StoreHubMarker({ onClick }: StoreHubMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={STORE_HUB_COORDS}
        title="মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট হাব"
        onClick={() => {
          setOpen((v) => !v);
          onClick?.();
        }}
      >
        <Pin background="#1B5E3A" borderColor="#123D25" glyphColor="#FFFFFF" />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="text-xs text-[#181A18] space-y-0.5 pr-1">
            <p className="font-bold text-[#1B5E3A]">মা লক্ষ্মী মসলা অ্যান্ড ড্রাই ফ্রুট হাব</p>
            <p className="text-[#4B524C]">খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস ডেলিভারি কেন্দ্র</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface FleetOrderPinProps {
  order: Order;
  isSelected: boolean;
  onSelect: (order: Order) => void;
}

function FleetOrderPin({ order, isSelected, onSelect }: FleetOrderPinProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const position: LatLngPoint = {
    lat: order.deliveryLat!,
    lng: order.deliveryLng!,
  };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={`${order.trackingCode} - ${order.customerName}`}
        onClick={() => onSelect(order)}
      >
        <Pin
          background={isSelected ? '#B91C1C' : '#B45309'}
          borderColor={isSelected ? '#7F1D1D' : '#78350F'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.2 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(order)}>
          <div className="text-xs text-[#181A18] space-y-1 max-w-[210px]">
            <p className="font-mono-num font-bold">{order.trackingCode}</p>
            <p className="font-semibold">{order.customerName}</p>
            <p className="text-[#4B524C]">{order.deliveryAddress}</p>
            <p className="text-[11px] text-[#1B5E3A] font-medium">
              {ORDER_STATUS_LABELS[order.status]} · {PAYMENT_METHOD_LABELS[order.paymentMethod]} (₹{order.totalAmount})
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/**
 * Delivery Management Multi-Order Fleet Route Map (Staff Delivery Portal Only)
 */
export function DeliveryFleetMap({ orders }: { orders: Order[] }) {
  const pinnedOrders = useMemo(
    () => orders.filter((o) => hasValidCoords(o.deliveryLat, o.deliveryLng)),
    [orders]
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<RouteMetrics | null>(null);

  const selectedOrder = useMemo(
    () => pinnedOrders.find((o) => o.id === selectedOrderId) ?? pinnedOrders[0] ?? null,
    [pinnedOrders, selectedOrderId]
  );

  const handleRouteComputed = useCallback((m: RouteMetrics | null) => {
    setMetrics(m);
  }, []);

  if (!GOOGLE_MAPS_API_KEY) return null;

  return (
    <div className="bg-white border border-[#E3E7E2] rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#181A18]">
            ডেলিভারি রুট ও গ্রাহক লোকেশন ম্যাপ
          </h2>
          <p className="text-xs text-[#5B635C]">
            পিন করা অর্ডার: <span className="font-mono-num font-semibold">{pinnedOrders.length}</span> ·
            রুট দেখতে যেকোনো অর্ডার পিনে ক্লিক করুন
          </p>
        </div>

        {selectedOrder && metrics && (
          <div className="text-xs font-semibold text-[#1B5E3A] inline-flex items-center gap-2">
            <Navigation className="w-4 h-4" />
            <span>
              {selectedOrder.trackingCode}:{' '}
              <span className="font-mono-num">{metrics.distanceKm} কিমি</span> ·{' '}
              <span className="font-mono-num">{metrics.durationMin} মিনিট</span>
            </span>
          </div>
        )}
      </div>

      {/* Explicit height container per CF2 */}
      <div className="w-full h-[360px] rounded-xl overflow-hidden border border-[#E3E7E2] bg-[#F2F4F1]">
        <GoogleMap
          mapId={GMP_MAP_ID}
          defaultCenter={
            selectedOrder
              ? { lat: selectedOrder.deliveryLat!, lng: selectedOrder.deliveryLng! }
              : STORE_HUB_COORDS
          }
          defaultZoom={12}
          gestureHandling="greedy"
          streetViewControl={false}
          internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
          style={{ width: '100%', height: '100%' }}
        >
          <StoreHubMarker />

          {pinnedOrders.map((ord) => (
            <FleetOrderPin
              key={ord.id}
              order={ord}
              isSelected={selectedOrder?.id === ord.id}
              onSelect={(clicked) =>
                setSelectedOrderId((prev) => (prev === clicked.id ? null : clicked.id))
              }
            />
          ))}

          {selectedOrder && (
            <RoutePolylineLayer
              origin={STORE_HUB_COORDS}
              destination={{
                lat: selectedOrder.deliveryLat!,
                lng: selectedOrder.deliveryLng!,
              }}
              onRouteComputed={handleRouteComputed}
            />
          )}
        </GoogleMap>
      </div>

      {selectedOrder && (
        <GoogleMapsNavigationPanel
          destination={{
            title: `${selectedOrder.customerName} (${selectedOrder.trackingCode})`,
            address: selectedOrder.deliveryAddress,
            landmark: selectedOrder.landmark,
            pincode: selectedOrder.pincode,
            lat: selectedOrder.deliveryLat,
            lng: selectedOrder.deliveryLng,
          }}
          defaultOrigin="current"
          compact
        />
      )}
    </div>
  );
}
