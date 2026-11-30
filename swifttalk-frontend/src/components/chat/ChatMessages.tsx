'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Attachment from './Attachment';
import ImageViewer from './ImageViewer';
import Ticks from './Ticks';
import { formatDay, formatTime, parseAttachment } from '@/lib/format';
import type { Message } from '@/types/chat';

interface Props {
  messages: Message[];
  myId: number;
  loading: boolean;
  typing: boolean;
  focus: { id: number; at: number } | null;
  onRetry: (message: Message) => void;
}

export default function ChatMessages({ messages, myId, loading, typing, focus, onRetry }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [away, setAway] = useState(false);
  const [viewer, setViewer] = useState<{ source: string; name: string } | null>(null);

  const toBottom = useCallback(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, []);

  const follow = useCallback(() => {
    if (stick.current) toBottom();
  }, [toBottom]);

  const last = messages[messages.length - 1];
  useLayoutEffect(() => {
    if (last?.senderId === myId && !last.id) stick.current = true;
    follow();
  }, [last, myId, typing, follow]);

  useEffect(() => {
    if (!focus) return;
    const row = scroller.current?.querySelector<HTMLElement>(`[data-message="${focus.id}"]`);
    if (!row) return;
    stick.current = false;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('flash');
    const timer = window.setTimeout(() => row.classList.remove('flash'), 1700);
    return () => window.clearTimeout(timer);
  }, [focus]);

  const onScroll = () => {
    const box = scroller.current;
    if (!box) return;
    const distance = box.scrollHeight - box.scrollTop - box.clientHeight;
    stick.current = distance < 120;
    setAway(distance > 300);
  };

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={onScroll} className="chat-wallpaper h-full overflow-y-auto px-3 py-3 sm:px-[6%]">
        <div className="flex min-h-full flex-col justify-end">
          {loading && <p className="mx-auto w-fit rounded-full bg-panel px-3 py-1.5 text-xs text-dim">Loading…</p>}
          {!loading && messages.length === 0 && (
            <p className="mx-auto mb-4 w-fit rounded-full bg-panel px-4 py-2 text-center text-[13px] text-dim">
              No messages yet. Say hello 👋
            </p>
          )}
          {messages.map((message, index) => {
            const mine = message.senderId === myId;
            const previous = messages[index - 1];
            const newDay = !previous || formatDay(previous.timestamp) !== formatDay(message.timestamp);
            const first = newDay || previous.senderId !== message.senderId;
            const attachment = parseAttachment(message.content);

            return (
              <Fragment key={message.id ?? message.clientId}>
                {newDay && (
                  <p className="sticky top-0 z-10 mx-auto my-2 w-fit rounded-full bg-panel/95 px-3 py-1 text-xs text-dim">
                    {formatDay(message.timestamp)}
                  </p>
                )}
                <div data-message={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'} ${first ? 'mt-2.5' : 'mt-1'}`}>
                  <div
                    className={`max-w-[85%] rounded-[18px] sm:max-w-[65%] ${mine ? 'bubble-mine rounded-br-[5px] text-white' : 'rounded-bl-[5px] bg-raised text-ink'} ${
                      attachment ? 'p-1.5' : 'px-3 py-2'
                    }`}
                  >
                    {attachment ? (
                      <Attachment
                        url={attachment.url}
                        fileId={attachment.fileId}
                        onOpenImage={(source, name) => setViewer({ source, name })}
                        onLoad={follow}
                      />
                    ) : (
                      <span className="whitespace-pre-wrap text-[14.5px] leading-snug [overflow-wrap:anywhere]">{message.content}</span>
                    )}
                    <span className={`float-right ml-3 mt-1.5 flex items-center gap-1 text-[10.5px] leading-none ${mine ? 'text-white/70' : 'text-dim'}`}>
                      {formatTime(message.timestamp)}
                      {mine && <Ticks message={message} onBubble />}
                    </span>
                  </div>
                </div>
                {message.failed && (
                  <button type="button" onClick={() => onRetry(message)} className="ml-auto mt-1 block text-xs font-semibold text-[#ff7b93] underline">
                    Not sent. Tap to retry
                  </button>
                )}
              </Fragment>
            );
          })}
          {typing && (
            <div className="mt-2.5 flex w-fit items-center gap-1 rounded-[18px] rounded-bl-[5px] bg-raised px-3.5 py-3.5" aria-label="typing">
              {[0, 150, 300].map((delay) => (
                <span key={delay} className="size-1.5 animate-bounce rounded-full bg-dim" style={{ animationDelay: `${delay}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {away && (
        <button
          type="button"
          aria-label="Scroll to latest"
          onClick={() => {
            stick.current = true;
            toBottom();
          }}
          className="absolute bottom-3 right-4 grid size-10 place-items-center rounded-full bg-raised text-ink shadow-lg"
        >
          <ChevronDown size={22} />
        </button>
      )}

      {viewer && <ImageViewer source={viewer.source} name={viewer.name} onClose={() => setViewer(null)} />}
    </div>
  );
}
