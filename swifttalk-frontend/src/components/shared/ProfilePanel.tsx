'use client';

import { useRef, useState } from 'react';
import { Camera, Check, LogOut, Pencil, Settings, Trash2 } from 'lucide-react';
import SidePanel from './SidePanel';
import UserAvatar from './UserAvatar';
import ImageCropModal from './ImageCropModal';
import api from '@/lib/axios';
import { errorMessage, logout } from '@/lib/session';
import type { User } from '@/types/chat';

function Field({ label, value, maxLength, onSave }: { label: string; value: string; maxLength: number; onSave: (next: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const save = async () => {
    await onSave(draft.trim());
    setEditing(false);
  };

  return (
    <section className="bg-panel px-6 py-4">
      <p className="text-xs font-semibold text-violet">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        {editing ? (
          <input
            autoFocus
            value={draft}
            maxLength={maxLength}
            aria-label={label}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && void save()}
            className="min-w-0 flex-1 border-b-2 border-violet bg-transparent py-1 outline-none"
          />
        ) : (
          <p className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere]">{value || 'Not set'}</p>
        )}
        <button
          type="button"
          aria-label={editing ? `Save ${label}` : `Edit ${label}`}
          onClick={() => {
            if (editing) void save();
            else {
              setDraft(value);
              setEditing(true);
            }
          }}
          className="grid size-9 place-items-center rounded-full text-dim hover:bg-raised"
        >
          {editing ? <Check size={18} /> : <Pencil size={17} />}
        </button>
      </div>
    </section>
  );
}

export default function ProfilePanel({
  me,
  version,
  onChanged,
  onClose,
  onSettings,
}: {
  me: User;
  version: number;
  onChanged: () => Promise<void>;
  onClose: () => void;
  onSettings: () => void;
}) {
  const [crop, setCrop] = useState('');
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const run = async (action: () => Promise<unknown>) => {
    setError('');
    try {
      await action();
      await onChanged();
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save the change.'));
      throw failure;
    }
  };

  return (
    <SidePanel title="Profile" onClose={onClose}>
      <section className="flex flex-col items-center gap-3 bg-panel py-6">
        <button type="button" aria-label="Change photo" onClick={() => picker.current?.click()} className="relative rounded-full">
          <UserAvatar user={me} size={144} version={version} />
          <span className="absolute bottom-1 right-1 grid size-10 place-items-center accent-fill rounded-full text-white shadow">
            <Camera size={19} />
          </span>
        </button>
        {me.hasProfileImage && (
          <button type="button" onClick={() => void run(() => api.delete(`/users/${me.id}/profile-image`)).catch(() => {})} className="flex items-center gap-1.5 text-sm text-[#ff7b93]">
            <Trash2 size={15} />
            Remove photo
          </button>
        )}
        {error && <p role="alert" className="px-4 text-sm text-[#ff7b93]">{error}</p>}
      </section>

      <Field label="Name" value={me.username} maxLength={40} onSave={(username) => run(() => api.put(`/users/${me.id}/username`, { username }))} />
      <Field label="About" value={me.bio ?? ''} maxLength={200} onSave={(bio) => run(() => api.put(`/users/${me.id}/bio`, { bio }))} />
      <section className="bg-panel px-6 py-4">
        <p className="text-xs font-semibold text-violet">Email</p>
        <p className="py-1 [overflow-wrap:anywhere]">{me.email}</p>
      </section>
      <button type="button" onClick={onSettings} className="flex w-full items-center gap-3 bg-panel px-6 py-4 font-medium hover:bg-raised md:hidden">
        <Settings size={19} />
        Settings
      </button>
      <button type="button" onClick={logout} className="flex w-full items-center gap-3 bg-panel px-6 py-4 font-medium text-[#ff7b93] hover:bg-raised">
        <LogOut size={19} />
        Log out
      </button>

      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => setCrop(String(reader.result));
          reader.readAsDataURL(file);
        }}
      />
      <ImageCropModal
        imageSrc={crop}
        open={!!crop}
        onClose={() => setCrop('')}
        onCropComplete={(file) => {
          const form = new FormData();
          form.append('file', file);
          void run(() => api.post(`/users/${me.id}/profile-image`, form)).catch(() => {});
        }}
      />
    </SidePanel>
  );
}
