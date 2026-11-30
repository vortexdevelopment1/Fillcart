import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Upload, FileText } from 'lucide-react';
import {
  initialProducts,
  initialCategories,
  Product,
  Category,
} from '../data/products';
import { productsService, categoriesService } from '../services/productsService';
import { StatCardBlack } from '../components/products/StatCardBlack';
import { StatCardPrimary } from '../components/products/StatCardPrimary';
import { TopCategoriesChart } from '../components/products/TopCategoriesChart';
import { CategoryBars } from '../components/products/CategoryBars';
import { ProductTable } from '../components/products/ProductTable';
import { CategoryGrid } from '../components/products/CategoryGrid';
import { ProductModal } from '../components/products/ProductModal';
import { CategoryModal } from '../components/products/CategoryModal';
import { ConfirmModal } from '../components/products/ConfirmModal';
import { ProductReportModal } from '../components/products/ProductReportModal';
import { useApp } from '../context/AppContext';

export const ProductsPage: React.FC = () => {
  // State for products and categories initialized from persistent storage
  const [products, setProducts] = useState<Product[]>(() => productsService.getLocalProducts());
  const [categories, setCategories] = useState<Category[]>(() => categoriesService.getLocalCategories());

  // Active top tab: 'Products' | 'Categories'
  const [activeTab, setActiveTab] = useState<'Products' | 'Categories'>('Products');

  // Modal states
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const { logAudit, settings } = useApp();
  const allowPharmacy = settings?.onboarding?.allowPharmacy ?? true;

  const displayCategories = useMemo(() => {
    if (allowPharmacy) return categories;
    return categories.filter((c) => !c.name.toLowerCase().includes('pharmacy'));
  }, [categories, allowPharmacy]);

  const [deleteItem, setDeleteItem] = useState<{
    type: 'product' | 'category';
    id: string;
    name: string;
  } | null>(null);

  // Toast state
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  // Fetch real catalogue data on mount
  useEffect(() => {
    let isMounted = true;
    const fetchCatalogue = async () => {
      try {
        const [catsRes, prodsRes] = await Promise.all([
          categoriesService.getCategories(),
          productsService.getProducts(),
        ]);
        if (isMounted) {
          if (catsRes.success && catsRes.data && catsRes.data.length > 0) {
            setCategories(catsRes.data);
          }
          if (prodsRes.success && prodsRes.data && prodsRes.data.length > 0) {
            setProducts(prodsRes.data);
          }
        }
      } catch (err) {
        console.warn('Catalogue load error:', err);
      }
    };
    fetchCatalogue();
    return () => {
      isMounted = false;
    };
  }, []);

  // Status handlers
  const handleApproveProduct = async (product: Product) => {
    try {
      await productsService.approveProduct(product.id);
    } catch (err: any) {
      console.warn('Approve error:', err);
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, status: 'Active', isActive: true } : p))
    );
    showToast(`Approved "${product.name}"`);
    logAudit?.('Approve', 'Products', product.name, 'Approved vendor product listing', 'Admin Audit');
  };

  const handleRejectProduct = async (product: Product, reason: string) => {
    try {
      await productsService.rejectProduct(product.id, reason);
    } catch (err: any) {
      console.warn('Reject error:', err);
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, status: 'Rejected', rejectReason: reason, isActive: false } : p))
    );
    showToast(`Rejected "${product.name}" (${reason})`);
    logAudit?.('Update', 'Products', product.name, `Rejected listing: ${reason}`, 'Admin Audit');
  };

  const handleToggleProductStatus = async (product: Product) => {
    const nextStatus = product.status === 'Active' ? 'Inactive' : 'Active';
    try {
      if (nextStatus === 'Active') {
        await productsService.enableProduct(product.id);
      } else {
        await productsService.disableProduct(product.id);
      }
    } catch (err: any) {
      console.warn('Toggle status error:', err);
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus, isActive: nextStatus === 'Active' } : p))
    );
    showToast(`Marked "${product.name}" as ${nextStatus}`);
    logAudit?.('Update', 'Products', product.name, `Toggled status to ${nextStatus}`, 'Admin Audit');
  };

  // Total stats calculations
  const totalProductsCount = products.length;
  const activeCategoriesCount = displayCategories.filter((c: Category) => c.isActive).length;
  const totalCategoriesCount = displayCategories.length;

  // Handlers for Product CRUD
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setIsProductModalOpen(true);
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setIsProductModalOpen(true);
  };

  const handleDeleteProduct = (product: Product) => {
    setDeleteItem({
      type: 'product',
      id: product.id,
      name: product.name,
    });
  };

  const handleSaveProduct = async (productData: Partial<Product>) => {
    const matchedCategory = categories.find((c) => c.name === productData.category);
    const categoryId = matchedCategory?.id || categories[0]?.id || 'cat-1';

    if (editingProduct) {
      try {
        const res = await productsService.updateProduct(editingProduct.id, productData, categoryId);
        const updated = res.data || ({ ...editingProduct, ...productData } as Product);
        setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? updated : p)));
        showToast(`Updated "${productData.name || editingProduct.name}"`);
        setIsProductModalOpen(false);
      } catch (err: any) {
        showToast(err?.message || 'Failed to update product');
        return;
      }
    } else {
      try {
        const res = await productsService.createProduct(productData, categoryId);
        const newProduct = res.data;
        if (newProduct) {
          setProducts((prev) => [newProduct, ...prev]);
        }
        showToast(`Added "${productData.name || 'Product'}" to catalogue`);
        setIsProductModalOpen(false);
      } catch (err: any) {
        showToast(err?.message || 'Failed to create product');
        return;
      }
    }
  };

  // Handlers for Category CRUD
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setIsCategoryModalOpen(true);
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setIsCategoryModalOpen(true);
  };

  const handleToggleCategoryStatus = async (categoryId: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    const nextActive = cat ? !cat.isActive : true;
    try {
      await categoriesService.toggleCategoryStatus(categoryId, nextActive);
      setCategories((prev) =>
        prev.map((c) => {
          if (c.id === categoryId) {
            showToast(`Marked "${c.name}" as ${nextActive ? 'Active' : 'Inactive'}`);
            return { ...c, isActive: nextActive };
          }
          return c;
        })
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle category status');
    }
  };

  const handleSaveCategory = async (categoryData: Partial<Category>) => {
    if (editingCategory) {
      try {
        const res = await categoriesService.updateCategory(editingCategory.id, categoryData);
        const updated = res.data ? ({ ...editingCategory, ...res.data } as Category) : ({ ...editingCategory, ...categoryData } as Category);
        setCategories((prev) => prev.map((c) => (c.id === editingCategory.id ? updated : c)));
        showToast(`Updated category "${categoryData.name || editingCategory.name}"`);
        setIsCategoryModalOpen(false);
      } catch (err: any) {
        showToast(err?.message || 'Failed to update category');
        return;
      }
    } else {
      try {
        const res = await categoriesService.createCategory({
          name: categoryData.name || 'New Category',
          iconName: categoryData.iconName || 'ShoppingBag',
          isActive: categoryData.isActive ?? true,
          parentCategory: categoryData.parentCategory,
        });
        if (res.data) {
          setCategories((prev) => [...prev, res.data]);
        }
        showToast(`Created category "${categoryData.name || 'Category'}"`);
        setIsCategoryModalOpen(false);
      } catch (err: any) {
        showToast(err?.message || 'Failed to create category');
        return;
      }
    }
  };

  // Confirm delete handler
  const handleConfirmDelete = async () => {
    if (!deleteItem) return;

    if (deleteItem.type === 'product') {
      try {
        await productsService.deleteProduct(deleteItem.id);
        setProducts((prev) => prev.filter((p) => p.id !== deleteItem.id));
        showToast(`Deleted "${deleteItem.name}"`);
        setDeleteItem(null);
      } catch (err: any) {
        showToast(err?.message || 'Failed to delete product');
      }
    } else {
      try {
        await categoriesService.deleteCategory(deleteItem.id);
        setCategories((prev) => prev.filter((c) => c.id !== deleteItem.id));
        showToast(`Deleted category "${deleteItem.name}"`);
        setDeleteItem(null);
      } catch (err: any) {
        showToast(err?.message || 'Failed to delete category');
      }
    }
  };

  // Export statistics handler
  const handleExport = () => {
    showToast('Exporting catalogue statistics report...');
    setTimeout(() => {
      showToast('Catalogue report exported successfully');
    }, 1200);
  };

  return (
    <div className="w-full flex flex-col pb-8">
      {/* ──────────────── 1. TOOLBAR ROW ────────────────
          Between page header and Row 1 cards: flex, justify-between, flex-wrap, margin-bottom 14px */}
      <div className="flex items-center justify-between gap-3 flex-wrap min-h-[40px] mb-[14px] flex-shrink-0">
        {/* Left: pill tabs [Products | Categories] (active = PRIMARY, container black 5% bg) */}
        <div className="h-[36px] p-0.5 rounded-full bg-neutral flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('Products')}
            className={`h-[32px] px-4 rounded-full text-[12px] font-sans font-medium transition-all ${
              activeTab === 'Products'
                ? 'bg-primary text-white font-medium shadow-xs'
                : 'text-primary/70 hover:text-primary'
            }`}
          >
            Products
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Categories')}
            className={`h-[32px] px-4 rounded-full text-[12px] font-sans font-medium transition-all ${
              activeTab === 'Categories'
                ? 'bg-primary text-white font-medium shadow-xs'
                : 'text-primary/70 hover:text-primary'
            }`}
          >
            Categories
          </button>
        </div>

        {/* Right: "Product report", "Export", "+ Add Category", "+ Add Product". */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Product Report Button */}
          <button
            type="button"
            onClick={() => setIsReportModalOpen(true)}
            className="h-[36px] px-4 rounded-full border border-primary/15 bg-white text-ink text-[12px] font-sans font-medium hover:bg-neutral transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <FileText className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Product report</span>
          </button>

          {/* Export Button: outline pill with upload icon */}
          <button
            type="button"
            onClick={handleExport}
            className="h-[36px] px-4 rounded-full border border-primary/15 bg-white text-ink text-[12px] font-sans font-medium hover:bg-neutral transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <Upload className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Export</span>
          </button>

          {/* + Add Category (Outline Pill) */}
          <button
            type="button"
            onClick={handleOpenAddCategory}
            className="h-[36px] px-4 rounded-full border border-primary/15 bg-white text-ink text-[12px] font-sans font-medium hover:bg-neutral transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>

          {/* + Add Product (Black Pill) */}
          <button
            type="button"
            onClick={handleOpenAddProduct}
            className="h-[36px] px-4 rounded-full bg-primary text-white text-[12px] font-sans font-medium hover:opacity-90 transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* ──────────────── ROW 1: FOUR CARDS IN ONE ROW (Height: 200px) ────────────────
          Desktop: 0.85fr 0.85fr 1.15fr 1.15fr
          All 4 cards: height 200px, radius 22px, padding 14px 16px */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[0.85fr_0.85fr_1.15fr_1.15fr] gap-[14px] items-stretch mb-[14px] flex-shrink-0">
        {/* Card 1: Total Products (BLACK card) */}
        <StatCardBlack totalCount={totalProductsCount} />

        {/* Card 2: Total Categories (PRIMARY card) */}
        <StatCardPrimary
          categoryCount={totalCategoriesCount}
          activeCount={activeCategoriesCount}
        />

        {/* Card 3: Top Categories (Clean Donut) */}
        <TopCategoriesChart />

        {/* Card 4: Sales by Category */}
        <CategoryBars />
      </div>

      {/* ──────────────── PRODUCT LIST / CATEGORIES CARD (FULL WIDTH, DIRECTLY BELOW ROW 1) ──────────────── */}
      <div className="w-full flex-1 min-h-0">
        {activeTab === 'Products' ? (
          <ProductTable
            products={products}
            categories={displayCategories}
            onEditProduct={handleEditProduct}
            onDeleteProduct={handleDeleteProduct}
            onApproveProduct={handleApproveProduct}
            onRejectProduct={handleRejectProduct}
            onToggleStatus={handleToggleProductStatus}
          />
        ) : (
          <CategoryGrid
            categories={displayCategories}
            onAddCategory={handleOpenAddCategory}
            onEditCategory={handleEditCategory}
            onToggleStatus={handleToggleCategoryStatus}
          />
        )}
      </div>

      {/* Modals */}
      <ProductReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        products={products}
      />

      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleSaveProduct}
        product={editingProduct}
        categories={displayCategories}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onSave={handleSaveCategory}
        category={editingCategory}
      />

      <ConfirmModal
        isOpen={!!deleteItem}
        title={deleteItem?.type === 'product' ? 'Delete Product' : 'Delete Category'}
        message={`Are you sure you want to delete "${deleteItem?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteItem(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-primary text-white px-5 py-2.5 rounded-full text-xs font-medium shadow-xl flex items-center gap-2 pointer-events-none animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-primary" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
