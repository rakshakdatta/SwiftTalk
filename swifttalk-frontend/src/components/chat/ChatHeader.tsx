'use client';

import { useState } from 'react';
import { ArrowLeft, Info, MoreVertical, Phone, Trash2, Video } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import UserAvatar from '@/components/shared/UserAvatar';
import type { User } from '@/types/chat';

interface Props {
  user: User;
  status: string;
  online: boolean;
  onBack: () => void;
  onInfo: () => void;
  onClear: () => void;
  onCall: (video: boolean) => void;
}

const iconButton = 'grid size-10 shrink-0 place-items-center rounded-full text-dim hover:bg-raised';

export default function ChatHeader({ user, status, online, onBack, onInfo, onClear, onCall }: Props) {
  const [menu, setMenu] = useState(false);

  return (
    <header className="flex h-16 shrink-0 items-center gap-1 border-b border-line bg-panel px-1.5 sm:px-4">
      <button type="button" aria-label="Back to chats" onClick={onBack} className={`${iconButton} md:hidden`}>
        <ArrowLeft size={22} />
      </button>
      <button type="button" onClick={onInfo} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <UserAvatar user={user} size={40} online={online} />
        <span className="min-w-0">
          <span className="block truncate font-semibold leading-tight">{user.username}</span>
          <span className={`block truncate text-xs ${status === 'typing…' || status === 'online' ? 'text-violet' : 'text-dim'}`}>
            {status}
          </span>
        </span>
      </button>
      <button type="button" aria-label="Video call" onClick={() => onCall(true)} className={iconButton}>
        <Video size={21} />
      </button>
      <button type="button" aria-label="Voice call" onClick={() => onCall(false)} className={iconButton}>
        <Phone size={19} />
      </button>
      <Popover open={menu} onOpenChange={setMenu}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="More options" className={iconButton}>
            <MoreVertical size={20} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-48 rounded-xl bg-raised p-1.5 shadow-xl">
          {[
            { label: 'Contact info', Icon: Info, run: onInfo, style: 'text-ink' },
            { label: 'Clear chat', Icon: Trash2, run: onClear, style: 'text-[#ff7b93]' },
          ].map(({ label, Icon, run, style }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setMenu(false);
                run();
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-soft ${style}`}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </header>
  );
}
