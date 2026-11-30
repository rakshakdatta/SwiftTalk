import { MessageCircle, Phone, Settings, User } from 'lucide-react';

export type Section = 'chats' | 'calls' | 'profile' | 'settings';

const items = [
  { key: 'chats' as const, label: 'Chats', Icon: MessageCircle },
  { key: 'calls' as const, label: 'Calls', Icon: Phone },
  { key: 'profile' as const, label: 'Profile', Icon: User },
];

interface Props {
  section: Section;
  unread: number;
  onChange: (section: Section) => void;
}

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span aria-hidden="true" className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-violet px-1 text-[10px] font-bold text-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function Rail({ section, unread, onChange }: Props) {
  const button = (key: Section, label: string, Icon: typeof Phone, extra = '') => (
    <button
      key={key}
      type="button"
      aria-label={label}
      title={label}
      aria-current={section === key || undefined}
      onClick={() => onChange(key)}
      className={`relative grid size-11 place-items-center rounded-2xl ${section === key ? 'bg-soft text-violet' : 'text-dim hover:bg-raised'} ${extra}`}
    >
      <Icon size={22} />
      {key === 'chats' && <Badge count={unread} />}
    </button>
  );

  return (
    <nav aria-label="Sections" className="hidden w-[68px] shrink-0 flex-col items-center gap-3 border-r border-line bg-rail py-4 md:flex">
      {items.map(({ key, label, Icon }) => button(key, label, Icon))}
      {button('settings', 'Settings', Settings, 'mt-auto')}
    </nav>
  );
}

export function BottomTabs({ section, unread, onChange }: Props) {
  return (
    <nav aria-label="Sections" className="flex shrink-0 justify-around border-t border-line bg-panel pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 md:hidden">
      {items.map(({ key, label, Icon }) => {
        const selected = section === key || (key === 'profile' && section === 'settings');
        return (
          <button
            key={key}
            type="button"
            aria-current={selected || undefined}
            onClick={() => onChange(key)}
            className={`flex w-20 flex-col items-center gap-0.5 text-[11px] ${selected ? 'text-violet' : 'text-dim'}`}
          >
            <span className="relative px-2">
              <Icon size={22} />
              {key === 'chats' && <Badge count={unread} />}
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
