export default function LegalPage({ type, onNavigate }) {
  const titles = {
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    deletion: 'Data & Account Deletion',
  };

  return (
    <div class="min-h-screen bg-slate-50 pb-12">
      <header class="border-b border-slate-200 bg-green-700 text-white">
        <div class="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="rounded-lg bg-green-800/60 px-2.5 py-1 text-xs font-semibold hover:bg-green-800"
            >
              ← Store
            </button>
            <h1 class="text-base font-bold">{titles[type] || 'Legal'}</h1>
          </div>
          <span class="text-xs text-green-100">Azeez Mart • Periyakulam</span>
        </div>
      </header>

      <main class="mx-auto max-w-3xl px-4 py-6">
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700 shadow-sm">
          {type === 'privacy' && (
            <>
              <h2 class="text-lg font-extrabold text-slate-900">
                Privacy Policy — Azeez Mart (Periyakulam)
              </h2>
              <p class="text-xs text-slate-500">Effective Date: December 2026</p>
              <p>
                Azeez Mart operates a hometown vegetable and grocery delivery service in Periyakulam,
                Tamil Nadu. We respect your privacy and collect only the minimum information needed
                to deliver your orders accurately.
              </p>
              <h3 class="font-bold text-slate-900">1. Information We Collect</h3>
              <ul class="list-disc space-y-1 pl-5">
                <li>
                  <strong>Customer Name &amp; 10-Digit Mobile Number:</strong> Used to identify your
                  order, send delivery updates, and let you track orders on the My Orders page.
                </li>
                <li>
                  <strong>OTP / Session Verification:</strong> When OTP or phone verification is
                  enabled, your phone number is used strictly to verify order ownership.
                </li>
                <li>
                  <strong>Delivery Address, Landmark &amp; Periyakulam Zone:</strong> Used by our
                  delivery staff to route and deliver Morning (7 AM – 10 AM) and Evening (5 PM – 8
                  PM) orders.
                </li>
                <li>
                  <strong>Order History:</strong> Stored securely in our SQLite database so you can
                  view live order status and receipts.
                </li>
              </ul>
              <h3 class="font-bold text-slate-900">2. Data Sharing &amp; Security</h3>
              <p>
                We never sell or rent customer phone numbers or addresses to third parties. Order
                receipts shared via WhatsApp are initiated directly by you.
              </p>
            </>
          )}

          {type === 'terms' && (
            <>
              <h2 class="text-lg font-extrabold text-slate-900">
                Terms of Service — Azeez Mart (Periyakulam)
              </h2>
              <ul class="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Service Area:</strong> Deliveries are available across Periyakulam zones
                  (Vadakarai, Thenkarai, Kaikatti, Endapuli, Lakshmipuram, Tamaraikulam, and
                  Periyakulam Town).
                </li>
                <li>
                  <strong>Pricing &amp; Availability:</strong> Daily mandi rates (₹/kg) are updated
                  each morning. Stock availability may vary based on fresh harvest arrivals.
                </li>
                <li>
                  <strong>Delivery Slots &amp; Fees:</strong> Orders are delivered in Morning (7 AM
                  – 10 AM) or Evening (5 PM – 8 PM) slots. Delivery is free above ₹300 and ₹25
                  below ₹300.
                </li>
                <li>
                  <strong>Payment:</strong> Orders are fulfilled via Cash on Delivery (Pay at
                  Doorstep).
                </li>
              </ul>
            </>
          )}

          {type === 'deletion' && (
            <>
              <h2 class="text-lg font-extrabold text-slate-900">
                Data &amp; Account Deletion Request
              </h2>
              <p>
                You may request permanent deletion of your customer profile (name, phone number,
                saved address, and landmark) from Azeez Mart&apos;s database at any time.
              </p>
              <h3 class="font-bold text-slate-900">How to Request Deletion</h3>
              <ol class="list-decimal space-y-1 pl-5">
                <li>
                  Send a WhatsApp message to our Periyakulam store support number with your
                  registered 10-digit mobile number and the text{' '}
                  <strong>&ldquo;DELETE MY DATA&rdquo;</strong>.
                </li>
                <li>
                  Our store admin will erase your customer record from our database within 48 hours
                  and confirm via WhatsApp/SMS.
                </li>
                <li>
                  You can also clear locally saved details anytime by clearing your browser/app
                  storage.
                </li>
              </ol>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
