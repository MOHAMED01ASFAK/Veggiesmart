import { useEffect, useState } from 'preact/hooks';
import { apiFetch } from '../api';
import { playFourToneChime, urlBase64ToUint8Array } from '../lib/alerts';

export default function AdminAlerts({ muted, onToggleMute, onUnauthorized, showToast }) {
  const [status, setStatus] = useState(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState(null);

  async function loadStatus() {
    try {
      const res = await apiFetch('/api/admin/notifications');
      setStatus(res);
    } catch (err) {
      if (err.message.includes('401') || err.message.toLowerCase().includes('authentication')) {
        onUnauthorized();
      }
    }
  }

  useEffect(() => {
    loadStatus();
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setPushSubscribed(Boolean(sub)))
        .catch(() => {});
    }
  }, []);

  async function handleEnablePush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast('Push notifications are not supported on this browser.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('Please allow notifications in browser settings.');
        return;
      }
      const { publicKey } = await apiFetch('/api/admin/push/key');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await apiFetch('/api/admin/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      setPushSubscribed(true);
      showToast('Phone push alerts enabled on this device!');
      loadStatus();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDisablePush() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await apiFetch('/api/admin/push/unsubscribe', {
          method: 'POST',
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setPushSubscribed(false);
      showToast('Push alerts disabled on this device.');
      loadStatus();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSendTest() {
    setTesting(true);
    setTestResults(null);
    try {
      const res = await apiFetch('/api/admin/notifications/test', { method: 'POST' });
      setTestResults(res.results);
      playFourToneChime();
      loadStatus();
    } catch (err) {
      showToast(err.message);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div class="space-y-4">
      <div class="grid gap-4 sm:grid-cols-2">
        {/* Sound Alerts Card */}
        <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-bold text-slate-900">New-Order Sound Chime</h3>
              <p class="text-xs text-slate-500">Plays a 4-tone bell every 10s while orders wait</p>
            </div>
            <button
              type="button"
              onClick={() => onToggleMute(!muted)}
              class={`rounded-full px-3 py-1 text-xs font-bold ${
                muted ? 'bg-slate-200 text-slate-700' : 'bg-green-100 text-green-800'
              }`}
            >
              {muted ? 'Muted' : 'Sound ON'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => playFourToneChime()}
            class="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Test Sound Chime
          </button>
        </div>

        {/* Phone Push Card */}
        <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-slate-900">Phone Push Notifications</h3>
              <p class="text-xs text-slate-500">
                Receive alerts even when the browser tab is closed
              </p>
            </div>
            {pushSubscribed ? (
              <button
                type="button"
                onClick={handleDisablePush}
                class="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800"
              >
                Enabled
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEnablePush}
                class="shrink-0 rounded-full bg-green-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-800"
              >
                Enable on this phone
              </button>
            )}
          </div>
          <p class="mt-2 text-[11px] text-amber-700">
            iPhone / iPad note: Push notifications work only after tapping Share → &ldquo;Add to Home Screen&rdquo;.
          </p>
        </div>
      </div>

      {/* WhatsApp & Telegram Channel Status + Test */}
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900">External Alert Channels</h3>
            <div class="mt-1.5 flex flex-wrap gap-2 text-xs">
              <span
                class={`rounded-full px-2.5 py-0.5 font-semibold ${
                  status?.channels?.whatsapp?.configured
                    ? 'bg-green-100 text-green-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                WhatsApp ({status?.channels?.whatsapp?.provider || 'none'}):{' '}
                {status?.channels?.whatsapp?.configured ? 'Configured' : 'Not configured'}
              </span>
              <span
                class={`rounded-full px-2.5 py-0.5 font-semibold ${
                  status?.channels?.telegram?.configured
                    ? 'bg-green-100 text-green-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Telegram: {status?.channels?.telegram?.configured ? 'Configured' : 'Not configured'}
              </span>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                Push Devices: {status?.channels?.push?.subscriptions || 0}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={handleSendTest}
            class="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-50"
          >
            {testing ? 'Sending...' : 'Send a test notification now'}
          </button>
        </div>

        {testResults && (
          <div class="mt-3 grid gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3">
            {Object.entries(testResults).map(([channel, res]) => (
              <div key={channel} class="rounded-lg bg-slate-50 p-2">
                <span class="font-bold uppercase text-slate-700">{channel}: </span>
                <span
                  class={`font-bold ${
                    res.status === 'sent'
                      ? 'text-green-700'
                      : res.status === 'failed'
                        ? 'text-red-600'
                        : 'text-slate-500'
                  }`}
                >
                  {res.status}
                </span>
                {res.detail && <p class="mt-0.5 text-[11px] text-slate-500">{res.detail}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Notification Log */}
      <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="border-b border-slate-100 px-4 py-3">
          <h3 class="text-sm font-bold text-slate-900">Recent Notification Log</h3>
        </div>
        {!status?.logs?.length ? (
          <p class="p-6 text-center text-xs text-slate-500">No notification attempts logged yet.</p>
        ) : (
          <table class="w-full text-left text-xs">
            <thead class="border-b border-slate-100 bg-slate-50 text-slate-600">
              <tr>
                <th class="px-3 py-2">Time</th>
                <th class="px-3 py-2">Order</th>
                <th class="px-3 py-2">Channel</th>
                <th class="px-3 py-2">Status</th>
                <th class="px-3 py-2">Detail</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              {status.logs.map((log) => (
                <tr key={log.id}>
                  <td class="px-3 py-2 text-slate-500">{log.created_at}</td>
                  <td class="px-3 py-2 font-mono font-semibold">{log.order_number || '-'}</td>
                  <td class="px-3 py-2 uppercase">{log.channel}</td>
                  <td class="px-3 py-2 font-bold">{log.status}</td>
                  <td class="px-3 py-2 text-slate-600">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
