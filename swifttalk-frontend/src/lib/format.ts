const attachmentPattern = /^📎 (Document|Image|Audio|Video|Other) shared: (\S+)$/;

export function parseAttachment(content: string) {
  const match = content.match(attachmentPattern);
  if (!match || !match[2].includes('/attachments/download/')) return null;
  return { kind: match[1], url: match[2], fileId: match[2].split('/').pop() ?? '' };
}

export function previewText(content: string) {
  const attachment = parseAttachment(content);
  if (!attachment) return content;
  const labels: Record<string, string> = {
    Image: '📷 Photo',
    Video: '🎥 Video',
    Audio: '🎵 Audio',
    Document: '📄 Document',
    Other: '📎 File',
  };
  return labels[attachment.kind];
}

export function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatListTime(value: string) {
  const day = formatDay(value);
  return day === 'Today' ? formatTime(value) : day;
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 1);
  return letters.toUpperCase();
}

export function describeCall(call: { outgoing: boolean; answered: boolean; declined: boolean; video: boolean }) {
  const kind = call.video ? 'video call' : 'voice call';
  if (call.answered) return `${call.outgoing ? 'Outgoing' : 'Incoming'} ${kind}`;
  if (call.declined) return `Declined ${kind}`;
  return call.outgoing ? `Unanswered ${kind}` : `Missed ${kind}`;
}
