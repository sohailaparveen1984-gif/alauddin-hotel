import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, Tag, X } from 'lucide-react';
import { api } from '../lib/api';
import type {
  AdminOrder,
  DiningMode,
  MenuItem,
  PaymentMethod,
  PublicSiteConfig,
} from '../types/restaurant';

interface OrderDishModalProps {
  open: boolean;
  initialDish: MenuItem | null;
  menuItems: MenuItem[];
  publicConfig: PublicSiteConfig | null;
  onClose: () => void;
}

export const OrderDishModal: React.FC<OrderDishModalProps> = ({
  open,
  initialDish,
  menuItems,
  publicConfig,
  onClose,
}) => {
  const availableItems = useMemo(
    () => menuItems.filter((item) => item.is_available),
    [menuItems]
  );

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [diningMode, setDiningMode] = useState<DiningMode>('Dine-In');
  const [tableOrAddress, setTableOrAddress] = useState('Table 01');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    title: string;
    discountPercent: number;
  } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<AdminOrder | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmedOrder(null);
    setError(null);
    setCouponFeedback(null);
    setAppliedCoupon(null);
    setCouponInput('');
    if (initialDish && initialDish.is_available) {
      setQuantities({ [initialDish.id]: 1 });
    } else if (availableItems[0]) {
      setQuantities({ [availableItems[0].id]: 1 });
    } else {
      setQuantities({});
    }
  }, [open, initialDish, availableItems]);

  const selectedLines = useMemo(() => {
    return availableItems
      .map((item) => ({
        item,
        quantity: quantities[item.id] ?? 0,
      }))
      .filter((line) => line.quantity > 0);
  }, [availableItems, quantities]);

  const subtotal = useMemo(
    () =>
      selectedLines.reduce((sum, line) => sum + line.item.price * line.quantity, 0),
    [selectedLines]
  );

  const discountAmount = appliedCoupon
    ? Math.round((subtotal * appliedCoupon.discountPercent) / 100)
    : 0;
  const taxPercent = publicConfig?.taxPercent ?? 5;
  const currencySymbol = publicConfig?.currencySymbol || '₹';
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxableBase * taxPercent) / 100);
  const totalAmount = taxableBase + taxAmount;

  if (!open) return null;

  const adjustQuantity = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const nextQty = Math.min(20, Math.max(0, (prev[itemId] ?? 0) + delta));
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[itemId];
      } else {
        next[itemId] = nextQty;
      }
      return next;
    });
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponFeedback({ tone: 'err', text: 'Enter a promo code to apply.' });
      return;
    }
    setValidatingCoupon(true);
    setCouponFeedback(null);
    try {
      const result = await api.validateOfferCode(code, subtotal);
      setAppliedCoupon({
        code: result.code,
        title: result.title,
        discountPercent: result.discountPercent,
      });
      setCouponFeedback({
        tone: 'ok',
        text: `${result.code} applied (${result.discountPercent}% off — ${result.title})`,
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Promo code is not valid.',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleDiningModeChange = (nextMode: DiningMode) => {
    setDiningMode(nextMode);
    if (nextMode === 'Dine-In' && (!tableOrAddress || tableOrAddress.includes('Pickup') || tableOrAddress.includes('Hathras'))) {
      setTableOrAddress('Table 01');
    } else if (nextMode === 'Takeaway' && tableOrAddress.startsWith('Table')) {
      setTableOrAddress('Pickup Counter · 25 mins');
    } else if (nextMode === 'Delivery' && (tableOrAddress.startsWith('Table') || tableOrAddress.startsWith('Pickup'))) {
      setTableOrAddress('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedLines.length === 0) {
      setError('Please select at least one dish to place your order.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitPublicOrder({
        customer_name: customerName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        dining_mode: diningMode,
        table_or_address: tableOrAddress.trim(),
        payment_method: paymentMethod,
        coupon_code: appliedCoupon?.code || undefined,
        items: selectedLines.map((line) => ({
          menu_item_id: line.item.id,
          quantity: line.quantity,
        })),
        website: websiteHoneypot,
      });
      setConfirmedOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place your order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-order-modal-title"
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFF8E9] border border-[#291B17]/20 w-full max-w-2xl p-5 sm:p-7 space-y-5 my-auto shadow-2xl text-[#291B17]">
        <div className="flex items-start justify-between gap-4 border-b border-[#291B17]/15 pb-4">
          <div>
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#641D26] font-semibold">
              Royal Dastarkhwan Kitchen
            </p>
            <h2
              id="public-order-modal-title"
              className="font-serif text-2xl sm:text-3xl font-semibold text-[#291B17] mt-0.5"
            >
              {confirmedOrder ? 'Order Received' : 'Place Your Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order dialog"
            className="p-1.5 text-[#291B17]/60 hover:text-[#641D26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div data-testid="order-confirmation" className="space-y-6">
            <div className="flex items-start gap-4 bg-[#F6EEDC] border border-[#291B17]/15 p-5">
              <div className="w-11 h-11 bg-[#641D26] text-[#FFF8E9] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-mono font-semibold text-[#641D26] uppercase tracking-wider">
                  Order Reference #{confirmedOrder.orderCode}
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#291B17]">
                  Sent to the Alauddin Hotel Kitchen
                </h3>
                <p className="text-sm text-[#291B17]/75">
                  Your dishes are queued for preparation ({confirmedOrder.diningMode} ·{' '}
                  {confirmedOrder.tableOrAddress}).
                </p>
              </div>
            </div>

            <div className="border border-[#291B17]/15 bg-[#FFFDF8] p-4 space-y-2 text-sm">
              {confirmedOrder.items.map((line, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span>
                    {line.quantity} × {line.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {(line.quantity * line.unitPrice).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
              <div className="border-t border-[#291B17]/12 pt-2 mt-2 space-y-1 text-xs text-[#291B17]/75">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {confirmedOrder.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {confirmedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-800 font-medium">
                    <span>Promo Discount</span>
                    <span className="font-mono tabular-nums">
                      -{currencySymbol}
                      {confirmedOrder.discount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>GST ({taxPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {confirmedOrder.tax.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#291B17]/15 text-base font-semibold text-[#641D26]">
                  <span>Total Payable ({confirmedOrder.paymentMethod})</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {confirmedOrder.total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-7 py-3 bg-[#141212] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#641D26] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {error && (
              <div
                role="alert"
                className="border border-[#641D26] bg-[#641D26]/10 px-4 py-3 text-sm text-[#641D26]"
              >
                {error}
              </div>
            )}

            {/* Honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="order-website">Website</label>
              <input
                id="order-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={websiteHoneypot}
                onChange={(e) => setWebsiteHoneypot(e.target.value)}
              />
            </div>

            {/* Dish Selector */}
            <div className="space-y-2.5">
              <p className="text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80">
                Select Dishes
              </p>
              {availableItems.length === 0 ? (
                <p className="text-sm text-[#291B17]/70 py-4 border border-[#291B17]/15 bg-[#F6EEDC] px-4">
                  No dishes are currently marked available for online ordering.
                </p>
              ) : (
                <div className="divide-y divide-[#291B17]/10 border border-[#291B17]/15 bg-[#FFFDF8]">
                  {availableItems.map((dish) => {
                    const qty = quantities[dish.id] ?? 0;
                    return (
                      <div
                        key={dish.id}
                        className="px-4 py-3 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="font-serif text-lg font-semibold text-[#291B17] truncate">
                            {dish.name}
                          </p>
                          <p className="text-xs font-mono text-[#641D26] font-semibold tabular-nums">
                            {currencySymbol}
                            {dish.price.toLocaleString('en-IN')}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustQuantity(dish.id, -1)}
                            disabled={qty === 0}
                            aria-label={`Decrease quantity of ${dish.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center border border-[#291B17]/20 text-[#291B17] hover:border-[#641D26] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            data-testid={`order-qty-${dish.id}`}
                            className="w-7 text-center font-mono text-sm font-semibold tabular-nums"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQuantity(dish.id, 1)}
                            aria-label={`Increase quantity of ${dish.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center border border-[#291B17]/20 text-[#291B17] hover:border-[#641D26] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Guest Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="order-customer-name"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="order-customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tariq Mahmood"
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                />
              </div>
              <div>
                <label
                  htmlFor="order-customer-phone"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  Phone Number *
                </label>
                <input
                  id="order-customer-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98110 48927"
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="order-dining-mode"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  Dining Mode *
                </label>
                <select
                  id="order-dining-mode"
                  value={diningMode}
                  onChange={(e) => handleDiningModeChange(e.target.value as DiningMode)}
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                >
                  <option value="Dine-In">Dine-In</option>
                  <option value="Takeaway">Takeaway</option>
                  <option value="Delivery">Delivery</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="order-table-address"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  {diningMode === 'Delivery'
                    ? 'Delivery Address *'
                    : diningMode === 'Takeaway'
                    ? 'Pickup Note / Time *'
                    : 'Table Number *'}
                </label>
                <input
                  id="order-table-address"
                  type="text"
                  required
                  value={tableOrAddress}
                  onChange={(e) => setTableOrAddress(e.target.value)}
                  placeholder={
                    diningMode === 'Delivery'
                      ? 'House/Street near Hathras...'
                      : diningMode === 'Takeaway'
                      ? 'Pickup at 8:00 PM'
                      : 'Table 04'
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="order-payment-method"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  Payment Preference
                </label>
                <select
                  id="order-payment-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                >
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="order-email"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1"
                >
                  Email (Optional)
                </label>
                <input
                  id="order-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FFFDF8] border border-[#291B17]/20 text-sm focus:outline-none focus:border-[#641D26]"
                />
              </div>
            </div>

            {/* Promo Code + Totals */}
            <div className="bg-[#F6EEDC] border border-[#291B17]/15 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-[#641D26]/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Have a promo code?"
                    aria-label="Promo code"
                    className="w-full pl-9 pr-3 py-2 bg-[#FFFDF8] border border-[#291B17]/20 text-xs font-mono uppercase focus:outline-none focus:border-[#641D26]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={validatingCoupon || subtotal === 0}
                  className="px-4 py-2 border border-[#291B17] bg-[#FFF8E9] text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] hover:text-[#FFF8E9] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {validatingCoupon ? 'Checking...' : 'Apply'}
                </button>
              </div>

              {couponFeedback && (
                <p
                  className={`text-xs font-medium ${
                    couponFeedback.tone === 'ok' ? 'text-emerald-800' : 'text-[#641D26]'
                  }`}
                >
                  {couponFeedback.text}
                </p>
              )}

              <div className="border-t border-[#291B17]/12 pt-3 space-y-1 text-xs">
                <div className="flex justify-between text-[#291B17]/75">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {discountAmount > 0 && appliedCoupon && (
                  <div className="flex justify-between text-emerald-800 font-medium">
                    <span>
                      Coupon ({appliedCoupon.code} · {appliedCoupon.discountPercent}%)
                    </span>
                    <span className="font-mono tabular-nums">
                      -{currencySymbol}
                      {discountAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#291B17]/75">
                  <span>GST ({taxPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {taxAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#291B17]/15 text-base font-semibold text-[#641D26]">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums">
                    {currencySymbol}
                    {totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 border border-[#291B17]/25 text-xs font-semibold tracking-[0.14em] uppercase text-[#291B17] hover:border-[#291B17] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || selectedLines.length === 0}
                className="px-7 py-3 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#141212] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Placing Order...' : 'Confirm Order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
