import React, { useState, useEffect, useRef } from 'react';
import { Product, Category } from '../../data/products';
import { CustomSelect } from '../common/CustomSelect';
import { X, Image as ImageIcon, Loader2, Trash2, UploadCloud, AlertCircle } from 'lucide-react';
import { uploadToCloudinary } from '../../services/cloudinaryService';
import { vendorsService } from '../../services/vendorsService';

interface VendorOption {
  id: string;
  name: string;
  businessName: string;
  ownerName?: string;
  status: string;
  verificationStatus: string;
  canAddProducts: boolean;
  category?: string;
  city?: string;
}

interface ProductModalProps {
  isOpen: boolean;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSave: (product: Partial<Product> & { vendorId?: string; categoryId?: string; hsnCode?: string; gstPercentage?: number }) => Promise<any> | void;
  initialVendorId?: string;
  isVendorLocked?: boolean;
}

export function getIndianStatutoryGst(categoryName: string): { slab: 0 | 5 | 12 | 18 | 28; hsnCode: string; description: string } {
  const norm = (categoryName || '').toLowerCase();
  if (norm.includes('fresh') || norm.includes('fruit') || norm.includes('vegetable') || norm.includes('produce')) {
    return { slab: 0, hsnCode: '0709', description: '0% GST (Tax Exempt: Fresh Fruits & Vegetables under Indian GST rules)' };
  }
  if (norm.includes('dairy') || norm.includes('milk') || norm.includes('egg')) {
    return { slab: 5, hsnCode: '0401', description: '5% GST (Essential Dairy & Packaged Provisions)' };
  }
  if (norm.includes('staple') || norm.includes('grain') || norm.includes('grocer') || norm.includes('atta') || norm.includes('rice') || norm.includes('dal') || norm.includes('oil') || norm.includes('spice')) {
    return { slab: 5, hsnCode: '1006', description: '5% GST (Staples, Grains, Edible Oils & Spices under Indian GST rules)' };
  }
  if (norm.includes('bakery') || norm.includes('bread')) {
    return { slab: 5, hsnCode: '1905', description: '5% GST (Breads & Basic Bakery Goods)' };
  }
  if (norm.includes('instant') || norm.includes('processed') || norm.includes('juice') || norm.includes('sauce') || norm.includes('pickle')) {
    return { slab: 12, hsnCode: '2106', description: '12% GST (Processed, Packaged & Ready-to-eat Foods)' };
  }
  if (norm.includes('pharmacy') || norm.includes('wellness') || norm.includes('medicine')) {
    return { slab: 12, hsnCode: '3004', description: '12% GST (Healthcare, Medicines & Wellness)' };
  }
  if (norm.includes('aerated') || norm.includes('carbonated') || norm.includes('energy drink')) {
    return { slab: 28, hsnCode: '2202', description: '28% GST (Aerated Beverages & Carbonated Drinks)' };
  }
  if (norm.includes('clean') || norm.includes('detergent') || norm.includes('floor') || norm.includes('dish') || norm.includes('household')) {
    return { slab: 18, hsnCode: '3402', description: '18% GST (Household Cleaners & Detergents)' };
  }
  if (norm.includes('personal') || norm.includes('cosmetic') || norm.includes('care') || norm.includes('beauty') || norm.includes('soap') || norm.includes('shampoo')) {
    return { slab: 18, hsnCode: '3304', description: '18% GST (Personal Care, Hygiene & Cosmetics)' };
  }
  if (norm.includes('snack') || norm.includes('beverage') || norm.includes('biscuit') || norm.includes('chocolate') || norm.includes('confectionery')) {
    return { slab: 18, hsnCode: '1905', description: '18% GST (Snacks, Biscuits & Confectionery)' };
  }
  return { slab: 5, hsnCode: '1006', description: '5% GST (Standard Food & Grocery Essentials)' };
}

export const AVAILABLE_BRANDS = [
  'Aashirvaad',
  'Amul',
  'Fortune',
  'Tata',
  'Parle',
  'Nestle',
  'Brooke Bond',
  'Other',
];

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  product,
  categories,
  onClose,
  onSave,
  initialVendorId,
  isVendorLocked,
}) => {
  const isEditing = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [vendor, setVendor] = useState('Fresh Mart Hub');
  const [vendorId, setVendorId] = useState<string>(initialVendorId || '');
  const [vendorOptions, setVendorOptions] = useState<VendorOption[]>([]);
  const [isLoadingVendors, setIsLoadingVendors] = useState(false);
  const [sku, setSku] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [brandChoice, setBrandChoice] = useState('Aashirvaad');
  const [customBrand, setCustomBrand] = useState('');
  const [mrp, setMrp] = useState<number>(0);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [unit, setUnit] = useState('1 kg');
  const [status, setStatus] = useState<Product['status']>('Active');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const statutoryGst = getIndianStatutoryGst(category);

  // Image upload states
  const [imageUrl, setImageUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoadingVendors(true);
    vendorsService
      .getVendorOptions()
      .then((opts) => {
        setVendorOptions(opts);
        if (initialVendorId) {
          setVendorId(initialVendorId);
          const found = opts.find((o) => o.id === initialVendorId);
          if (found) {
            setVendor(found.businessName || found.name);
          }
        } else if (!product && opts.length > 0) {
          setVendorId(opts[0].id);
          setVendor(opts[0].businessName || opts[0].name);
        } else if (product && (product as any).vendorId) {
          setVendorId((product as any).vendorId);
        }
      })
      .catch((err) => console.warn('Failed to load vendor options:', err))
      .finally(() => setIsLoadingVendors(false));
  }, [isOpen, initialVendorId, product]);

  useEffect(() => {
    if (product) {
      setName(product.name);
      const matchedCat = categories.find((c) => c.name === product.category) || categories[0];
      setCategory(product.category || matchedCat?.name || '');
      setCategoryId(matchedCat?.id || '');
      setVendor(product.vendor || 'Fresh Mart Hub');
      setSku(product.sku);
      setHsnCode((product as any).hsnCode || getIndianStatutoryGst(product.category || matchedCat?.name || '').hsnCode);

      const isKnown = AVAILABLE_BRANDS.includes(product.brand) && product.brand !== 'Other';
      if (isKnown) {
        setBrandChoice(product.brand);
        setCustomBrand('');
      } else {
        setBrandChoice('Other');
        setCustomBrand(product.brand || '');
      }

      setMrp(product.mrp);
      setSalePrice(product.salePrice);
      setUnit(product.unit);
      setStatus(product.status || 'Active');
      setDescription(product.description || '');
      setIsActive(product.isActive);
      setImageUrl(product.imageUrl || '');
      setUploadError(null);
      setFormError(null);
    } else {
      setName('');
      const firstCat = categories[0];
      setCategory(firstCat?.name || 'Grocery & Staples');
      setCategoryId(firstCat?.id || '');
      setVendor('Fresh Mart Hub');
      setSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
      setHsnCode(getIndianStatutoryGst(firstCat?.name || 'Grocery & Staples').hsnCode);
      setBrandChoice('Aashirvaad');
      setCustomBrand('');
      setMrp(100);
      setSalePrice(90);
      setUnit('1 kg');
      setStatus('Active');
      setDescription('');
      setIsActive(true);
      setImageUrl('');
      setUploadError(null);
      setFormError(null);
    }
  }, [product, categories, isOpen]);

  // Lock scroll and listen to Escape
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleProcessImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setImageUrl(url);
    } catch (err: any) {
      console.warn('Image processing failed:', err);
      setUploadError('Failed to process image. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessImage(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessImage(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const finalBrand =
      brandChoice === 'Other'
        ? customBrand.trim() || 'Other'
        : brandChoice;

    const finalProductName =
      name.trim() ||
      `${finalBrand !== 'Other' ? finalBrand : customBrand || 'Product'} ${
        description ? description.trim().slice(0, 30) : unit
      }`.trim();

    if (!finalProductName) {
      setFormError('Product Name is required. Please enter product name.');
      formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      const el = document.getElementById('product-name-input');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
      return;
    }

    const discountPct = mrp > 0 ? Math.max(0, Math.round(((mrp - salePrice) / mrp) * 100)) : 0;

    const selectedVendor = vendorOptions.find(
      (o) => o.id === vendorId || o.businessName.toLowerCase() === vendor.toLowerCase()
    );

    const targetCatId = categoryId || categories.find((c) => c.name === category)?.id || categories[0]?.id;

    setIsSubmitting(true);
    try {
      await onSave({
        id: product?.id,
        name: finalProductName,
        category,
        categoryId: targetCatId,
        vendor,
        vendorId: vendorId || selectedVendor?.id,
        sku: sku.trim(),
        brand: finalBrand,
        mrp: Number(mrp),
        salePrice: Number(salePrice),
        unit,
        description: description.trim(),
        discountPct,
        itemsSold: product?.itemsSold || 0,
        status,
        isActive,
        imageUrl: imageUrl.trim() || undefined,
        hsnCode: hsnCode.trim() || statutoryGst.hsnCode,
        gstPercentage: statutoryGst.slab,
      });
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save product. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 transition-all duration-200"
      style={{
        backgroundColor: 'rgba(18, 55, 71, 0.35)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Product' : 'Add Product'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100vw-24px)] min-[780px]:w-[min(780px,calc(100vw-32px))] max-h-[calc(100dvh-48px)] bg-white rounded-[24px] shadow-[0_24px_60px_rgba(18, 55, 71, 0.25)] flex flex-col overflow-hidden relative select-none animate-fade-in"
      >
        {/* Modal Header */}
        <div className="p-[20px_24px] border-b border-primary/10 flex items-center justify-between flex-shrink-0 bg-white">
          <div>
            <h3 className="font-heading text-[18px] text-ink font-normal leading-tight">
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h3>
            <span className="font-sans text-[11px] text-ink/55 block mt-0.5">
              Fill in product catalogue, vendor, and pricing specifications
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-neutral flex items-center justify-center text-ink/55 hover:text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-secondary"
            aria-label="Close modal"
          >
            <X className="w-5 h-5 text-ink" />
          </button>
        </div>

        {/* Modal Body: Form in 2-column grid */}
        <form ref={formRef} onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {formError && (
              <div className="p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
            {/* 1. Product Name */}
            <div>
              <label className="block text-ink/70 mb-1">
                Product Name * {!name.trim() && formError && <span className="text-rose-500 font-semibold">(Required)</span>}
              </label>
              <input
                id="product-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Aashirvaad Atta 5kg"
                className={`w-full h-[38px] px-3 rounded-lg border ${
                  !name.trim() && formError
                    ? 'border-rose-500 ring-2 ring-rose-200 bg-rose-50/20'
                    : 'border-black/[0.12]'
                } focus:outline-none focus:ring-2 focus:ring-secondary`}
              />
            </div>

            {/* 2. Category Select */}
            <div>
              <label className="block text-ink/70 mb-1">Category *</label>
              <CustomSelect
                value={categoryId || category}
                onChange={(e) => {
                  const val = e.target.value;
                  const found = categories.find((c) => c.id === val || c.name === val);
                  const selectedName = found ? found.name : val;
                  if (found) {
                    setCategory(found.name);
                    setCategoryId(found.id);
                  } else {
                    setCategory(val);
                  }
                  const newStatutory = getIndianStatutoryGst(selectedName);
                  setHsnCode(newStatutory.hsnCode);
                }}
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] bg-white focus:outline-none focus:ring-2 focus:ring-secondary"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </CustomSelect>

              {/* Indian Statutory GST Slab Badge */}
              <div className="mt-1.5 flex items-center justify-between">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                    statutoryGst.slab === 0
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : statutoryGst.slab === 5
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : statutoryGst.slab === 12
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : statutoryGst.slab === 18
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  GST: {statutoryGst.slab}% ({statutoryGst.slab === 0 ? 'Tax Exempt' : 'Indian Statutory Slab'})
                </span>
                <span className="text-[10px] text-ink/55 font-mono">HSN: {hsnCode || statutoryGst.hsnCode}</span>
              </div>
            </div>

            {/* 3. Vendor Select */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-ink/70">
                  Vendor * {isVendorLocked && <span className="text-[10px] text-primary font-medium">(Locked to this vendor)</span>}
                </label>
                {(() => {
                  const sel = vendorOptions.find(
                    (o) => o.id === vendorId || o.businessName.toLowerCase() === vendor.toLowerCase()
                  );
                  if (!sel) return null;
                  return (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                        sel.verificationStatus === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : sel.verificationStatus === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {sel.verificationStatus === 'APPROVED' ? '✓ Verified' : sel.verificationStatus}
                    </span>
                  );
                })()}
              </div>
              <CustomSelect
                value={vendorId || vendor}
                disabled={isVendorLocked}
                onChange={(e) => {
                  const val = e.target.value;
                  setVendorId(val);
                  const found = vendorOptions.find((o) => o.id === val || o.businessName === val);
                  if (found) {
                    setVendor(found.businessName || found.name);
                  } else {
                    setVendor(val);
                  }
                }}
                className={`w-full h-[38px] px-3 rounded-lg border border-black/[0.12] bg-white focus:outline-none focus:ring-2 focus:ring-secondary ${
                  isVendorLocked ? 'bg-neutral/40 cursor-not-allowed opacity-85' : ''
                }`}
              >
                {isLoadingVendors ? (
                  <option value="">Loading registered vendors...</option>
                ) : vendorOptions.length > 0 ? (
                  vendorOptions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.businessName || v.name} ({v.city || 'HQ'}) — {v.verificationStatus === 'APPROVED' ? '✓ Verified' : '⏳ Pending'}
                    </option>
                  ))
                ) : (
                  <option value={vendor}>{vendor}</option>
                )}
              </CustomSelect>
              {(() => {
                const sel = vendorOptions.find(
                  (o) => o.id === vendorId || o.businessName.toLowerCase() === vendor.toLowerCase()
                );
                if (sel && sel.verificationStatus !== 'APPROVED') {
                  return (
                    <p className="text-[10px] text-amber-700 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      Vendor is pending verification. Product will be saved in DRAFT until vendor is approved.
                    </p>
                  );
                }
                return null;
              })()}
            </div>

            {/* 4. SKU & HSN Code */}
            <div>
              <label className="block text-ink/70 mb-1">SKU / Item Code</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. AAS-ATT-5KG"
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>

            <div>
              <label className="block text-ink/70 mb-1">
                HSN Code (Indian GST) *
              </label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 1006"
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] focus:outline-none focus:ring-2 focus:ring-secondary font-mono text-xs"
              />
              <p className="text-[10px] text-ink/50 mt-0.5 truncate" title={statutoryGst.description}>
                {statutoryGst.description}
              </p>
            </div>

            {/* 5. Brand with conditional Other input */}
            <div className="space-y-2">
              <div>
                <label className="block text-ink/70 mb-1">Brand Name *</label>
                <CustomSelect
                  value={brandChoice}
                  onChange={(e) => setBrandChoice(e.target.value)}
                  className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] bg-white focus:outline-none focus:ring-2 focus:ring-secondary"
                >
                  {AVAILABLE_BRANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </CustomSelect>
              </div>

              {brandChoice === 'Other' && (
                <div className="animate-fade-in">
                  <label className="block text-[11px] font-medium text-secondary mb-1">
                    Custom Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customBrand}
                    onChange={(e) => setCustomBrand(e.target.value)}
                    placeholder="Enter brand name (e.g. Lakme, Nivea, Mamaearth)"
                    className="w-full h-[36px] px-3 rounded-lg border border-secondary/40 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 bg-secondary/5 text-ink text-xs transition-all"
                    autoFocus
                  />
                </div>
              )}
            </div>

            {/* 6. Measurement Unit */}
            <div>
              <label className="block text-ink/70 mb-1">Measurement Unit</label>
              <CustomSelect
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] bg-white focus:outline-none focus:ring-2 focus:ring-secondary"
              >
                <option value="1 kg">1 kg</option>
                <option value="5 kg">5 kg</option>
                <option value="500 g">500 g</option>
                <option value="1 L">1 L</option>
                <option value="500 ml">500 ml</option>
                <option value="1 Pack">1 Pack</option>
                <option value="12-Pack">12-Pack</option>
                <option value="1 Piece">1 Piece</option>
              </CustomSelect>
            </div>

            {/* 7. MRP */}
            <div>
              <label className="block text-ink/70 mb-1">MRP (₹) *</label>
              <input
                type="number"
                min="0"
                required
                value={mrp}
                onChange={(e) => setMrp(Number(e.target.value))}
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>

            {/* 8. Sale Price */}
            <div>
              <label className="block text-ink/70 mb-1">Sale Price (₹) *</label>
              <input
                type="number"
                min="0"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(Number(e.target.value))}
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>

            {/* Indian GST Tax Calculation Breakdown Banner */}
            <div className="sm:col-span-2 p-3 rounded-xl bg-neutral/60 border border-primary/10 flex items-center justify-between text-xs animate-fade-in">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                    statutoryGst.slab === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : statutoryGst.slab === 5
                      ? 'bg-blue-100 text-blue-800'
                      : statutoryGst.slab === 12
                      ? 'bg-amber-100 text-amber-800'
                      : statutoryGst.slab === 18
                      ? 'bg-purple-100 text-purple-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  GST {statutoryGst.slab}%
                </span>
                <span className="text-ink/75 font-medium">
                  {statutoryGst.slab === 0
                    ? 'Nil Rated / Tax Exempt under Indian GST'
                    : `Statutory GST slab for ${category || 'Category'}`}
                </span>
              </div>
              <span className="font-semibold text-ink">
                {statutoryGst.slab === 0
                  ? '₹0.00 Tax'
                  : `₹${(Math.round(salePrice * (statutoryGst.slab / 100) * 100) / 100).toFixed(2)} GST`}
              </span>
            </div>

            {/* 9. Status Select */}
            <div className="sm:col-span-2">
              <label className="block text-ink/70 mb-1">Catalogue Status</label>
              <CustomSelect
                value={status}
                onChange={(e) => setStatus(e.target.value as Product['status'])}
                className="w-full h-[38px] px-3 rounded-lg border border-black/[0.12] bg-white focus:outline-none focus:ring-2 focus:ring-secondary"
              >
                <option value="Active">Active</option>
                <option value="Pending approval">Pending approval</option>
                <option value="Inactive">Inactive</option>
              </CustomSelect>
            </div>

            {/* 10. Description (Full width) */}
            <div className="sm:col-span-2">
              <label className="block text-ink/70 mb-1">Product Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description of ingredients, pack size, storage details..."
                className="w-full p-2.5 rounded-lg border border-black/[0.12] focus:outline-none focus:ring-2 focus:ring-secondary resize-none"
              />
            </div>

            {/* 11. Image Upload Box (Cloudinary Supported with live preview) */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-ink/70 text-xs">Product Image</label>
                {imageUrl && !isUploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-[11px] text-red-600 hover:text-red-700 flex items-center gap-1 font-sans transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {/* Hidden real file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/jpg"
                className="hidden"
                onChange={handleFileChange}
              />

              {imageUrl ? (
                <div className="w-full border border-primary/20 bg-neutral/20 rounded-[16px] p-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={imageUrl}
                      alt="Product preview"
                      className="w-14 h-14 rounded-[12px] object-cover border border-primary/10 bg-white flex-shrink-0 shadow-sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">
                        Product image attached
                      </p>
                      <p className="text-[10px] text-ink/50 truncate mt-0.5">
                        {imageUrl.startsWith('data:') ? 'Local preview saved' : 'Cloudinary URL linked'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="px-3 py-1.5 rounded-lg border border-primary/20 text-xs font-sans text-primary bg-white hover:bg-neutral transition-colors flex items-center gap-1.5 flex-shrink-0 shadow-sm"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Change Image</span>
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`w-full border-2 border-dashed ${
                    isDragging
                      ? 'border-secondary bg-secondary/10'
                      : isUploading
                      ? 'border-secondary/50 bg-secondary/5 cursor-wait'
                      : 'border-primary/15 hover:border-primary/40 bg-white/70 cursor-pointer'
                  } rounded-[16px] p-4 flex items-center justify-center gap-4 transition-all group`}
                >
                  <div className="w-12 h-12 rounded-[12px] bg-neutral flex items-center justify-center border border-primary/10 flex-shrink-0">
                    {isUploading ? (
                      <Loader2 className="w-5 h-5 text-secondary animate-spin" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-ink/60 group-hover:text-ink transition-colors" />
                    )}
                  </div>
                  <div className="text-left">
                    <span className="text-xs font-normal text-ink block">
                      {isUploading
                        ? 'Uploading image to Cloudinary...'
                        : 'Click to browse or drop product PNG / JPG'}
                    </span>
                    <span className="text-[11px] text-ink/50 block mt-0.5">
                      {isUploading ? 'Optimizing and attaching...' : 'Recommended 600x600 px'}
                    </span>
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="text-[11px] text-red-500 mt-1 font-sans">{uploadError}</p>
              )}
            </div>

            {/* 12. Visibility Toggle */}
            <div className="sm:col-span-2 flex items-center justify-between p-3 rounded-[12px] bg-black/[0.03] border border-primary/10">
              <div>
                <span className="font-normal text-ink block">Product Visibility</span>
                <span className="text-[11px] text-ink/50 block">
                  Active products appear live in the customer mobile app
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsActive(!isActive)}
                className={`w-12 h-6 rounded-full transition-colors relative p-0.5 focus:outline-none focus:ring-2 focus:ring-secondary ${
                  isActive ? 'bg-primary' : 'bg-primary/20'
                }`}
                aria-pressed={isActive}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    isActive ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            </div>
          </div>

          {/* Modal Footer (Pinned at bottom, always visible) */}
          <div className="p-[16px_24px] border-t border-primary/10 bg-white flex flex-col gap-2 flex-shrink-0">
            {formError && (
              <div className="p-2.5 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full text-xs font-sans bg-white border border-primary/25 text-primary hover:bg-neutral transition-all font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploading || isSubmitting}
                className="px-6 py-2.5 rounded-full text-xs font-sans bg-primary text-white font-medium hover:opacity-90 active:scale-95 transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Product...</span>
                  </>
                ) : (
                  <span>{isEditing ? 'Update Product' : 'Save Product'}</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
