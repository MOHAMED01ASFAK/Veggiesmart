import { useEffect, useState } from 'preact/hooks';
import { apiFetch, PERIYAKULAM_ZONES, setAuthSession } from '../api';
import { AzeezLogo } from '../components/Icons';

function loadSavedProfile() {
  try {
    return JSON.parse(localStorage.getItem('hv_customer') || '{}');
  } catch {
    return {};
  }
}

export default function LoginPage({ onLoginSuccess, onNavigate }) {
  const saved = loadSavedProfile();
  const [authMode, setAuthMode] = useState('open'); // 'open' | 'sms'
  const [configLoaded, setConfigLoaded] = useState(false);

  const [mode, setMode] = useState('register'); // 'register' | 'login' (for sms mode)
  const [name, setName] = useState(saved.name || '');
  const [phone, setPhone] = useState(
    () => saved.phone || localStorage.getItem('hv_customer_phone') || ''
  );
  const [area, setArea] = useState(saved.locality || PERIYAKULAM_ZONES[0]);
  const [address, setAddress] = useState(saved.address || '');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/auth/config')
      .then((res) => {
        if (res.mode === 'sms' || res.mode === 'open') {
          setAuthMode(res.mode);
        }
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setOtpSent(false);
    setOtp('');
    setError('');
  }

  async function handleRequestOtp() {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await apiFetch('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: cleanPhone }),
      });
      setPhone(cleanPhone);
      setOtpSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);

    if (authMode === 'open') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }
      if (address.trim().length < 5) {
        setError('Please enter your street or door address.');
        return;
      }
      setLoading(true);
      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            phone: cleanPhone,
            area,
            address: address.trim(),
          }),
        });
        const session = {
          phone: res.user.phone,
          role: 'customer',
          token: res.token,
          name: res.user.name || '',
          area: res.user.area || '',
          address: res.user.address || '',
        };
        setAuthSession(session);
        onLoginSuccess(session);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    // SMS OTP flow
    if (!otpSent) {
      await handleRequestOtp();
      return;
    }

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? {
              name: name.trim(),
              phone: cleanPhone,
              otp: cleanOtp,
              area,
              address: address.trim(),
            }
          : { phone: cleanPhone, otp: cleanOtp };

      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const session = {
        phone: res.user.phone,
        role: 'customer',
        token: res.token,
        name: res.user.name || '',
        area: res.user.area || '',
        address: res.user.address || '',
      };
      setAuthSession(session);
      onLoginSuccess(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div class="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50/80 via-slate-50 to-white px-4 py-8">
      <div class="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-xl shadow-emerald-900/5">
        <div class="bg-gradient-to-r from-emerald-700 to-green-600 px-6 py-5 text-center text-white">
          <div class="mx-auto inline-flex rounded-2xl bg-white/15 p-1.5 backdrop-blur-sm">
            <AzeezLogo variant="green" className="h-12 w-12" />
          </div>
          <h1 class="mt-2.5 text-xl font-extrabold tracking-tight">Azeez Mart</h1>
          <p class="mt-0.5 text-[11px] font-medium text-emerald-100">
            Periyakulam • Picked Fresh at 5 AM
          </p>
        </div>

        <div class="p-6">
          <p class="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-center text-xs font-medium leading-relaxed text-emerald-900">
            Welcome to Azeez Mart Periyakulam! Please enter your delivery details to browse
            today&apos;s fresh mandi produce and place orders.
          </p>

          {authMode === 'sms' && (
            <div class="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode('register')}
                class={`rounded-lg py-2 text-xs font-bold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                class={`rounded-lg py-2 text-xs font-bold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Login (Existing)
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} class="mt-5 space-y-3.5">
            {(authMode === 'open' || mode === 'register') && (
              <>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Enter your full name"
                    value={name}
                    onInput={(e) => setName(e.currentTarget.value)}
                    class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Periyakulam Delivery Area
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.currentTarget.value)}
                    class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                  >
                    {PERIYAKULAM_ZONES.map((zone) => (
                      <option key={zone} value={zone}>
                        {zone}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Street / Door Address
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    placeholder="Door No, Street, Landmark"
                    value={address}
                    onInput={(e) => setAddress(e.currentTarget.value)}
                    class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              </>
            )}

            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                Mobile Number (+91)
              </label>
              <div class="flex gap-2">
                <div class="flex flex-1 items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/15">
                  <span class="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-600">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="10-digit mobile"
                    value={phone}
                    onInput={(e) => {
                      setPhone(e.currentTarget.value.replace(/\D/g, '').slice(0, 10));
                      if (otpSent) setOtpSent(false);
                    }}
                    class="w-full px-3 py-2.5 text-sm focus:outline-none"
                  />
                </div>
                {authMode === 'sms' && otpSent && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRequestOtp}
                    class="shrink-0 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                  >
                    Resend
                  </button>
                )}
              </div>
            </div>

            {authMode === 'sms' && otpSent && (
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  Enter 6-Digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="••••••"
                  value={otp}
                  onInput={(e) => setOtp(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
                  class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                />
              </div>
            )}

            {error && (
              <p class="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || !configLoaded}
              class="w-full rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-50"
            >
              {loading
                ? 'Please wait...'
                : authMode === 'open'
                  ? 'Continue to Store'
                  : !otpSent
                    ? 'Send OTP to Continue'
                    : mode === 'register'
                      ? 'Verify & Create Account'
                      : 'Verify & Login'}
            </button>
          </form>

          <div class="mt-5 flex justify-center gap-4 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('/privacy-policy')}
              class="transition hover:text-emerald-700"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              class="transition hover:text-emerald-700"
            >
              Terms
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
