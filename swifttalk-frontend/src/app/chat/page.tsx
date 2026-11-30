'use client';

import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useChat } from '@/hooks/useChat';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useCalls } from '@/hooks/useCalls';
import { BottomTabs, Rail, type Section } from '@/components/layout/Navigation';
import Sidebar from '@/components/chat/Sidebar';
import NewChatPanel from '@/components/chat/NewChatPanel';
import ChatHeader from '@/components/chat/ChatHeader';
import ChatMessages from '@/components/chat/ChatMessages';
import ChatInput from '@/components/chat/ChatInput';
import ContactPanel from '@/components/chat/ContactPanel';
import CallScreen from '@/components/call/CallScreen';
import CallHistory from '@/components/call/CallHistory';
import ProfilePanel from '@/components/shared/ProfilePanel';
import SettingsPanel from '@/components/shared/SettingsPanel';

export default function ChatPage() {
  const chat = useChat();
  const rtc = useWebRTC(chat.myId);
  const { calls } = useCalls(chat.myId, chat.connected, rtc.call?.phase);
  const [section, setSection] = useState<Section>('chats');
  const [newChat, setNewChat] = useState(false);
  const [info, setInfo] = useState(false);
  const [focus, setFocus] = useState<{ id: number; at: number } | null>(null);
  const [avatarVersion, setAvatarVersion] = useState(0);

  const me = chat.users.find((user) => user.id === chat.myId);
  const others = chat.users.filter((user) => user.id !== chat.myId);
  const active = chat.users.find((user) => user.id === chat.activeId);
  const peer = chat.users.find((user) => user.id === rtc.call?.peerId);
  const unread = Object.values(chat.conversations).reduce((total, item) => total + item.unread, 0);
  const isTyping = !!active && chat.typing.includes(active.id);
  const isOnline = !!active && chat.online.includes(active.id);
  const { openChat } = chat;

  useEffect(() => {
    document.title = unread ? `(${unread}) SwiftTalk` : 'SwiftTalk';
  }, [unread]);

  useEffect(() => {
    const back = () => {
      setInfo(false);
      openChat(null);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [openChat]);

  const select = useCallback(
    (id: number) => {
      if (!window.history.state?.chat) window.history.pushState({ ...window.history.state, chat: true }, '');
      setNewChat(false);
      setFocus(null);
      setInfo(window.innerWidth >= 1280);
      openChat(id);
    },
    [openChat]
  );

  const close = () => {
    setInfo(false);
    openChat(null);
  };

  const navigate = (next: Section) => {
    setNewChat(false);
    setSection(next);
  };

  const clear = () => {
    if (active && window.confirm(`Clear your chat with ${active.username}?`)) {
      void chat.clearChat();
    }
  };

  const tabs = { section, unread, onChange: navigate };

  return (
    <main className="flex h-dvh overflow-hidden bg-night text-ink">
      <Rail {...tabs} />

      <div className={`h-full w-full shrink-0 flex-col border-line bg-panel md:flex md:w-[340px] md:border-r lg:w-[360px] ${chat.activeId ? 'hidden' : 'flex'}`}>
        <div className="relative min-h-0 flex-1">
          {section === 'calls' ? (
            <CallHistory calls={calls} users={chat.users} onOpenChat={select} onCall={(id, video) => void rtc.callUser(id, video)} />
          ) : (
            <Sidebar
              me={me}
              myId={chat.myId}
              users={chat.users}
              conversations={chat.conversations}
              calls={calls}
              activeId={chat.activeId}
              online={chat.online}
              typing={chat.typing}
              avatarVersion={avatarVersion}
              onSelect={select}
              onNewChat={() => setNewChat(true)}
              onOpenProfile={() => navigate('profile')}
            />
          )}
          {newChat && <NewChatPanel users={others} online={chat.online} onSelect={select} onClose={() => setNewChat(false)} />}
          {section === 'profile' && me && (
            <ProfilePanel
              me={me}
              version={avatarVersion}
              onClose={() => navigate('chats')}
              onSettings={() => navigate('settings')}
              onChanged={async () => {
                await chat.loadUsers();
                setAvatarVersion((value) => value + 1);
              }}
            />
          )}
          {section === 'settings' && <SettingsPanel myId={chat.myId} onClose={() => navigate('chats')} />}
        </div>
        <BottomTabs {...tabs} />
      </div>

      <div className={`relative min-w-0 flex-1 md:flex ${chat.activeId ? 'flex' : 'hidden'}`}>
        <section aria-label="Conversation" className="flex min-w-0 flex-1 flex-col">
          {!chat.connected && chat.myId > 0 && (
            <p role="status" className="shrink-0 bg-soft px-4 py-1.5 text-center text-xs font-medium text-violet">
              Connecting…
            </p>
          )}
          {active ? (
            <>
              <ChatHeader
                user={active}
                online={isOnline}
                status={isTyping ? 'typing…' : isOnline ? 'online' : active.bio || 'offline'}
                onBack={close}
                onInfo={() => setInfo((value) => !value)}
                onClear={clear}
                onCall={(video) => void rtc.callUser(active.id, video)}
              />
              <ChatMessages
                key={active.id}
                messages={chat.messages}
                myId={chat.myId}
                loading={chat.loadingHistory}
                typing={isTyping}
                focus={focus}
                onRetry={chat.retry}
              />
              <ChatInput key={`input-${active.id}`} onSend={chat.sendMessage} onTyping={chat.notifyTyping} />
            </>
          ) : (
            <div className="chat-wallpaper grid flex-1 place-items-center p-6 text-center">
              <div>
                <MessageCircle aria-hidden="true" className="accent-fill mx-auto mb-4 size-20 rounded-full p-5 text-white" />
                <h2 className="text-2xl font-semibold">SwiftTalk</h2>
                <p className="mt-2 text-sm text-dim">Select a chat to start messaging and calling.</p>
              </div>
            </div>
          )}
        </section>

        {active && info && (
          <ContactPanel
            key={active.id}
            user={active}
            online={isOnline}
            messages={chat.messages}
            onJump={(id) => {
              if (window.innerWidth < 768) setInfo(false);
              window.setTimeout(() => setFocus({ id, at: Date.now() }), 50);
            }}
            onCall={(video) => void rtc.callUser(active.id, video)}
            onClear={clear}
            onClose={() => setInfo(false)}
          />
        )}
      </div>

      {rtc.error && (
        <div role="alert" className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-raised px-4 py-3 text-sm text-white shadow-xl">
          <span className="flex-1">{rtc.error}</span>
          <button type="button" aria-label="Dismiss" onClick={rtc.clearError}>
            <X size={18} />
          </button>
        </div>
      )}
      <CallScreen rtc={rtc} peer={peer} />
    </main>
  );
}
