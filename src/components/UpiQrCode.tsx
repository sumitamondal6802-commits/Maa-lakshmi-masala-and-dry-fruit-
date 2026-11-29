import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { VALIDATION } from '../types';

export function buildUpiDeepLink(params: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
}): string | null {
  const cleanUpi = params.upiId.trim();
  if (!cleanUpi || !VALIDATION.UPI_ID_REGEX.test(cleanUpi)) {
    return null;
  }
  const cleanPayee = (params.payeeName.trim() || 'Fresh Sabji Masala').slice(0, 60);
  const query = new URLSearchParams();
  query.set('pa', cleanUpi);
  query.set('pn', cleanPayee);
  query.set('cu', 'INR');
  if (typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0) {
    query.set('am', params.amount.toFixed(2));
  }
  if (params.note && params.note.trim()) {
    query.set('tn', params.note.trim().slice(0, 50));
  }
  return `upi://pay?${query.toString()}`;
}

interface UpiQrCodeProps {
  upiId: string;
  payeeName: string;
  qrImageUrl?: string;
  amount?: number;
  note?: string;
  size?: number;
}

export function UpiQrCode({
  upiId,
  payeeName,
  qrImageUrl,
  amount,
  note,
  size = 188,
}: UpiQrCodeProps) {
  const [generatedDataUrl, setGeneratedDataUrl] = useState<string>('');
  const [customImgFailed, setCustomImgFailed] = useState(false);

  const hasValidUploadedQr =
    Boolean(qrImageUrl) &&
    !customImgFailed &&
    /^(https:\/\/|data:image\/(jpeg|jpg|png|webp);base64,)/.test(qrImageUrl || '');

  const upiUri = buildUpiDeepLink({ upiId, payeeName, amount, note });

  useEffect(() => {
    setCustomImgFailed(false);
  }, [qrImageUrl]);

  useEffect(() => {
    if (hasValidUploadedQr || !upiUri) {
      setGeneratedDataUrl('');
      return;
    }

    let cancelled = false;
    void QRCode.toDataURL(upiUri, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#181A18',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setGeneratedDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [hasValidUploadedQr, upiUri, size]);

  if (hasValidUploadedQr && qrImageUrl) {
    return (
      <div
        className="bg-white border border-[#DCE2DA] rounded-xl p-2.5 flex items-center justify-center mx-auto"
        style={{ width: size + 20, height: size + 20 }}
      >
        <img
          src={qrImageUrl}
          alt="দোকানের UPI পেমেন্ট QR কোড"
          referrerPolicy="no-referrer"
          onError={() => setCustomImgFailed(true)}
          className="w-full h-full object-contain rounded-lg"
        />
      </div>
    );
  }

  if (generatedDataUrl) {
    return (
      <div
        className="bg-white border border-[#DCE2DA] rounded-xl p-2.5 flex items-center justify-center mx-auto"
        style={{ width: size + 20, height: size + 20 }}
      >
        <img
          src={generatedDataUrl}
          alt={`${payeeName} UPI পেমেন্ট QR কোড`}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className="bg-[#F7F8F6] border border-dashed border-[#C7D0C6] rounded-xl p-4 flex items-center justify-center text-center text-xs text-[#6B736C] mx-auto"
      style={{ width: size + 20, height: size + 20 }}
    >
      সঠিক UPI আইডি (যেমন: name@ybl) বা QR ছবি যোগ করলে এখানে স্ক্যানযোগ্য QR কোড দেখাবে।
    </div>
  );
}
