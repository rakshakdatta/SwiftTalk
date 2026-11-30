import { AlertCircle, Check, CheckCheck, Clock } from 'lucide-react';
import type { Message } from '@/types/chat';

export default function Ticks({ message, onBubble = false }: { message: Message; onBubble?: boolean }) {
  const faded = onBubble ? 'text-white/70' : 'text-dim';
  if (message.failed) return <AlertCircle aria-label="Not sent" size={14} className="shrink-0 text-[#ff8da0]" />;
  if (!message.id) return <Clock aria-label="Sending" size={13} className={`shrink-0 ${faded}`} />;
  if (message.read) return <CheckCheck aria-label="Read" size={16} className="shrink-0 text-[#6fe0ff]" />;
  return <Check aria-label="Sent" size={16} className={`shrink-0 ${faded}`} />;
}
