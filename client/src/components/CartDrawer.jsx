import { useState } from 'preact/hooks';
import {
  apiFetch,
  buildUpiLink,
  buildWhatsAppReceiptUrl,
  calcWeightPrice,
  DELIVERY_SLOTS,
  formatWeight,
  getShopWhatsApp,
  PERIYAKULAM_ZONES,
} from '../api';
import { CheckIcon, CloseIcon } from './Icons';
import VegImage from './VegImage';

function loadSavedCustomer() {
  try {
    return JSON.parse(localStorage.getItem('hv_customer') || '{}');
  } catch {
    return {};
  }
}

const SLOTS = DELIVERY_SLOTS;

export default function CartDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onClearCart,
  selectedArea,
  settings,
  auth,
  defaultPhone,
  storeOpen = true,
  onNavigate,
}) {
  const saved = loadSavedCustomer();
  const availableSlots =
    Array.isArray(settings?.delivery_slots) && settings.delivery_slots.length > 0
      ? settings.delivery_slots
      : SLOTS;
  const [name, setName] = useState(saved.name || auth?.name || '');
  const [phone, setPhone] = useState(defaultPhone || auth?.phone || saved.phone || '');
  const [address, setAddress] = useState(saved.address || auth?.address || '');
  const [locality, setLocality] = useState(
    saved.locality || auth?.area || selectedArea?.name || PERIYAKULAM_ZONES[0]
  );
  const [landmark, setLandmark] = useState(saved.landmark || '');
  const [slot, setSlot] = useState(availableSlots[0]);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [ownerWhatsappUrl, setOwnerWhatsappUrl] = useState('');

  if (!open) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + calcWeightPrice(item.price_per_kg, item.weight_grams) * item.quantity,
    0
  );

  const freeAbove = Number(selectedArea?.free_above ?? settings.free_delivery_threshold ?? 199);
  const baseFee = Number(selectedArea?.delivery_fee ?? settings.default_delivery_fee ?? 20);
  const minOrder = Number(selectedArea?.min_order ?? settings.min_order_amount ?? 50);
  const areaOptions = settings.areas?.length
    ? settings.areas.map((a) => a.name)
    : PERIYAKULAM_ZONES;
  const effectiveLocality = areaOptions.includes(locality) ? locality : areaOptions[0];
  const deliveryFee = cart.length === 0 ? 0 : subtotal >= freeAbove ? 0 : baseFee;
  const total = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, freeAbove - subtotal);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (subtotal < minOrder) {
      setError(`Minimum order for ${selectedArea?.name || 'this area'} is ₹${minOrder}.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        phone: cleanPhone,
        address: address.trim(),
        landmark: landmark.trim(),
        locality: effectiveLocality,
        delivery_slot: slot,
        payment_method: paymentMethod,
        items: cart.map((item) => ({
          product_id: item.vegetable_id,
          weight_grams: item.weight_grams,
          quantity: item.quantity,
        })),
      };
      const data = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      localStorage.setItem(
        'hv_customer',
        JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          locality: effectiveLocality,
          landmark: landmark.trim(),
        })
      );

      setPlacedOrder(data.order);
      setOwnerWhatsappUrl(data.ownerWhatsappUrl || '');
      onClearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCloseAll() {
    setPlacedOrder(null);
    setError('');
    onClose();
  }

  return (
    <div class="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
      <div class="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 class="text-lg font-bold text-slate-900">
            {placedOrder ? 'Order Receipt' : `Your Basket (${cart.reduce((s, i) => s + i.quantity, 0)})`}
          </h2>
          <button
            type="button"
            onClick={handleCloseAll}
            class="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close basket"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Body */}
        <div class="flex-1 overflow-y-auto p-4">
          {placedOrder ? (
            <div class="space-y-4">
              <div class="rounded-2xl border border-green-200 bg-green-50 p-4 text-center">
                <div class="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-white">
                  <CheckIcon className="w-6 h-6" />
                </div>
                <p class="text-xs font-semibold uppercase tracking-wider text-green-700">
                  Order Placed Successfully
                </p>
                <p class="mt-1 text-2xl font-extrabold text-slate-900">
                  {placedOrder.order_number}
                </p>
                <p class="mt-1 text-xs text-slate-600">
                  {placedOrder.delivery_slot} • {placedOrder.locality}
                </p>
              </div>

              {placedOrder.payment_method === 'UPI' && (
                <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p class="text-sm font-bold text-amber-900">
                    Pay via UPI (₹{placedOrder.total_amount})
                  </p>
                  <p class="mt-0.5 text-xs text-amber-800">
                    UPI ID: <span class="font-mono font-semibold">{settings.upi_id}</span>
                  </p>
                  <a
                    href={buildUpiLink({
                      upiId: settings.upi_id,
                      storeName: settings.store_name,
                      amount: placedOrder.total_amount,
                      orderId: placedOrder.order_number,
                    })}
                    class="mt-3 block w-full rounded-lg bg-amber-600 py-2.5 text-center text-sm font-bold text-white hover:bg-amber-700"
                  >
                    Open UPI App to Pay ₹{placedOrder.total_amount}
                  </a>
                </div>
              )}

              <div class="rounded-xl border border-slate-200 p-3 text-sm">
                <p class="mb-2 font-semibold text-slate-800">Order Receipt Details</p>
                <p class="mb-2 text-xs text-slate-600">
                  {placedOrder.customer_name} ({placedOrder.phone})<br />
                  {placedOrder.address}
                  {placedOrder.landmark ? ` • Near ${placedOrder.landmark}` : ''}
                </p>
                <ul class="space-y-1 text-xs text-slate-600">
                  {(placedOrder.items || []).map((it) => (
                    <li key={it.id} class="flex justify-between">
                      <span>
                        {it.product_name} ({formatWeight(it.weight_grams)}) × {it.quantity}
                      </span>
                      <span class="font-semibold text-slate-800">₹{it.subtotal}</span>
                    </li>
                  ))}
                </ul>
                <div class="mt-2 border-t border-slate-100 pt-2 text-xs">
                  <div class="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span>
                      {placedOrder.delivery_fee === 0 ? 'FREE' : `₹${placedOrder.delivery_fee}`}
                    </span>
                  </div>
                  <div class="mt-1 flex justify-between text-sm font-bold text-slate-900">
                    <span>Total ({placedOrder.payment_method})</span>
                    <span>₹{placedOrder.total_amount}</span>
                  </div>
                </div>
              </div>

              <p class="text-center text-[11px] font-medium text-emerald-700">
                Azeez Mart has already received your order.
              </p>
              <a
                href={
                  ownerWhatsappUrl ||
                  buildWhatsAppReceiptUrl({
                    ownerWhatsapp: getShopWhatsApp(settings),
                    storeName: settings.store_name,
                    order: placedOrder,
                  })
                }
                target="_blank"
                rel="noopener noreferrer"
                class="flex w-full items-center justify-center gap-2 rounded-xl border border-green-600 bg-green-50 py-2.5 text-xs font-bold text-green-800 hover:bg-green-100"
              >
                Also message the shop on WhatsApp
              </a>

              <button
                type="button"
                onClick={() => {
                  const phoneNum = placedOrder.phone;
                  handleCloseAll();
                  onNavigate(`/track?q=${encodeURIComponent(phoneNum)}`);
                }}
                class="w-full rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                View Live Order Status
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div class="py-16 text-center">
              <p class="font-semibold text-slate-800">Your basket is empty</p>
              <p class="mt-1 text-sm text-slate-500">Add fresh vegetables from today&apos;s mandi rates.</p>
            </div>
          ) : (
            <div class="space-y-4">
              {/* Free Delivery Progress */}
              <div class="rounded-xl bg-green-50 p-3 text-xs text-green-800">
                {remainingForFree > 0 ? (
                  <p>
                    Add <span class="font-bold">₹{remainingForFree}</span> more for{' '}
                    <span class="font-bold">FREE delivery</span> in {selectedArea?.name}!
                  </p>
                ) : (
                  <p class="font-semibold">You unlocked FREE delivery!</p>
                )}
              </div>

              {/* Cart Items */}
              <div class="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {cart.map((item) => {
                  const unitPrice = calcWeightPrice(item.price_per_kg, item.weight_grams);
                  return (
                    <div
                      key={`${item.vegetable_id}-${item.weight_grams}`}
                      class="flex items-center justify-between gap-2.5 p-3"
                    >
                      <div class="h-11 w-11 shrink-0">
                        <VegImage src={item.image_url} alt={item.name} />
                      </div>
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-sm font-semibold text-slate-900">
                          {item.name}
                        </p>
                        <p class="text-xs text-slate-500">
                          {formatWeight(item.weight_grams)} • ₹{unitPrice} each
                        </p>
                      </div>
                      <div class="flex items-center gap-2">
                        <div class="flex items-center rounded-lg border border-green-600 bg-green-50">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.vegetable_id, item.weight_grams, item.quantity - 1)
                            }
                            class="px-2 py-1 text-sm font-bold text-green-700"
                          >
                            −
                          </button>
                          <span class="px-1.5 text-xs font-bold text-slate-900">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.vegetable_id, item.weight_grams, item.quantity + 1)
                            }
                            class="px-2 py-1 text-sm font-bold text-green-700"
                          >
                            +
                          </button>
                        </div>
                        <span class="w-12 text-right text-sm font-bold text-slate-900">
                          ₹{unitPrice * item.quantity}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Totals */}
              <div class="rounded-xl bg-slate-50 p-3 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Items Subtotal</span>
                  <span>₹{subtotal}</span>
                </div>
                <div class="mt-1 flex justify-between text-slate-600">
                  <span>Delivery Fee ({selectedArea?.name})</span>
                  <span class={deliveryFee === 0 ? 'font-semibold text-green-700' : ''}>
                    {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                  </span>
                </div>
                <div class="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                  <span>Total Payable</span>
                  <span>₹{total}</span>
                </div>
              </div>

              {/* Checkout Form */}
              <form id="checkout-form" onSubmit={handleSubmit} class="space-y-3">
                <h3 class="text-sm font-bold text-slate-900">Delivery Details</h3>
                {error && (
                  <div class="rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <input
                  type="text"
                  required
                  placeholder="Your Full Name"
                  value={name}
                  onInput={(e) => setName(e.currentTarget.value)}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                />

                <div>
                  <div class="mb-1 flex items-center justify-between">
                    <span class="text-[11px] font-semibold text-slate-600">Mobile Number</span>
                    <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      ✓ Verified
                    </span>
                  </div>
                  <input
                    type="tel"
                    readOnly
                    value={phone}
                    class="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-600">
                    Delivery Area / Route (Periyakulam) *
                  </label>
                  <select
                    required
                    value={effectiveLocality}
                    onChange={(e) => setLocality(e.currentTarget.value)}
                    class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  >
                    {areaOptions.map((zone) => (
                      <option key={zone} value={zone}>
                        {zone}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  required
                  rows={2}
                  placeholder="House No., Street Name, Area"
                  value={address}
                  onInput={(e) => setAddress(e.currentTarget.value)}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                />

                <input
                  type="text"
                  placeholder="Nearby Landmark (optional, e.g. Near Bus Stand)"
                  value={landmark}
                  onInput={(e) => setLandmark(e.currentTarget.value)}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                />

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-600">Delivery Slot</label>
                  <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {availableSlots.map((s) => (
                      <button
                        type="button"
                        key={s}
                        onClick={() => setSlot(s)}
                        class={`rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                          slot === s
                            ? 'border-green-600 bg-green-50 text-green-800'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-600">Payment Method</label>
                  <div class="rounded-lg border border-green-600 bg-green-50 px-3 py-2 text-xs font-bold text-green-800">
                    Cash on Delivery (Pay at Doorstep)
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        {!placedOrder && cart.length > 0 && (
          <div class="border-t border-slate-200 bg-white p-4">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || !storeOpen}
              class="w-full rounded-xl bg-green-600 py-3 text-sm font-bold text-white shadow-md hover:bg-green-700 disabled:opacity-60"
            >
              {!storeOpen
                ? 'Store Currently Closed'
                : submitting
                  ? 'Placing Order...'
                  : `Place Order • ₹${total}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
