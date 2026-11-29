import { useRef, useState } from 'react';
import { Camera, ImagePlus, Link2, Upload, X } from 'lucide-react';
import { PRODUCT_PHOTO_OPTIONS } from '../data/initialVegetables';
import { compressImageFileToDataUrl, isValidProductImageUrl } from '../utils/imageUpload';
import { VegetableVisual } from './VegetableVisual';

interface ProductPhotoPickerProps {
  imageUrl: string;
  illustrationKey: string;
  productName: string;
  onChange: (next: { imageUrl: string; illustrationKey: string }) => void;
}

/**
 * Reusable photo uploader & selector for Admin Panel:
 * 1. Upload from phone/computer (auto-compressed JPEG)
 * 2. Paste an HTTPS image URL
 * 3. Pick from studio gallery presets
 */
export function ProductPhotoPicker({
  imageUrl,
  illustrationKey,
  productName,
  onChange,
}: ProductPhotoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState(
    imageUrl.startsWith('https://') ? imageUrl : ''
  );
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setUploading(true);
    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      onChange({ imageUrl: compressedDataUrl, illustrationKey });
      setUrlDraft('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ছবি আপলোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setErrorMsg('অনুগ্রহ করে একটি ছবির HTTPS লিংক দিন।');
      return;
    }
    if (!trimmed.startsWith('https://') || !isValidProductImageUrl(trimmed)) {
      setErrorMsg('শুধুমাত্র বৈধ https:// ছবির লিংক গ্রহণযোগ্য।');
      return;
    }
    setErrorMsg('');
    onChange({ imageUrl: trimmed, illustrationKey });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
        {/* Live 4:3 Preview */}
        <div className="sm:col-span-5 space-y-2">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#D4DBD3] bg-[#F2F4F1]">
            <VegetableVisual
              imageUrl={imageUrl}
              illustrationKey={illustrationKey}
              nameBn={productName || 'পণ্যের ছবি'}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#5B635C]">
            <span>
              {imageUrl.startsWith('data:image/')
                ? 'ডিভাইস থেকে আপলোড করা ছবি'
                : imageUrl.startsWith('https://')
                  ? 'অনলাইন ছবির লিংক'
                  : imageUrl
                    ? 'দোকানের স্টুডিও ছবি'
                    : 'আর্টওয়ার্ক প্রিভিউ'}
            </span>
            {imageUrl && (
              <button
                type="button"
                onClick={() => {
                  onChange({ imageUrl: '', illustrationKey });
                  setUrlDraft('');
                  setErrorMsg('');
                }}
                className="text-[#B91C1C] hover:underline font-medium cursor-pointer"
              >
                ছবি সরান
              </button>
            )}
          </div>
        </div>

        {/* Upload + URL Controls */}
        <div className="sm:col-span-7 space-y-3.5">
          {/* Option 1: Upload from device */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#181A18]">
              ১. ফোন বা কম্পিউটার থেকে ছবি আপলোড করুন
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-[#1B5E3A] bg-[#EEF6F0] hover:bg-[#DCECE1] border border-dashed border-[#1B5E3A] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>
                {uploading
                  ? 'ছবি প্রস্তুত হচ্ছে...'
                  : 'গ্যালারি / ক্যামেরা থেকে ছবি বেছে নিন'}
              </span>
            </button>
            <p className="text-[11px] text-[#5B635C]">
              JPG, PNG বা WebP — স্বয়ংক্রিয়ভাবে দ্রুত লোডের জন্য অপটিমাইজ হয়ে যাবে।
            </p>
          </div>

          {/* Option 2: Paste HTTPS Image URL */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#181A18]">
              ২. অথবা ছবির লিংক দিন (HTTPS URL)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="w-3.5 h-3.5 text-[#6B736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://example.com/vegetable.jpg"
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono-num bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-3.5 py-2 text-xs font-semibold text-[#181A18] bg-[#F2F4F1] hover:bg-[#E3E7E2] border border-[#D4DBD3] rounded-lg whitespace-nowrap cursor-pointer"
              >
                বসান
              </button>
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
            >
              {errorMsg}
            </p>
          )}
        </div>
      </div>

      {/* Option 3: Built-in Studio Photos */}
      <div className="space-y-2 pt-2 border-t border-[#EEF1ED]">
        <p className="text-xs font-semibold text-[#181A18]">
          ৩. অথবা তৈরি স্টুডিও ছবি থেকে বেছে নিন
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {PRODUCT_PHOTO_OPTIONS.filter((opt) => opt.value !== '').map((opt) => {
            const selected = imageUrl === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  onChange({
                    imageUrl: opt.value,
                    illustrationKey: opt.illustrationKey,
                  });
                  setUrlDraft('');
                  setErrorMsg('');
                }}
                className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  selected
                    ? 'border-[#1B5E3A] ring-2 ring-[#1B5E3A]/20'
                    : 'border-[#E3E7E2] hover:border-[#9CA89E]'
                }`}
              >
                <div className="aspect-[4/3] bg-[#F2F4F1] overflow-hidden">
                  <img
                    src={opt.value}
                    alt={opt.label}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <p className="px-1.5 py-1 text-[10px] font-medium text-[#2E3630] truncate">
                  {opt.label.replace(' (ছবি)', '')}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ProductPhotoModalProps {
  productName: string;
  initialImageUrl: string;
  initialIllustrationKey: string;
  saving: boolean;
  onClose: () => void;
  onSave: (next: { imageUrl: string; illustrationKey: string }) => Promise<void>;
}

export function ProductPhotoModal({
  productName,
  initialImageUrl,
  initialIllustrationKey,
  saving,
  onClose,
  onSave,
}: ProductPhotoModalProps) {
  const [imageUrl, setImageUrl] = useState(initialImageUrl);
  const [illustrationKey, setIllustrationKey] = useState(initialIllustrationKey);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181A18]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} ছবি পরিবর্তন`}
    >
      <div className="w-full max-w-2xl bg-white border border-[#E3E7E2] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E3E7E2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-[#1B5E3A] shrink-0" />
            <h3 className="font-display text-lg font-bold text-[#181A18] truncate">
              {productName} — ছবি আপলোড ও পরিবর্তন
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4B524C] hover:bg-[#F2F4F1] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <ProductPhotoPicker
            imageUrl={imageUrl}
            illustrationKey={illustrationKey}
            productName={productName}
            onChange={(next) => {
              setImageUrl(next.imageUrl);
              setIllustrationKey(next.illustrationKey);
            }}
          />
        </div>

        <div className="px-6 py-4 border-t border-[#E3E7E2] bg-[#FAFAF8] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-[#4B524C] bg-white border border-[#D4DBD3] hover:bg-[#F2F4F1] rounded-lg cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave({ imageUrl, illustrationKey })}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            <span>{saving ? 'ছবি সেভ হচ্ছে...' : 'ছবি সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
