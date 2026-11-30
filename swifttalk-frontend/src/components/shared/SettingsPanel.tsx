'use client';

import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import SidePanel from './SidePanel';
import api from '@/lib/axios';
import { readPreference, writePreference, type Preference } from '@/lib/prefs';
import { errorMessage, logout } from '@/lib/session';

const options: { name: Preference; title: string; hint: string }[] = [
  { name: 'sounds', title: 'Call sounds', hint: 'Ring and vibrate for calls' },
  { name: 'enterToSend', title: 'Enter to send', hint: 'Shift + Enter adds a new line' },
];

export default function SettingsPanel({ myId, onClose }: { myId: number; onClose: () => void }) {
  const [values, setValues] = useState({ sounds: true, enterToSend: true });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setValues({ sounds: readPreference('sounds'), enterToSend: readPreference('enterToSend') });
  }, []);

  const change = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await api.put(`/users/${myId}/password`, { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatus({ ok: true, text: 'Password updated.' });
    } catch (failure) {
      setStatus({ ok: false, text: errorMessage(failure, 'Could not update the password.') });
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-xl bg-raised px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet';

  return (
    <SidePanel title="Settings" onClose={onClose}>
      <section className="bg-panel">
        {options.map(({ name, title, hint }) => (
          <button
            key={name}
            type="button"
            role="switch"
            aria-checked={values[name]}
            onClick={() => {
              writePreference(name, !values[name]);
              setValues({ ...values, [name]: !values[name] });
            }}
            className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-raised"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">{title}</span>
              <span className="block text-xs text-dim">{hint}</span>
            </span>
            <span className={`flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${values[name] ? 'justify-end bg-violet' : 'justify-start bg-line'}`}>
              <span className="size-5 rounded-full bg-white" />
            </span>
          </button>
        ))}
      </section>

      <form onSubmit={change} className="space-y-2.5 bg-panel px-5 py-4">
        <h3 className="text-xs font-semibold text-violet">Change password</h3>
        <input type="password" required autoComplete="current-password" aria-label="Current password" placeholder="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={field} />
        <input type="password" required minLength={6} autoComplete="new-password" aria-label="New password" placeholder="New password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={field} />
        {status && <p role="alert" className={`text-sm ${status.ok ? 'text-[#2ecc71]' : 'text-[#ff7b93]'}`}>{status.text}</p>}
        <button type="submit" disabled={busy} className="accent-fill rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Update password
        </button>
      </form>

      <button type="button" onClick={logout} className="flex w-full items-center gap-3 bg-panel px-5 py-4 font-medium text-[#ff7b93] hover:bg-raised">
        <LogOut size={19} />
        Log out
      </button>
    </SidePanel>
  );
}
