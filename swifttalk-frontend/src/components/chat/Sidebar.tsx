'use client';

import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import UserAvatar from '@/components/shared/UserAvatar';
import Ticks from './Ticks';
import { describeCall, formatListTime, previewText } from '@/lib/format';
import type { CallEntry, Conversation, User } from '@/types/chat';

interface Props {
  me: User | undefined;
  myId: number;
  users: User[];
  conversations: Record<number, Conversation>;
  calls: CallEntry[];
  activeId: number | null;
  online: number[];
  typing: number[];
  avatarVersion: number;
  onSelect: (id: number) => void;
  onNewChat: () => void;
  onOpenProfile: () => void;
}

type Filter = 'All' | 'Unread' | 'Online';

export default function Sidebar({
  me,
  myId,
  users,
  conversations,
  calls,
  activeId,
  online,
  typing,
  avatarVersion,
  onSelect,
  onNewChat,
  onOpenProfile,
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');

  const latestCall = new Map<number, CallEntry>();
  for (const call of calls) {
    if (!latestCall.has(call.partnerId)) latestCall.set(call.partnerId, call);
  }

  const activity = (id: number) => {
    const message = conversations[id]?.lastMessage;
    const call = latestCall.get(id);
    if (call && (!message || new Date(call.timestamp) > new Date(message.timestamp))) {
      return { time: call.timestamp, call, message: undefined };
    }
    return message ? { time: message.timestamp, message, call: undefined } : null;
  };

  const text = query.trim().toLowerCase();
  const others = users.filter((user) => user.id !== myId && user.username.toLowerCase().includes(text));
  const rows = others
    .filter((user) => {
      if (filter === 'Unread') return (conversations[user.id]?.unread ?? 0) > 0;
      if (filter === 'Online') return online.includes(user.id);
      return text !== '' || activity(user.id) !== null || user.id === activeId;
    })
    .sort((a, b) => {
      const first = activity(a.id)?.time;
      const second = activity(b.id)?.time;
      if (first && second) return new Date(second).getTime() - new Date(first).getTime();
      if (first || second) return first ? -1 : 1;
      return a.username.localeCompare(b.username);
    });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 px-4 pb-2.5 pt-4">
        <h1 className="flex-1 text-2xl font-bold tracking-tight text-white">SwiftTalk</h1>
        <button type="button" onClick={onNewChat} aria-label="New chat" title="New chat" className="grid size-10 place-items-center rounded-full text-dim hover:bg-raised">
          <Plus size={22} />
        </button>
        <button type="button" onClick={onOpenProfile} aria-label="Your profile" className="rounded-full">
          <UserAvatar user={me} size={36} version={avatarVersion} />
        </button>
      </header>

      <div className="shrink-0 px-3.5 pb-1.5">
        <label className="flex h-10 items-center gap-2.5 rounded-2xl bg-raised px-4 text-dim focus-within:ring-2 focus-within:ring-violet">
          <Search size={17} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            aria-label="Search people"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          )}
        </label>
        <div className="mt-3 flex gap-2">
          {(['All', 'Unread', 'Online'] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setFilter(name)}
              aria-pressed={filter === name}
              className={`rounded-full px-3.5 py-1 text-[13px] ${filter === name ? 'bg-soft font-semibold text-violet' : 'bg-raised text-dim'}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
        {rows.map((user) => {
          const item = activity(user.id);
          const unread = conversations[user.id]?.unread ?? 0;
          const missed = item?.call && !item.call.answered && !item.call.outgoing;
          return (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => onSelect(user.id)}
                aria-current={activeId === user.id || undefined}
                className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left ${activeId === user.id ? 'bg-soft' : 'hover:bg-raised/60'}`}
              >
                <UserAvatar user={user} online={online.includes(user.id)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] font-semibold">{user.username}</span>
                    {item && <span className="shrink-0 text-xs text-dim">{formatListTime(item.time)}</span>}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-[13px] text-dim">
                    {typing.includes(user.id) ? (
                      <span className="truncate font-medium text-violet">typing…</span>
                    ) : item?.call ? (
                      <span className={`truncate ${missed ? 'text-[#ff7b93]' : ''}`}>{describeCall(item.call)}</span>
                    ) : item?.message ? (
                      <>
                        {item.message.senderId === myId && <Ticks message={item.message} />}
                        <span className="truncate">{previewText(item.message.content)}</span>
                      </>
                    ) : (
                      <span className="truncate">{user.bio || 'Tap to say hello'}</span>
                    )}
                    {unread > 0 && (
                      <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-violet px-1.5 text-[11px] font-bold text-white">
                        {unread}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {rows.length === 0 && (
          <li className="px-4 py-10 text-center text-sm text-dim">
            {text ? 'No people found.' : filter === 'Unread' ? 'No unread chats.' : filter === 'Online' ? 'Nobody is online.' : 'No chats yet.'}
            {!text && filter === 'All' && (
              <button type="button" onClick={onNewChat} className="accent-fill mx-auto mt-3 block rounded-full px-5 py-2 font-semibold text-white">
                Start a chat
              </button>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}
