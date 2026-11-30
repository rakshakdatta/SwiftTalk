'use client';

import { useRef, useState } from 'react';
import { FileText, Phone, Play, Search, Trash2, Video, X } from 'lucide-react';
import UserAvatar from '@/components/shared/UserAvatar';
import { useFileMeta } from './Attachment';
import ImageViewer from './ImageViewer';
import { toBackendUrl } from '@/lib/backend';
import { formatListTime, formatSize, parseAttachment } from '@/lib/format';
import type { Message, User } from '@/types/chat';

type Shared = { url: string; fileId: string };

function MediaTile({ url, fileId, onOpen }: Shared & { onOpen: (source: string, name: string) => void }) {
  const { meta } = useFileMeta(fileId);
  const source = toBackendUrl(url);
  if (meta?.mimeType.startsWith('image/')) {
    return (
      <button type="button" aria-label={meta.fileName} onClick={() => onOpen(source, meta.fileName)} className="aspect-square overflow-hidden rounded-lg bg-raised">
        <img src={`${source}?mode=open`} alt="" className="size-full object-cover" />
      </button>
    );
  }
  if (meta?.mimeType.startsWith('video/')) {
    return (
      <a href={`${source}?mode=open`} target="_blank" rel="noopener noreferrer" aria-label={meta.fileName} className="grid aspect-square place-items-center rounded-lg bg-raised">
        <Play size={22} />
      </a>
    );
  }
  return null;
}

function FileRow({ url, fileId }: Shared) {
  const { meta } = useFileMeta(fileId);
  if (!meta || meta.mimeType.startsWith('image/') || meta.mimeType.startsWith('video/')) return null;
  return (
    <a href={toBackendUrl(url)} download={meta.fileName} className="mb-1.5 flex items-center gap-2.5 rounded-xl bg-raised p-2.5 hover:bg-soft">
      <FileText size={20} className="shrink-0 text-violet" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{meta.fileName}</span>
        <span className="block text-[11px] text-dim">{formatSize(meta.size)}</span>
      </span>
    </a>
  );
}

export default function ContactPanel({
  user,
  online,
  messages,
  onJump,
  onCall,
  onClear,
  onClose,
}: {
  user: User;
  online: boolean;
  messages: Message[];
  onJump: (id: number) => void;
  onCall: (video: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [viewer, setViewer] = useState<{ source: string; name: string } | null>(null);
  const search = useRef<HTMLInputElement>(null);

  const shared = messages
    .map((message) => parseAttachment(message.content))
    .filter((item) => item !== null)
    .reverse();
  const text = query.trim().toLowerCase();
  const results = text
    ? messages
        .filter((message) => message.id && !parseAttachment(message.content) && message.content.toLowerCase().includes(text))
        .reverse()
    : [];

  const quick = [
    { label: 'Audio', Icon: Phone, run: () => onCall(false) },
    { label: 'Video', Icon: Video, run: () => onCall(true) },
    { label: 'Search', Icon: Search, run: () => search.current?.focus() },
  ];

  return (
    <aside aria-label="Contact info" className="absolute inset-0 z-30 flex flex-col overflow-y-auto border-line bg-panel md:left-auto md:w-[300px] md:border-l xl:relative xl:w-[270px] xl:shrink-0">
      <button type="button" aria-label="Close contact info" onClick={onClose} className="absolute left-2 top-2 grid size-9 place-items-center rounded-full text-dim hover:bg-raised">
        <X size={19} />
      </button>
      <section className="flex flex-col items-center gap-1 px-4 pb-4 pt-9 text-center">
        <UserAvatar user={user} size={96} />
        <h2 className="mt-2 max-w-full truncate text-[17px] font-semibold">{user.username}</h2>
        <p className="text-[12.5px] text-dim">{online ? 'online' : 'offline'}</p>
        <p className="max-w-full text-[13px] [overflow-wrap:anywhere]">{user.bio}</p>
        <p className="max-w-full truncate text-xs text-dim">{user.email}</p>
        <div className="mt-3 flex gap-2.5">
          {quick.map(({ label, Icon, run }) => (
            <button key={label} type="button" onClick={run} className="flex w-[66px] flex-col items-center gap-1 rounded-2xl bg-raised py-2.5 text-violet hover:bg-soft">
              <Icon size={19} />
              <span className="text-[11px] text-dim">{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="px-3.5 pb-3">
        <label className="flex h-9 items-center gap-2 rounded-xl bg-raised px-3 text-dim">
          <Search size={15} aria-hidden="true" />
          <input ref={search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" aria-label="Search messages" className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none" />
        </label>
        {text && (
          <ul className="mt-2 space-y-1">
            {results.map((message) => (
              <li key={message.id}>
                <button type="button" onClick={() => onJump(message.id!)} className="w-full rounded-xl bg-raised px-3 py-2 text-left hover:bg-soft">
                  <span className="block text-[11px] text-dim">{formatListTime(message.timestamp)}</span>
                  <span className="line-clamp-2 text-[13px] [overflow-wrap:anywhere]">{message.content}</span>
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="py-2 text-center text-xs text-dim">No matches.</li>}
          </ul>
        )}
      </section>

      <section className="px-3.5 pb-3">
        <h3 className="mb-2 text-[13px] font-semibold">Shared media</h3>
        {shared.length === 0 ? (
          <p className="text-xs text-dim">Nothing shared yet.</p>
        ) : (
          <>
            <div className="mb-2 grid grid-cols-3 gap-1.5">
              {shared.map((item) => (
                <MediaTile key={item.fileId} url={item.url} fileId={item.fileId} onOpen={(source, name) => setViewer({ source, name })} />
              ))}
            </div>
            {shared.map((item) => (
              <FileRow key={item.fileId} url={item.url} fileId={item.fileId} />
            ))}
          </>
        )}
      </section>

      <button type="button" onClick={onClear} className="mt-auto flex shrink-0 items-center gap-3 border-t border-line px-5 py-4 text-sm font-medium text-[#ff7b93] hover:bg-raised">
        <Trash2 size={17} />
        Clear chat
      </button>
      {viewer && <ImageViewer source={viewer.source} name={viewer.name} onClose={() => setViewer(null)} />}
    </aside>
  );
}
