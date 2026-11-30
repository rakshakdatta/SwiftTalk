'use client';

import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api from '@/lib/axios';
import { toBackendUrl } from '@/lib/backend';
import { formatSize } from '@/lib/format';
import type { FileMeta } from '@/types/chat';

const cache = new Map<string, Promise<FileMeta>>();

function loadMeta(fileId: string) {
  let request = cache.get(fileId);
  if (!request) {
    request = api.get<FileMeta>(`/attachments/meta/${fileId}`).then(({ data }) => data);
    request.catch(() => cache.delete(fileId));
    cache.set(fileId, request);
  }
  return request;
}

export function useFileMeta(fileId: string) {
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let active = true;
    loadMeta(fileId).then(
      (data) => active && setMeta(data),
      () => active && setGone(true)
    );
    return () => {
      active = false;
    };
  }, [fileId]);

  return { meta, gone };
}

export default function Attachment({
  url,
  fileId,
  onOpenImage,
  onLoad,
}: {
  url: string;
  fileId: string;
  onOpenImage: (source: string, name: string) => void;
  onLoad: () => void;
}) {
  const { meta, gone } = useFileMeta(fileId);
  const source = toBackendUrl(url);

  if (gone) return <p className="py-1 pr-2 text-sm italic opacity-70">This file is no longer available.</p>;
  if (!meta) return <div className="h-16 w-56 animate-pulse rounded-xl bg-white/10" />;

  if (meta.mimeType.startsWith('image/')) {
    return (
      <button type="button" onClick={() => onOpenImage(source, meta.fileName)} className="block">
        <img
          src={`${source}?mode=open`}
          alt={meta.fileName}
          onLoad={onLoad}
          className="max-h-80 min-h-24 w-auto min-w-48 max-w-full rounded-[14px] bg-black/20 object-contain"
        />
      </button>
    );
  }
  if (meta.mimeType.startsWith('video/')) {
    return <video controls playsInline preload="metadata" src={`${source}?mode=open`} onLoadedMetadata={onLoad} className="max-h-80 w-full max-w-xs rounded-[14px] bg-black" />;
  }
  if (meta.mimeType.startsWith('audio/')) {
    return <audio controls preload="metadata" src={`${source}?mode=open`} className="h-11 w-64 max-w-full" />;
  }

  return (
    <a href={source} download={meta.fileName} className="flex w-64 max-w-full items-center gap-3 rounded-xl bg-black/20 p-3 hover:bg-black/30">
      <FileText size={28} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{meta.fileName}</span>
        <span className="block text-xs opacity-70">
          {formatSize(meta.size)} · {meta.fileName.split('.').pop()?.toUpperCase()}
        </span>
      </span>
      <Download size={19} className="shrink-0" aria-label="Download" />
    </a>
  );
}
