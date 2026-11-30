'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Camera, FileText, Headphones, Image as ImageIcon, Paperclip, SendHorizontal, Smile, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import api from '@/lib/axios';
import { formatSize } from '@/lib/format';
import { errorMessage } from '@/lib/session';

import { readPreference } from '@/lib/prefs';
import type { Theme } from 'emoji-picker-react';

const EmojiPicker = dynamic(() => import('emoji-picker-react'), { ssr: false });

const MAX_SIZE = 25 * 1024 * 1024;

const choices = [
  { label: 'Photos & videos', Icon: ImageIcon, accept: 'image/*,video/*', color: '#2f7fb5' },
  { label: 'Audio', Icon: Headphones, accept: 'audio/*', color: '#c9742c' },
  { label: 'Document', Icon: FileText, accept: '', color: '#6d5bd0' },
];

function kindOf(file: File) {
  if (file.type.startsWith('image/')) return 'Image';
  if (file.type.startsWith('video/')) return 'Video';
  if (file.type.startsWith('audio/')) return 'Audio';
  return 'Document';
}

export default function ChatInput({ onSend, onTyping }: { onSend: (content: string) => void; onTyping: () => void }) {
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [menu, setMenu] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const area = box.current;
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight, 130)}px`;
  }, [text]);

  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText('');
    setEmoji(false);
    box.current?.focus();
  };

  const choose = (accept: string) => {
    setMenu(false);
    if (!picker.current) return;
    picker.current.accept = accept;
    picker.current.click();
  };

  const accept = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (selected.size > MAX_SIZE) {
      setError('Choose a file up to 25 MB.');
      return;
    }
    setError('');
    setFile(selected);
  };

  const upload = async () => {
    if (!file) return;
    setError('');
    setProgress(0);
    try {
      const form = new FormData();
      form.append('file', file);
      const { data } = await api.post<{ downloadUrl: string }>('/attachments/upload-temp', form, {
        onUploadProgress: (event) => setProgress(Math.round((event.loaded / (event.total || file.size)) * 100)),
      });
      onSend(`📎 ${kindOf(file)} shared: ${data.downloadUrl}`);
      setFile(null);
    } catch (failure) {
      setError(errorMessage(failure, 'Upload failed. Try again.'));
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="relative shrink-0 bg-panel px-2 py-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4">
      {error && <p role="alert" className="px-2 pb-1 text-sm text-[#ff7b93]">{error}</p>}
      {emoji && (
        <div className="absolute bottom-full left-2 z-30 mb-1">
          <EmojiPicker
            width="min(340px, calc(100vw - 16px))"
            height={360}
            lazyLoadEmojis
            theme={'dark' as Theme}
            previewConfig={{ showPreview: false }}
            onEmojiClick={(data) => setText((current) => current + data.emoji)}
          />
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 items-end rounded-3xl bg-raised px-1.5">
          <button type="button" aria-label="Emoji" aria-pressed={emoji} onClick={() => setEmoji(!emoji)} className="grid size-11 shrink-0 place-items-center text-dim">
            {emoji ? <X size={22} /> : <Smile size={22} />}
          </button>
          <textarea
            ref={box}
            rows={1}
            value={text}
            aria-label="Message"
            placeholder="Message"
            maxLength={4000}
            onFocus={() => setEmoji(false)}
            onChange={(event) => {
              setText(event.target.value);
              if (event.target.value) onTyping();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && readPreference('enterToSend') && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            className="min-w-0 flex-1 resize-none bg-transparent py-3 text-[15px] leading-5 text-ink outline-none"
          />
          <Popover open={menu} onOpenChange={setMenu}>
            <PopoverTrigger asChild>
              <button type="button" aria-label="Attach" className="grid size-11 shrink-0 place-items-center text-dim">
                <Paperclip size={21} />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-52 rounded-2xl bg-raised p-2 shadow-xl">
              {choices.map(({ label, Icon, accept, color }) => (
                <button key={label} type="button" onClick={() => choose(accept)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-sm font-medium text-ink hover:bg-soft">
                  <span className="grid size-9 place-items-center rounded-full text-white" style={{ background: color }}>
                    <Icon size={18} />
                  </span>
                  {label}
                </button>
              ))}
            </PopoverContent>
          </Popover>
          <button type="button" aria-label="Camera" onClick={() => camera.current?.click()} className="grid size-11 shrink-0 place-items-center text-dim">
            <Camera size={21} />
          </button>
        </div>
        <button
          type="button"
          aria-label="Send"
          onClick={submit}
          disabled={!text.trim()}
          className="grid size-11 shrink-0 place-items-center accent-fill rounded-full text-white disabled:opacity-50"
        >
          <SendHorizontal size={20} />
        </button>
      </div>

      <input
        ref={picker}
        type="file"
        hidden
        onChange={accept}
      />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={accept} />

      {file && (
        <div role="dialog" aria-label="Send file" className="fixed inset-0 z-40 flex flex-col bg-night text-white">
          <div className="flex items-center gap-3 p-3">
            <button type="button" aria-label="Cancel" disabled={progress !== null} onClick={() => { setFile(null); setError(''); }} className="grid size-10 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40">
              <X />
            </button>
            <p className="min-w-0 flex-1 truncate text-sm">{file.name}</p>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center p-4">
            {preview && file.type.startsWith('image/') ? (
              <img src={preview} alt="" className="max-h-full max-w-full object-contain" />
            ) : preview && file.type.startsWith('video/') ? (
              <video src={preview} controls playsInline className="max-h-full max-w-full" />
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-white/5 px-10 py-12">
                <FileText size={64} className="text-slate-300" />
                <p className="text-sm text-slate-300">{formatSize(file.size)}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {error && <p role="alert" className="mr-auto text-sm text-red-300">{error}</p>}
            {progress !== null && <p className="mr-auto text-sm text-slate-300">Sending… {progress}%</p>}
            <button type="button" aria-label="Send file" onClick={upload} disabled={progress !== null} className="grid size-14 place-items-center accent-fill rounded-full shadow-lg disabled:opacity-50">
              <SendHorizontal size={24} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
