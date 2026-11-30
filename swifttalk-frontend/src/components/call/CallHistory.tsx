'use client';

import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Phone, Video } from 'lucide-react';
import UserAvatar from '@/components/shared/UserAvatar';
import { describeCall, formatDuration, formatListTime, formatTime } from '@/lib/format';
import type { CallEntry, User } from '@/types/chat';

export default function CallHistory({
  calls,
  users,
  onOpenChat,
  onCall,
}: {
  calls: CallEntry[];
  users: User[];
  onOpenChat: (id: number) => void;
  onCall: (id: number, video: boolean) => void;
}) {
  const [onlyMissed, setOnlyMissed] = useState(false);
  const shown = onlyMissed ? calls.filter((call) => !call.answered && !call.outgoing) : calls;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="px-4 pb-2.5 pt-5 text-2xl font-bold text-white">Calls</h1>
      <div className="flex gap-2 px-3.5 pb-2">
        {[false, true].map((missed) => (
          <button
            key={String(missed)}
            type="button"
            aria-pressed={onlyMissed === missed}
            onClick={() => setOnlyMissed(missed)}
            className={`rounded-full px-3.5 py-1 text-[13px] ${onlyMissed === missed ? 'bg-soft font-semibold text-violet' : 'bg-raised text-dim'}`}
          >
            {missed ? 'Missed' : 'All'}
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2">
        {shown.map((call) => {
          const user = users.find((item) => item.id === call.partnerId);
          if (!user) return null;
          const missed = !call.answered && !call.outgoing;
          const Arrow = call.outgoing ? ArrowUpRight : ArrowDownLeft;
          return (
            <li key={call.id} className="flex items-center gap-1 rounded-2xl pr-1 hover:bg-raised/60">
              <button type="button" onClick={() => onOpenChat(user.id)} className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2.5 text-left">
                <UserAvatar user={user} />
                <span className="min-w-0">
                  <span className={`block truncate text-[15px] font-semibold ${missed ? 'text-[#ff7b93]' : ''}`}>{user.username}</span>
                  <span className="flex items-center gap-1 text-[12.5px] text-dim">
                    <Arrow size={14} className={`shrink-0 ${call.answered ? 'text-[#2ecc71]' : 'text-[#ff7b93]'}`} aria-label={describeCall(call)} />
                    <span className="truncate">
                      {formatListTime(call.timestamp)}
                      {formatListTime(call.timestamp) !== formatTime(call.timestamp) && `, ${formatTime(call.timestamp)}`}
                      {call.answered && call.durationInSeconds > 0 && ` · ${formatDuration(call.durationInSeconds)}`}
                    </span>
                  </span>
                </span>
              </button>
              <button type="button" aria-label={`Voice call ${user.username}`} onClick={() => onCall(user.id, false)} className={`grid size-10 shrink-0 place-items-center rounded-full hover:bg-soft ${call.video ? 'text-dim' : 'text-violet'}`}>
                <Phone size={18} />
              </button>
              <button type="button" aria-label={`Video call ${user.username}`} onClick={() => onCall(user.id, true)} className={`grid size-10 shrink-0 place-items-center rounded-full hover:bg-soft ${call.video ? 'text-violet' : 'text-dim'}`}>
                <Video size={20} />
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="py-12 text-center text-sm text-dim">{onlyMissed ? 'No missed calls.' : 'No calls yet.'}</li>}
      </ul>
    </div>
  );
}
