export type AdminNotificationType = 'new_order' | 'customer_cancelled';

export interface AdminOrderNotification {
  id: string;
  orderId: string;
  type: AdminNotificationType;
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  itemSummary: string;
  paymentLabel: string;
  cancelReason?: string;
  createdAtMs: number;
  read: boolean;
}

export type BrowserNotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio API on the admin's first pointer/key interaction so incoming
 * real-time order chimes play reliably even when triggered asynchronously.
 */
export function unlockNotificationAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Ignore autoplay resume rejection prior to gesture
    });
  }
}

/**
 * Synthesizes a clear, pleasant shop-order chime using Web Audio API.
 * Uses zero external sound files so playback never fails due to missing media.
 */
export function playOrderAlertChime(type: AdminNotificationType = 'new_order'): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    // Ascending harmonic bell chime for new order; distinct two-tone alert for cancellation
    const notes =
      type === 'new_order'
        ? [
            { freq: 880, start: 0, duration: 0.18, gain: 0.22 }, // A5
            { freq: 1174.66, start: 0.14, duration: 0.2, gain: 0.24 }, // D6
            { freq: 1567.98, start: 0.28, duration: 0.36, gain: 0.26 }, // G6
          ]
        : [
            { freq: 659.25, start: 0, duration: 0.2, gain: 0.2 }, // E5
            { freq: 493.88, start: 0.2, duration: 0.32, gain: 0.22 }, // B4
          ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gainNode.gain.setValueAtTime(0.0001, now + note.start);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }

    // Subtle mobile vibration when supported
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(type === 'new_order' ? [200, 100, 220] : [250, 120, 250]);
    }

    return true;
  } catch {
    return false;
  }
}

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission ?? 'denied';
  }
}

export function sendBrowserOrderNotification(
  notification: AdminOrderNotification,
  onClick?: () => void
): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    const title =
      notification.type === 'new_order'
        ? `নতুন অর্ডার এসেছে! (₹${notification.totalAmount})`
        : `গ্রাহক অর্ডার বাতিল করেছেন (${notification.trackingCode})`;

    const body =
      notification.type === 'new_order'
        ? `${notification.customerName} (${notification.customerPhone}) · ${notification.itemSummary} · ${notification.paymentLabel}`
        : `${notification.customerName} · কারণ: ${notification.cancelReason || 'উল্লেখ নেই'}`;

    const nativeNotification = new Notification(title, {
      body,
      tag: notification.id,
      requireInteraction: notification.type === 'new_order',
    });

    nativeNotification.onclick = () => {
      window.focus();
      onClick?.();
      nativeNotification.close();
    };

    return true;
  } catch {
    return false;
  }
}
