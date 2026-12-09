import { useState } from 'preact/hooks';
import { apiFetch, setAuthSession } from '../api';
import { AzeezLogo } from '../components/Icons';

export default function LoginPage({ onLoginSuccess, onNavigate }) {
  const [phone, setPhone] = useState(() => localStorage.getItem('hv_customer_phone') || '');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleRequestOtp(e) {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: cleanPhone }),
      });
      setPhone(cleanPhone);
      setDevOtp(res.dev_otp || '');
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone, otp: cleanOtp }),
      });
      const session = {
        phone: res.user.phone,
        role: res.user.role,
        token: res.token,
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
    <div class="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex flex-col items-center text-center">
          <AzeezLogo className="h-12 w-12 shadow-sm" />
          <h1 class="mt-3 text-xl font-extrabold text-slate-900">Azeez Mart</h1>
          <p class="mt-1 text-xs text-slate-500">
            Periyakulam • Picked Fresh at 5 AM
          </p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleRequestOtp} class="mt-6 space-y-4">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                Mobile Number (+91)
              </label>
              <div class="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-green-600">
                <span class="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-600">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  placeholder="10-digit mobile number"
                  value={phone}
                  onInput={(e) => setPhone(e.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
                  class="w-full px-3 py-2.5 text-sm focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              class="w-full rounded-xl bg-green-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-green-800 disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} class="mt-6 space-y-4">
            <div class="rounded-xl bg-green-50 px-3 py-2 text-xs text-green-800">
              OTP sent to <span class="font-bold">+91 {phone}</span>
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setOtp('');
                  setError('');
                }}
                class="ml-2 font-bold underline"
              >
                Change
              </button>
            </div>

            {devOtp && (
              <div class="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>
                  Verification OTP: <strong class="font-mono text-sm">{devOtp}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setOtp(devOtp)}
                  class="rounded-md bg-amber-200/70 px-2 py-0.5 text-[11px] font-bold hover:bg-amber-200"
                >
                  Autofill
                </button>
              </div>
            )}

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
                class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest focus:border-green-600 focus:outline-none"
              />
            </div>

            {error && (
              <p class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              class="w-full rounded-xl bg-green-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-green-800 disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>
          </form>
        )}

        <div class="mt-6 flex justify-center gap-4 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
          <button type="button" onClick={() => onNavigate('/privacy-policy')} class="hover:text-green-700">
            Privacy Policy
          </button>
          <button type="button" onClick={() => onNavigate('/terms')} class="hover:text-green-700">
            Terms
          </button>
        </div>
      </div>
    </div>
  );
}
