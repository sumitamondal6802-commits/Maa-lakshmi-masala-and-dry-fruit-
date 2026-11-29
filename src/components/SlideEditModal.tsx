import { useEffect, useRef, useState } from 'react';
import { Camera, Link2, Save, Upload, X } from 'lucide-react';
import type { HeroSlide, ProductCategory } from '../types';
import { CATEGORY_LABELS, VALID_PRODUCT_CATEGORIES } from '../types';
import { SLIDE_BANNER_PRESETS } from '../data/initialHeroSlides';
import { compressImageFileToDataUrl, isValidProductImageUrl } from '../utils/imageUpload';
import { VegetableVisual } from './VegetableVisual';

export type EditableHeroSlideFields = Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>;

interface SlideEditModalProps {
  slide: HeroSlide | null; // null = create new slide
  defaultOrder: number;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: EditableHeroSlideFields) => Promise<void>;
}

const TARGET_CATEGORIES: Array<'all' | ProductCategory> = [
  'all',
  ...VALID_PRODUCT_CATEGORIES,
];

export function SlideEditModal({
  slide,
  defaultOrder,
  saving,
  onClose,
  onSave,
}: SlideEditModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tabLabel, setTabLabel] = useState(slide?.tabLabel ?? '');
  const [order, setOrder] = useState(String(slide?.order ?? defaultOrder));
  const [kicker, setKicker] = useState(
    slide?.kicker ?? '১০০% খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস'
  );
  const [headline, setHeadline] = useState(slide?.headline ?? '');
  const [description, setDescription] = useState(slide?.description ?? '');
  const [highlightsText, setHighlightsText] = useState(
    slide?.highlights.join('\n') ?? 'ভেজালমুক্ত বাছাই মান\n₹199+ অর্ডারে ফ্রি ডেলিভারি'
  );
  const [ctaLabel, setCtaLabel] = useState(slide?.ctaLabel ?? 'কালেকশন দেখুন');
  const [targetCategory, setTargetCategory] = useState<'all' | ProductCategory>(
    slide?.targetCategory ?? 'all'
  );
  const [imageUrl, setImageUrl] = useState(
    slide?.imageUrl ?? SLIDE_BANNER_PRESETS[0].value
  );
  const [imageAlt, setImageAlt] = useState(
    slide?.imageAlt ?? 'খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটসের ব্যানার ছবি'
  );
  const [fallbackKey, setFallbackKey] = useState(slide?.fallbackKey ?? 'ground_masala');
  const [isActive, setIsActive] = useState(slide?.isActive ?? true);

  const [urlDraft, setUrlDraft] = useState(
    slide?.imageUrl.startsWith('https://') ? slide.imageUrl : ''
  );
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setUploading(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setImageUrl(compressed);
      setUrlDraft('');
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'ব্যানার ছবি আপলোড করা যায়নি।'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setPhotoError('অনুগ্রহ করে একটি ছবির HTTPS লিংক দিন।');
      return;
    }
    if (!trimmed.startsWith('https://') || !isValidProductImageUrl(trimmed)) {
      setPhotoError('শুধুমাত্র বৈধ https:// ছবির লিংক গ্রহণযোগ্য।');
      return;
    }
    setPhotoError('');
    setImageUrl(trimmed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanTabLabel = tabLabel.trim().slice(0, 40);
    const cleanKicker = kicker.trim().slice(0, 100);
    const cleanHeadline = headline.trim().slice(0, 120);
    const cleanDescription = description.trim().slice(0, 240);
    const cleanCtaLabel = ctaLabel.trim().slice(0, 40);
    const cleanImageAlt = (imageAlt.trim() || cleanHeadline || 'মসলা ও ড্রাই ফ্রুটসের ব্যানার').slice(
      0,
      160
    );

    if (!cleanTabLabel) {
      setFormError('নিচের ট্যাবের সংক্ষিপ্ত নাম লিখুন।');
      return;
    }
    if (!cleanHeadline) {
      setFormError('স্লাইডের প্রধান শিরোনাম লিখুন।');
      return;
    }
    if (!cleanDescription) {
      setFormError('স্লাইডের সংক্ষিপ্ত বিবরণ লিখুন।');
      return;
    }
    if (!cleanCtaLabel) {
      setFormError('বাটনের লেখা দিন।');
      return;
    }

    const parsedOrder = Math.max(1, Math.min(50, Math.floor(Number(order) || defaultOrder)));
    const parsedHighlights = highlightsText
      .split(/\n|,/)
      .map((item) => item.trim().slice(0, 80))
      .filter((item) => item.length > 0)
      .slice(0, 5);

    await onSave({
      order: parsedOrder,
      tabLabel: cleanTabLabel,
      kicker: cleanKicker || 'খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটস',
      headline: cleanHeadline,
      description: cleanDescription,
      highlights: parsedHighlights,
      ctaLabel: cleanCtaLabel,
      targetCategory,
      imageUrl: imageUrl.slice(0, 150000),
      imageAlt: cleanImageAlt,
      fallbackKey: (fallbackKey || 'ground_masala').slice(0, 40),
      isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181A18]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slide-edit-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl bg-white border border-[#E3E7E2] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E3E7E2] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3
              id="slide-edit-modal-title"
              className="font-display text-lg font-bold text-[#181A18] truncate"
            >
              {slide ? 'স্লাইড টেমপ্লেট এডিট করুন' : 'নতুন স্লাইড টেমপ্লেট যোগ করুন'}
            </h3>
            <p className="text-xs text-[#5B635C] mt-0.5">
              ক্রেতাদের বাজারের উপরের ব্যানার স্লাইডের লেখা, ছবি ও ক্যাটাগরি লিংক পরিবর্তন করুন।
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#5B635C] hover:bg-[#F2F4F1] hover:text-[#181A18] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="slide-edit-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="p-6 overflow-y-auto space-y-5"
        >
          {/* Live Slide Preview */}
          <div className="relative rounded-xl overflow-hidden border border-[#D4DBD3] bg-[#141A15] min-h-[190px] flex items-end">
            <div className="absolute inset-0">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={imageAlt || 'স্লাইড প্রিভিউ'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <VegetableVisual nameBn={tabLabel || 'স্লাইড'} illustrationKey={fallbackKey} />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#101712]/92 via-[#101712]/72 to-[#101712]/20"
              />
            </div>
            <div className="relative z-10 p-5 max-w-lg space-y-1.5">
              <p className="text-[11px] font-medium text-[#D7E3D9] truncate">
                {kicker || 'কিকার লেখা'}
              </p>
              <p className="font-display text-lg sm:text-xl font-bold text-[#FAFAF8] leading-snug line-clamp-2">
                {headline || 'এখানে স্লাইডের প্রধান শিরোনাম দেখাবে'}
              </p>
              <p className="text-xs text-[#E4EBE5] line-clamp-2">
                {description || 'স্লাইডের সংক্ষিপ্ত বিবরণ এখানে প্রদর্শিত হবে।'}
              </p>
              <div className="pt-1.5">
                <span className="inline-block px-3 py-1.5 text-[11px] font-semibold text-white bg-[#1B5E3A] rounded-md">
                  {ctaLabel || 'বাজার দেখুন'} → {CATEGORY_LABELS[targetCategory]}
                </span>
              </div>
            </div>
          </div>

          {formError && (
            <div className="p-3 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
              {formError}
            </div>
          )}

          {/* Core Text Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="slide-tab-label"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                নিচের ট্যাবের নাম *
              </label>
              <input
                id="slide-tab-label"
                required
                maxLength={40}
                value={tabLabel}
                onChange={(e) => setTabLabel(e.target.value)}
                placeholder="যেমন: খাঁটি বাঙালি মসলা"
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="slide-order"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                স্লাইড ক্রম (১–৫০) *
              </label>
              <input
                id="slide-order"
                type="number"
                min={1}
                max={50}
                required
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="slide-kicker"
              className="block text-xs font-medium text-[#4B524C] mb-1"
            >
              উপরের ছোট লেখা (কিকার) *
            </label>
            <input
              id="slide-kicker"
              required
              maxLength={100}
              value={kicker}
              onChange={(e) => setKicker(e.target.value)}
              placeholder="যেমন: ১০০% খাঁটি মসলা ও বাছাই ড্রাই ফ্রুটস"
              className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="slide-headline"
                className="block text-xs font-medium text-[#4B524C]"
              >
                প্রধান শিরোনাম (Headline) *
              </label>
              <span className="font-mono-num text-[11px] text-[#7B837C]">
                {headline.length}/120
              </span>
            </div>
            <input
              id="slide-headline"
              required
              maxLength={120}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="যেমন: প্রিমিয়াম কাজু, কাঠবাদাম ও কাশ্মীরি আখরোটের খাঁটি সম্ভার"
              className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="slide-description"
                className="block text-xs font-medium text-[#4B524C]"
              >
                সংক্ষিপ্ত বিবরণ *
              </label>
              <span className="font-mono-num text-[11px] text-[#7B837C]">
                {description.length}/240
              </span>
            </div>
            <textarea
              id="slide-description"
              required
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="স্লাইডটির মূল বার্তা লিখুন..."
              className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A] resize-y"
            />
          </div>

          <div>
            <label
              htmlFor="slide-highlights"
              className="block text-xs font-medium text-[#4B524C] mb-1"
            >
              বিশেষ বৈশিষ্ট্যসমূহ (প্রতি লাইনে একটি, সর্বোচ্চ ৫টি)
            </label>
            <textarea
              id="slide-highlights"
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder={'রংমুক্ত খাঁটি হলুদ ও লঙ্কা\nপ্রিমিয়াম গোটা কাজু ও কাঠবাদাম\n₹199+ অর্ডারে ফ্রি ডেলিভারি'}
              className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A] resize-y"
            />
          </div>

          {/* CTA & Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="slide-cta-label"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                বাটনের লেখা *
              </label>
              <input
                id="slide-cta-label"
                required
                maxLength={40}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="যেমন: মসলা কালেকশন দেখুন"
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="slide-target-category"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                ক্লিকে কোন ক্যাটাগরি খুলবে *
              </label>
              <select
                id="slide-target-category"
                value={targetCategory}
                onChange={(e) =>
                  setTargetCategory(e.target.value as 'all' | ProductCategory)
                }
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg bg-white focus:outline-none focus:border-[#1B5E3A]"
              >
                {TARGET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#4B524C] mb-1">
                ক্রেতা প্যানেলে অবস্থা
              </span>
              <button
                type="button"
                onClick={() => setIsActive((v) => !v)}
                className={`w-full px-3 py-2 text-sm font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#1B5E3A] border-[#B8D5C1] bg-[#EEF6F0]'
                    : 'text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2]'
                }`}
              >
                {isActive ? 'স্লাইড চালু আছে' : 'স্লাইড লুকানো আছে'}
              </button>
            </div>
          </div>

          {/* Banner Photo Selector */}
          <div className="pt-4 border-t border-[#EEF1ED] space-y-3.5">
            <h4 className="text-sm font-semibold text-[#181A18] flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-[#1B5E3A]" />
              <span>স্লাইড ব্যানারের ছবি পরিবর্তন করুন</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1B5E3A] bg-[#EEF6F0] hover:bg-[#DCECE1] border border-dashed border-[#1B5E3A] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {uploading ? 'ছবি প্রস্তুত হচ্ছে...' : 'ডিভাইস থেকে নতুন ব্যানার ছবি আপলোড'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-[#6B736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder="https://... ছবির লিংক দিন"
                    className="w-full pl-8 pr-3 py-2.5 text-xs font-mono-num bg-white border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-3.5 py-2.5 text-xs font-semibold text-[#181A18] bg-[#F2F4F1] hover:bg-[#E3E7E2] border border-[#D4DBD3] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  বসান
                </button>
              </div>
            </div>

            {photoError && (
              <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                {photoError}
              </p>
            )}

            <div>
              <p className="text-xs font-medium text-[#5B635C] mb-2">
                অথবা তৈরি মসলা ও ড্রাই ফ্রুটসের ব্যানার থেকে বেছে নিন:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SLIDE_BANNER_PRESETS.map((preset) => {
                  const selected = imageUrl === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.value);
                        setFallbackKey(preset.fallbackKey);
                        setUrlDraft('');
                        setPhotoError('');
                      }}
                      className={`text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        selected
                          ? 'border-[#1B5E3A] ring-2 ring-[#1B5E3A]/20'
                          : 'border-[#E3E7E2] hover:border-[#9CA89E]'
                      }`}
                    >
                      <div className="aspect-[16/9] bg-[#F2F4F1] overflow-hidden">
                        <img
                          src={preset.value}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <p className="px-2 py-1 text-[11px] font-medium text-[#2E3630] truncate">
                        {preset.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="slide-image-alt"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                ছবির বর্ণনা (Alt Text)
              </label>
              <input
                id="slide-image-alt"
                maxLength={160}
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="ছবিতে কী আছে তা সংক্ষেপে লিখুন"
                className="w-full px-3 py-2 text-xs border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E3E7E2] bg-[#FAFAF8] flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-[#4B524C] bg-white border border-[#D4DBD3] rounded-lg hover:bg-[#F2F4F1] transition-colors whitespace-nowrap cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            form="slide-edit-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? 'সংরক্ষণ হচ্ছে...'
                : slide
                  ? 'স্লাইড আপডেট করুন'
                  : 'নতুন স্লাইড যোগ করুন'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
