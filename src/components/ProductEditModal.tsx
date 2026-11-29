import { useEffect, useState } from 'react';
import { Camera, Save, X } from 'lucide-react';
import type { Product, ProductCategory } from '../types';
import { CATEGORY_LABELS, VALID_PRODUCT_CATEGORIES } from '../types';
import { ProductPhotoPicker } from './ProductPhotoPicker';

export type EditableProductFields = Pick<
  Product,
  | 'nameBn'
  | 'nameEn'
  | 'category'
  | 'unit'
  | 'price'
  | 'mrp'
  | 'stock'
  | 'isAvailable'
  | 'origin'
  | 'description'
  | 'imageUrl'
  | 'illustrationKey'
>;

interface ProductEditModalProps {
  product: Product;
  saving: boolean;
  onClose: () => void;
  onSave: (updates: EditableProductFields) => Promise<void>;
}

export function ProductEditModal({
  product,
  saving,
  onClose,
  onSave,
}: ProductEditModalProps) {
  const [nameBn, setNameBn] = useState(product.nameBn);
  const [nameEn, setNameEn] = useState(product.nameEn);
  const [category, setCategory] = useState<ProductCategory>(product.category);
  const [unit, setUnit] = useState(product.unit);
  const [price, setPrice] = useState(String(product.price));
  const [mrp, setMrp] = useState(String(product.mrp));
  const [stock, setStock] = useState(String(product.stock));
  const [origin, setOrigin] = useState(product.origin);
  const [description, setDescription] = useState(product.description);
  const [isAvailable, setIsAvailable] = useState(product.isAvailable);
  const [imageUrl, setImageUrl] = useState(product.imageUrl);
  const [illustrationKey, setIllustrationKey] = useState(product.illustrationKey);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanNameBn = nameBn.trim().slice(0, 80);
    const cleanUnit = unit.trim().slice(0, 30);
    const cleanOrigin = origin.trim().slice(0, 60);
    const cleanDescription = description.trim().slice(0, 200);

    if (!cleanNameBn) {
      setError('পণ্যের বাংলা নাম আবশ্যিক।');
      return;
    }
    if (!cleanUnit) {
      setError('ওজন বা একক লিখুন (যেমন: ৫০০ গ্রাম / ১ কেজি)।');
      return;
    }
    if (!cleanOrigin) {
      setError('উৎস বা উৎপত্তিস্থলের নাম লিখুন।');
      return;
    }
    if (!cleanDescription) {
      setError('মসলা বা ড্রাই ফ্রুটসের সংক্ষিপ্ত বিবরণ লিখুন।');
      return;
    }

    const parsedPrice = Number(price);
    const parsedMrp = Number(mrp);
    const parsedStock = Math.floor(Number(stock));

    if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > 10000) {
      setError('বিক্রয় দাম ₹1 থেকে ₹10,000-এর মধ্যে হতে হবে।');
      return;
    }
    if (!Number.isFinite(parsedMrp) || parsedMrp < 1 || parsedMrp > 10000) {
      setError('বাজার দর (MRP) ₹1 থেকে ₹10,000-এর মধ্যে হতে হবে।');
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0 || parsedStock > 10000) {
      setError('স্টক সংখ্যা ০ থেকে ১০,০০০-এর মধ্যে হতে হবে।');
      return;
    }

    const finalPrice = Math.round(parsedPrice);
    const finalMrp = Math.max(finalPrice, Math.round(parsedMrp));
    const finalStock = Math.max(0, Math.min(10000, parsedStock));

    await onSave({
      nameBn: cleanNameBn,
      nameEn: (nameEn.trim() || cleanNameBn).slice(0, 80),
      category,
      unit: cleanUnit,
      price: finalPrice,
      mrp: finalMrp,
      stock: finalStock,
      isAvailable,
      origin: cleanOrigin,
      description: cleanDescription,
      imageUrl: imageUrl.slice(0, 150000),
      illustrationKey: (illustrationKey || category).slice(0, 40),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181A18]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-product-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl bg-white border border-[#E3E7E2] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E3E7E2] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3
              id="edit-product-modal-title"
              className="font-display text-lg font-bold text-[#181A18] truncate"
            >
              মসলা ও ড্রাই ফ্রুটসের তথ্য এডিট করুন
            </h3>
            <p className="text-xs text-[#5B635C] mt-0.5 truncate">
              {product.nameBn} · {CATEGORY_LABELS[product.category]}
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

        {/* Scrollable Edit Form */}
        <form
          id="edit-product-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="p-6 overflow-y-auto space-y-5"
        >
          {error && (
            <div className="p-3 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-name-bn"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                পণ্যের বাংলা নাম *
              </label>
              <input
                id="edit-name-bn"
                required
                maxLength={80}
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-name-en"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                ইংরেজি নাম
              </label>
              <input
                id="edit-name-en"
                maxLength={80}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-category"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                ক্যাটাগরি *
              </label>
              <select
                id="edit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg bg-white focus:outline-none focus:border-[#1B5E3A]"
              >
                {VALID_PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-unit"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                ওজন / একক *
              </label>
              <input
                id="edit-unit"
                required
                maxLength={30}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="১০০ গ্রাম / ২৫০ গ্রাম / ৫০০ গ্রাম"
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-origin"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                উৎস / উৎপত্তিস্থল *
              </label>
              <input
                id="edit-origin"
                required
                maxLength={60}
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="যেমন: কেরালা / কাশ্মীর / ইরোড"
                className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#4B524C] mb-1">
                বিক্রয় অবস্থা
              </span>
              <button
                type="button"
                onClick={() => setIsAvailable((v) => !v)}
                className={`w-full px-3 py-2 text-sm font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                  isAvailable
                    ? 'text-[#1B5E3A] border-[#B8D5C1] bg-[#EEF6F0]'
                    : 'text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2]'
                }`}
              >
                {isAvailable ? 'বিক্রয় চালু আছে' : 'বিক্রয় বন্ধ আছে'}
              </button>
            </div>
          </div>

          {/* Price, MRP & Stock */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="edit-price"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                বিক্রয় দাম (₹) *
              </label>
              <input
                id="edit-price"
                type="number"
                min={1}
                max={10000}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-mrp"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                বাজার দর / MRP (₹) *
              </label>
              <input
                id="edit-mrp"
                type="number"
                min={1}
                max={10000}
                required
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-stock"
                className="block text-xs font-medium text-[#4B524C] mb-1"
              >
                স্টক সংখ্যা *
              </label>
              <input
                id="edit-stock"
                type="number"
                min={0}
                max={10000}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A]"
              />
            </div>
          </div>

          {/* Vegetable / Spice Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="edit-description"
                className="block text-xs font-medium text-[#4B524C]"
              >
                মসলা বা ড্রাই ফ্রুটসের বিবরণ *
              </label>
              <span className="font-mono-num text-[11px] text-[#7B837C]">
                {description.length}/200
              </span>
            </div>
            <textarea
              id="edit-description"
              required
              rows={3}
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="এই মসলা বা ড্রাই ফ্রুটসের গুণমান, স্বাদ ও ব্যবহারের সংক্ষিপ্ত বিবরণ লিখুন..."
              className="w-full px-3 py-2 text-sm border border-[#D4DBD3] rounded-lg focus:outline-none focus:border-[#1B5E3A] resize-y"
            />
          </div>

          {/* Product Photo Picker */}
          <div className="pt-3 border-t border-[#EEF1ED] space-y-2">
            <h4 className="text-sm font-semibold text-[#181A18] flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-[#1B5E3A]" />
              <span>পণ্যের ছবি পরিবর্তন করুন</span>
            </h4>
            <ProductPhotoPicker
              imageUrl={imageUrl}
              illustrationKey={illustrationKey}
              productName={nameBn || product.nameBn}
              onChange={(next) => {
                setImageUrl(next.imageUrl);
                setIllustrationKey(next.illustrationKey);
              }}
            />
          </div>
        </form>

        {/* Modal Footer */}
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
            form="edit-product-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
