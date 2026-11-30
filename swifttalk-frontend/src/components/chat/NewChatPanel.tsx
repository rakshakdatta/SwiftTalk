'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import SidePanel from '@/components/shared/SidePanel';
import UserAvatar from '@/components/shared/UserAvatar';
import type { User } from '@/types/chat';

export default function NewChatPanel({
  users,
  online,
  onSelect,
  onClose,
}: {
  users: User[];
  online: number[];
  onSelect: (id: number) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const matches = users
    .filter((user) => user.username.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.username.localeCompare(b.username));

  return (
    <SidePanel title="New chat" onClose={onClose}>
      <label className="mx-3 mt-3 flex h-10 items-center gap-2.5 rounded-2xl bg-raised px-4 text-dim">
        <Search size={17} aria-hidden="true" />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name"
          aria-label="Search contacts"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
        />
      </label>
      <ul className="px-2">
        {matches.map((user) => (
          <li key={user.id}>
            <button type="button" onClick={() => onSelect(user.id)} className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left hover:bg-raised">
              <UserAvatar user={user} online={online.includes(user.id)} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{user.username}</span>
                <span className="block truncate text-[13px] text-dim">{user.bio || 'Available on SwiftTalk'}</span>
              </span>
            </button>
          </li>
        ))}
        {matches.length === 0 && <li className="py-8 text-center text-sm text-dim">No people found.</li>}
      </ul>
    </SidePanel>
  );
}
