import { Download, X } from 'lucide-react';

export default function ImageViewer({ source, name, onClose }: { source: string; name: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-label={name} className="fixed inset-0 z-40 flex flex-col bg-black/95 text-white">
      <div className="flex items-center gap-3 p-3">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-white/10">
          <X />
        </button>
        <p className="min-w-0 flex-1 truncate text-sm">{name}</p>
        <a href={source} download={name} aria-label="Download" className="grid size-10 place-items-center rounded-full hover:bg-white/10">
          <Download />
        </a>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center p-3">
        <img src={`${source}?mode=open`} alt={name} className="max-h-full max-w-full object-contain" />
      </div>
    </div>
  );
}
