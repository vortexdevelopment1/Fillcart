import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../lib/context/CartContext.jsx";
import { getProductImage } from "../../lib/utils/productImages.js";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import Logo from "../../components/common/Logo.jsx";
import customerService from "../../services/customerService.js";
import {
  Trash2, Plus, Minus, ShoppingCart,
  Percent, ArrowLeft, AlertCircle, Sparkles, ChevronRight
} from "lucide-react";

export default function CartPage() {
  const {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartCount,
    cartTotal,
    cartSavings,
    deliveryFee: ctxDeliveryFee,
    tax: ctxTax,
    discount: ctxDiscount,
    grandTotal: ctxGrandTotal,
    appliedCoupon: ctxAppliedCoupon,
    applyCoupon: ctxApplyCoupon,
    removeCoupon: ctxRemoveCoupon,
    user
  } = useCart();

  const navigate = useNavigate();

  // Promo code states
  const [promoCode, setPromoCode] = useState("");
  const [localPromo, setLocalPromo] = useState(() => {
    const saved = typeof window !== "undefined" ? sessionStorage.getItem("fillcart_applied_coupon") : null;
    if (saved === "FILLCARTS20") {
      return { code: "FILLCARTS20", type: "percent", value: 20, description: "20% off on all items" };
    }
    if (saved === "FREEDEL") {
      return { code: "FREEDEL", type: "freedel", value: 0, description: "Free delivery applied" };
    }
    if (saved === "WELCOME100") {
      return { code: "WELCOME100", type: "flat", value: 100, description: "Flat ₹100 off on orders above ₹500" };
    }
    return saved ? { code: saved, type: "custom", value: 0, description: "Coupon applied" } : null;
  });
  const [promoError, setPromoError] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);

  const appliedPromo = user && ctxAppliedCoupon
    ? {
        code: ctxAppliedCoupon.code,
        description: ctxAppliedCoupon.description || `Coupon ${ctxAppliedCoupon.code} applied`,
        value: ctxAppliedCoupon.discountValue,
      }
    : localPromo;

  const [pastItems, setPastItems] = useState([]);

  // Fetch unique items from past orders
  useEffect(() => {
    const loadPastItems = async () => {
      if (user) {
        try {
          const res = await customerService.getOrders({ limit: 10 });
          const ordersList = res?.orders || [];
          const itemsMap = new Map();
          ordersList.forEach((order) => {
            if (Array.isArray(order.items)) {
              order.items.forEach((item) => {
                const key = item.productId || item.id || item.name;
                itemsMap.set(key, item);
              });
            }
          });
          setPastItems(Array.from(itemsMap.values()));
        } catch (e) {
          if (e?.status !== 401 && e?.response?.status !== 401) {
            console.error("Failed to load purchase history", e);
          }
        }
      }
    };
    loadPastItems();
  }, [user]);

  // Promo code handlers
  const handleApplyPromo = async (e) => {
    e.preventDefault();
    setPromoError("");
    const cleanCode = promoCode.trim().toUpperCase();

    if (!cleanCode) {
      setPromoError("Please enter a promo code.");
      return;
    }

    if (user && typeof ctxApplyCoupon === "function") {
      setPromoLoading(true);
      try {
        await ctxApplyCoupon(cleanCode);
        setPromoCode("");
        sessionStorage.setItem("fillcart_applied_coupon", cleanCode);
      } catch (err) {
        setPromoError(err?.message || "Invalid or ineligible coupon code.");
      } finally {
        setPromoLoading(false);
      }
      return;
    }

    // Guest fallback
    if (cleanCode === "FILLCARTS20") {
      setLocalPromo({ code: "FILLCARTS20", type: "percent", value: 20, description: "20% off on all items" });
      setPromoCode("");
      sessionStorage.setItem("fillcart_applied_coupon", "FILLCARTS20");
    } else if (cleanCode === "WELCOME100") {
      if (cartTotal >= 500) {
        setLocalPromo({ code: "WELCOME100", type: "flat", value: 100, description: "Flat ₹100 off on orders above ₹500" });
        setPromoCode("");
        sessionStorage.setItem("fillcart_applied_coupon", "WELCOME100");
      } else {
        setPromoError("This coupon is only applicable for orders above ₹500.");
      }
    } else if (cleanCode === "FREEDEL") {
      setLocalPromo({ code: "FREEDEL", type: "freedel", value: 0, description: "Free delivery applied" });
      setPromoCode("");
      sessionStorage.setItem("fillcart_applied_coupon", "FREEDEL");
    } else {
      setPromoError("Invalid coupon code. Try 'FILLCARTS20' or 'FREEDEL'.");
    }
  };

  const handleRemovePromo = async () => {
    if (user && typeof ctxRemoveCoupon === "function") {
      try {
        await ctxRemoveCoupon();
      } catch (e) {
        console.warn("Could not remove server coupon:", e);
      }
    }
    setLocalPromo(null);
    sessionStorage.removeItem("fillcart_applied_coupon");
  };

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;
    if (!user) {
      navigate("/login?redirect=/checkout&returnTo=/checkout");
      return;
    }
    navigate("/checkout");
  };

  const deliveryThreshold = 299;
  const standardDeliveryFee = 39;
  const taxesAndHandling = user ? ctxTax : 15;

  // Compute delivery fee
  const isFreeDelivery = user
    ? ctxDeliveryFee === 0 && cartTotal > 0
    : cartTotal >= deliveryThreshold || (appliedPromo && appliedPromo.code === "FREEDEL");
  const deliveryFee = user
    ? ctxDeliveryFee
    : cartTotal === 0
    ? 0
    : isFreeDelivery
    ? 0
    : standardDeliveryFee;

  // Compute discount
  let discount = user ? ctxDiscount : 0;
  if (!user && appliedPromo) {
    if (appliedPromo.type === "percent") {
      discount = Math.round(cartTotal * (appliedPromo.value / 100));
    } else if (appliedPromo.type === "flat") {
      discount = Math.min(cartTotal, appliedPromo.value);
    }
  }

  const grandTotal = user
    ? ctxGrandTotal
    : Math.max(0, cartTotal - discount + deliveryFee + taxesAndHandling);
  const totalSavingsAmount =
    cartSavings + discount + (isFreeDelivery && cartTotal > 0 ? standardDeliveryFee : 0);

  return (
    <div className="bg-white min-h-screen text-[#111925] font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
      <Navbar />

      {/* Breadcrumb / Back button */}
      <div className="bg-white border-b border-[#ECEEF2]">
        <div className="max-w-[1216px] mx-auto px-6 py-3.5 flex items-center gap-3">
          <Link to="/categories" className="flex items-center gap-1.5 text-sm text-[#6B7280] font-bold hover:text-[#111925] transition-colors">
            <ArrowLeft size={16} /> Continue Shopping
          </Link>
        </div>
      </div>

      <main className="max-w-[1216px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111925] mb-6 sm:mb-8">
          Your Cart
        </h1>

        {cart.length === 0 ? (
          /* Empty Cart State */
          <div className="bg-white border border-[#ECEEF2] rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8 shadow-sm">
            <div className="flex justify-center mb-6">
              <Logo size="default" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#111925] mb-2">Your cart is empty</h2>
            <p className="text-[#6B7280] mb-8 max-w-sm mx-auto font-medium">
              Looks like you haven't added anything to your cart yet. Browse our categories and grab some fresh items!
            </p>
            <Link
              to="/categories"
              className="inline-flex items-center gap-2 bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-8 py-3.5 rounded-full shadow-lg transition-all hover:-translate-y-0.5"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          /* Active Cart State */
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 sm:gap-8 items-start">

            {/* Left Column: Items, Address, Payments */}
            <div className="space-y-6">

              {/* Cart Items List */}
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-4 sm:p-6 shadow-sm">
                <div className="flex justify-between items-center pb-4 border-b border-[#ECEEF2] mb-4">
                  <h2 className="font-extrabold text-lg text-[#111925] flex items-center gap-2">
                    <ShoppingCart size={20} className="text-[#111925]" />
                    <span>Items in Cart</span>
                    <span className="text-sm font-bold text-[#111925] bg-[#FCF4E3] border border-[#FEC201]/40 px-2.5 py-0.5 rounded-full">{cartCount}</span>
                  </h2>
                  <button
                    onClick={clearCart}
                    className="text-xs text-[#6B7280] hover:text-rose-600 font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>

                <div className="divide-y divide-[#ECEEF2]">
                  {cart.map((item) => (
                    <div key={item.id} className="py-4 flex flex-col sm:flex-row lg:flex-row gap-3 sm:gap-4 items-start sm:items-center lg:items-center">
                      <div className="flex items-start gap-3 w-full sm:w-auto sm:flex-1 min-w-0">
                        <div className="w-16 h-16 rounded-xl bg-[#F4F5F8] border border-[#ECEEF2] overflow-hidden shrink-0">
                          <img
                            src={item.img && item.img.startsWith("http") ? item.img : getProductImage(item.name)}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-extrabold text-sm text-[#111925] line-clamp-2 sm:line-clamp-1">{item.name}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-sm font-extrabold text-[#111925] font-mono">₹{item.price}</span>
                            {item.mrp && item.mrp > item.price && (
                              <span className="text-xs text-[#6B7280] line-through">₹{item.mrp}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Controls and Price row (stacked below sm, inline on sm/lg) */}
                      <div className="flex items-center justify-between w-full sm:w-auto gap-4 shrink-0 pl-[76px] sm:pl-0">
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-1.5 bg-[#F4F5F8] border border-[#ECEEF2] rounded-full p-1">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-7 h-7 rounded-full bg-white text-[#111925] flex items-center justify-center hover:bg-[#FCF4E3] transition-colors shadow-2xs cursor-pointer"
                          >
                            {item.quantity === 1 ? <Trash2 size={13} className="text-rose-600" /> : <Minus size={13} />}
                          </button>
                          <span className="w-6 text-center text-xs font-black text-[#111925] font-mono">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-7 h-7 rounded-full bg-[#FEC201] text-[#111925] flex items-center justify-center hover:bg-[#F5B800] transition-colors shadow-2xs cursor-pointer font-bold"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        {/* Item Subtotal */}
                        <div className="text-right min-w-[70px]">
                          <span className="text-sm font-black text-[#111925] font-mono">₹{item.price * item.quantity}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Buy It Again Section */}
                {user && pastItems.length > 0 && (
                  <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm mt-6">
                    <h3 className="font-extrabold text-sm text-[#111925] mb-4 flex items-center gap-1.5 uppercase tracking-wide">
                      <Sparkles size={14} className="text-[#FEC201]" /> From Your Purchase History
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {pastItems.slice(0, 4).map((item) => (
                        <div key={item.id} className="border border-[#ECEEF2] rounded-2xl p-3 flex flex-col justify-between hover:shadow-md transition-shadow">
                          <div>
                            <div className="w-full aspect-square rounded-xl bg-[#F4F5F8] overflow-hidden mb-2">
                              <img
                                src={item.img?.startsWith("http") ? item.img : `https://picsum.photos/seed/${item.img || "item"}/150/150`}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <h4 className="text-xs font-bold text-[#111925] line-clamp-1">{item.name}</h4>
                            <span className="text-xs font-extrabold text-[#111925] block mt-1 font-mono">₹{item.price}</span>
                          </div>
                          <button
                            onClick={() => addToCart(item)}
                            className="w-full bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] text-[10px] font-extrabold py-2 rounded-full mt-3 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus size={10} /> Buy Again
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Pricing Summary & Promos */}
            <div className="space-y-6 sticky top-24">

              {/* Promo Code Card */}
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-5 shadow-sm">
                <h3 className="font-extrabold text-sm text-[#111925] mb-3 flex items-center gap-1.5">
                  <Percent size={15} className="text-[#FEC201]" /> Apply Coupon
                </h3>

                {appliedPromo ? (
                  <div className="bg-[#FCF4E3] border border-[#FEC201]/40 rounded-2xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-[#111925] flex items-center gap-1">
                        Code <span className="bg-white px-1.5 py-0.5 rounded border border-[#FEC201]">{appliedPromo.code}</span> Applied!
                      </div>
                      <div className="text-[11px] text-[#6B7280] font-semibold mt-0.5">{appliedPromo.description}</div>
                    </div>
                    <button
                      onClick={handleRemovePromo}
                      className="text-xs text-[#6B7280] hover:text-rose-600 font-extrabold ml-2 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. FILLCARTS20"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-full px-4 py-2 text-sm font-semibold outline-none flex-1 focus:border-[#FEC201] transition-colors uppercase text-[#111925]"
                    />
                    <button
                      type="submit"
                      disabled={promoLoading}
                      className="bg-[#FEC201] hover:bg-[#F5B800] disabled:opacity-50 text-[#111925] text-xs font-extrabold rounded-full px-5 py-2 transition-colors cursor-pointer shadow-xs"
                    >
                      {promoLoading ? "..." : "Apply"}
                    </button>
                  </form>
                )}
                {promoError && (
                  <div className="text-rose-600 text-[11px] font-bold mt-2 flex items-center gap-1">
                    <AlertCircle size={11} /> {promoError}
                  </div>
                )}

                {!appliedPromo && (
                  <div className="mt-3.5 bg-[#F4F5F8] rounded-2xl p-3 border border-[#ECEEF2]">
                    <div className="text-[11px] font-extrabold text-[#111925] uppercase tracking-wider mb-1">Available Coupons</div>
                    <ul className="space-y-1.5 text-xs text-[#6B7280] font-medium">
                      <li className="flex justify-between items-center">
                        <span>🏷️ <strong className="font-bold text-[#111925]">FILLCARTS20</strong> (20% Off)</span>
                        <button
                          onClick={() => { setPromoCode("FILLCARTS20"); setPromoError(""); }}
                          className="text-[10px] font-bold text-[#111925] hover:underline cursor-pointer"
                        >
                          Tap to use
                        </button>
                      </li>
                      <li className="flex justify-between items-center">
                        <span>🏷️ <strong className="font-bold text-[#111925]">FREEDEL</strong> (Free delivery)</span>
                        <button
                          onClick={() => { setPromoCode("FREEDEL"); setPromoError(""); }}
                          className="text-[10px] font-bold text-[#111925] hover:underline cursor-pointer"
                        >
                          Tap to use
                        </button>
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Delivery Progress Bar threshold indicator */}
              {!isFreeDelivery && cartTotal > 0 && (
                <div className="bg-[#FCF4E3] border border-[#FEC201]/40 rounded-3xl p-5 shadow-sm text-center">
                  <div className="flex justify-between text-xs font-extrabold text-[#111925] mb-1.5">
                    <span className="flex items-center gap-1">🚚 Delivery Fee: ₹39</span>
                    <span>Add ₹{deliveryThreshold - cartTotal} more for FREE delivery</span>
                  </div>
                  <div className="w-full bg-white h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-[#FEC201] h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (cartTotal / deliveryThreshold) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#6B7280] mt-2 font-semibold">
                    Tip: Add a small snack or drink to waive the delivery charges!
                  </p>
                </div>
              )}

              {/* Bill Details */}
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="font-extrabold text-base text-[#111925] border-b border-[#ECEEF2] pb-3">
                  Bill Summary
                </h3>

                <div className="space-y-2.5 text-sm font-semibold text-[#6B7280]">
                  <div className="flex justify-between">
                    <span>Item Total</span>
                    <span className="text-[#111925] font-mono font-bold">₹{cartTotal}</span>
                  </div>

                  {discount > 0 && (
                    <div className="flex justify-between text-[#0F8A43] font-bold">
                      <span>Promo Discount</span>
                      <span className="font-mono">-₹{discount}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Delivery Partner Fee</span>
                    <span className="text-[#111925]">
                      {deliveryFee === 0 ? (
                        <span className="text-[#0F8A43] font-bold">FREE</span>
                      ) : (
                        <span className="font-mono">₹{deliveryFee}</span>
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span>Taxes & Handling Charges</span>
                    <span className="text-[#111925] font-mono">₹{taxesAndHandling}</span>
                  </div>
                </div>

                <div className="border-t border-dashed border-[#ECEEF2] pt-4 flex justify-between items-center">
                  <span className="font-extrabold text-base text-[#111925]">Grand Total</span>
                  <span className="font-black text-xl text-[#111925] font-mono">₹{grandTotal}</span>
                </div>

                {totalSavingsAmount > 0 && (
                  <div className="bg-[#FCF4E3] text-[#111925] text-xs font-extrabold p-3 rounded-2xl flex items-center gap-2 justify-center border border-[#FEC201]/40">
                    🎉 You save ₹{totalSavingsAmount} on this order!
                  </div>
                )}

                <button
                  onClick={handleProceedToCheckout}
                  disabled={cart.length === 0}
                  className="w-full bg-[#FEC201] hover:bg-[#F5B800] disabled:opacity-40 text-[#111925] font-extrabold py-4 rounded-full text-base transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  Proceed to Checkout · ₹{grandTotal}
                </button>
              </div>

            </div>

          </div>
        )}
      </main>

      <Footer />

      {/* CSS Anim keyframe injection */}
      <style>{`
        @keyframes scaleUp {
          from {
            transform: scale(0.95);
            opacity: 0;
          }
          to {
            transform: scale(1);
            opacity: 1;
          }
        }
      `}</style>

    </div>
  );
}
