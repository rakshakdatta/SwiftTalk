'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

export default function SidePanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="absolute inset-0 z-20 flex flex-col bg-night">
      <header className="flex h-16 shrink-0 items-center gap-3 bg-panel px-2">
        <button type="button" aria-label="Back" onClick={onClose} className="grid size-10 place-items-center rounded-full text-dim hover:bg-raised">
          <ArrowLeft size={22} />
        </button>
        <h2 className="text-lg font-semibold">{title}</h2>
      </header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">{children}</div>
    </div>
  );
}
