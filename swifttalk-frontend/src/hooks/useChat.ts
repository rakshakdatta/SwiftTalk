import { useCallback, useEffect, useRef, useState } from 'react';
import { Client, type IMessage } from '@stomp/stompjs';
import api from '@/lib/axios';
import { BACKEND_URL } from '@/lib/backend';
import { logout } from '@/lib/session';
import type { Conversation, Message, User } from '@/types/chat';

const SEND_TIMEOUT = 8000;
const TYPING_REPEAT = 2000;

export function useChat() {
  const [myId, setMyId] = useState(0);
  const [users, setUsers] = useState<User[]>([]);
  const [conversations, setConversations] = useState<Record<number, Conversation>>({});
  const [activeId, setActiveId] = useState<number | null>(null);
  const [history, setHistory] = useState<Message[]>([]);
  const [pending, setPending] = useState<Message[]>([]);
  const [online, setOnline] = useState<number[]>([]);
  const [typing, setTyping] = useState<number[]>([]);
  const [connected, setConnected] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const client = useRef<Client | null>(null);
  const myIdRef = useRef(0);
  const activeRef = useRef<number | null>(null);
  const usersRef = useRef<User[]>([]);
  const outbox = useRef<Message[]>([]);
  const typingTimers = useRef<Record<number, number>>({});
  const lastTypingSent = useRef(0);

  const publish = useCallback((destination: string, body: object) => {
    if (!client.current?.connected) return false;
    client.current.publish({ destination, body: JSON.stringify(body) });
    return true;
  }, []);

  const loadUsers = useCallback(async () => {
    const { data } = await api.get<User[]>('/users');
    usersRef.current = data;
    setUsers(data);
  }, []);

  const loadConversations = useCallback(async () => {
    const { data } = await api.get<Conversation[]>('/conversations');
    setConversations(Object.fromEntries(data.map((item) => [item.partnerId, item])));
  }, []);

  const markRead = useCallback((partnerId: number) => {
    if (document.visibilityState !== 'visible') return;
    if (!publish('/app/chat.read', { partnerId })) return;
    setConversations((current) =>
      current[partnerId] ? { ...current, [partnerId]: { ...current[partnerId], unread: 0 } } : current
    );
  }, [publish]);

  const loadHistory = useCallback(async (partnerId: number) => {
    const { data } = await api.get<Message[]>(`/messages/${myIdRef.current}/${partnerId}`);
    if (activeRef.current !== partnerId) return;
    setHistory(data);
    setLoadingHistory(false);
    markRead(partnerId);
  }, [markRead]);

  const receive = useCallback((message: Message) => {
    const mine = message.senderId === myIdRef.current;
    const partnerId = mine ? message.receiverId : message.senderId;
    const viewing = activeRef.current === partnerId;

    if (message.clientId) {
      outbox.current = outbox.current.filter((item) => item.clientId !== message.clientId);
      setPending((current) => current.filter((item) => item.clientId !== message.clientId));
    }
    if (viewing) {
      setHistory((current) =>
        current.some((item) => item.id === message.id) ? current : [...current, message]
      );
    }
    setConversations((current) => ({
      ...current,
      [partnerId]: {
        partnerId,
        lastMessage: message,
        unread: mine ? current[partnerId]?.unread ?? 0 : (current[partnerId]?.unread ?? 0) + 1,
      },
    }));
    if (!mine) {
      setTyping((current) => current.filter((id) => id !== partnerId));
      if (viewing) markRead(partnerId);
    }
    if (!usersRef.current.some((user) => user.id === partnerId)) void loadUsers();
  }, [loadUsers, markRead]);

  useEffect(() => {
    const id = Number(localStorage.getItem('userId'));
    const token = localStorage.getItem('token');
    if (!id || !token) {
      logout();
      return;
    }
    myIdRef.current = id;
    setMyId(id);
    void loadUsers().catch(() => {});
    void loadConversations().catch(() => {});

    const read = <T,>(frame: IMessage) => JSON.parse(frame.body) as T;
    const stomp = new Client({
      brokerURL: `${BACKEND_URL.replace(/^http/, 'ws')}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 2000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setConnected(true);
        stomp.subscribe('/user/queue/private', (frame) => receive(read<Message>(frame)));
        stomp.subscribe('/user/queue/read', (frame) => {
          const { readerId } = read<{ readerId: number }>(frame);
          const seen = (item: Message) =>
            item.receiverId === readerId && item.senderId === myIdRef.current ? { ...item, read: true } : item;
          setHistory((current) => current.map(seen));
          setConversations((current) =>
            current[readerId]
              ? { ...current, [readerId]: { ...current[readerId], lastMessage: seen(current[readerId].lastMessage) } }
              : current
          );
        });
        stomp.subscribe('/user/queue/typing', (frame) => {
          const event = read<{ userId: number; typing: boolean }>(frame);
          window.clearTimeout(typingTimers.current[event.userId]);
          setTyping((current) => {
            const others = current.filter((item) => item !== event.userId);
            return event.typing ? [...others, event.userId] : others;
          });
          if (event.typing) {
            typingTimers.current[event.userId] = window.setTimeout(
              () => setTyping((current) => current.filter((item) => item !== event.userId)),
              5000
            );
          }
        });
        stomp.subscribe('/topic/presence', (frame) => {
          const ids = read<number[]>(frame);
          setOnline(ids);
          if (ids.some((item) => !usersRef.current.some((user) => user.id === item))) {
            void loadUsers().catch(() => {});
          }
        });

        void api.get<number[]>('/presence').then(({ data }) => setOnline(data)).catch(() => {});
        void loadUsers().catch(() => {});
        void loadConversations().catch(() => {});
        if (activeRef.current) void loadHistory(activeRef.current).catch(() => {});

        const waiting = outbox.current;
        outbox.current = [];
        for (const item of waiting) publish('/app/chat.private', item);
      },
      onWebSocketClose: () => {
        setConnected(false);
        setTyping([]);
        void api.get('/presence').catch(() => {});
      },
    });
    client.current = stomp;
    stomp.activate();

    const onVisible = () => {
      if (activeRef.current) markRead(activeRef.current);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      client.current = null;
      void stomp.deactivate();
    };
  }, [loadConversations, loadHistory, loadUsers, markRead, publish, receive]);

  const openChat = useCallback((partnerId: number | null) => {
    activeRef.current = partnerId;
    setActiveId(partnerId);
    setHistory([]);
    setLoadingHistory(partnerId !== null);
    if (partnerId !== null) {
      void loadHistory(partnerId).catch(() => setLoadingHistory(false));
    }
  }, [loadHistory]);

  const sendMessage = useCallback((content: string) => {
    const receiverId = activeRef.current;
    const text = content.trim();
    if (!receiverId || !text) return;

    const message: Message = {
      clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      senderId: myIdRef.current,
      receiverId,
      content: text,
      timestamp: new Date().toISOString(),
    };
    setPending((current) => [...current, message]);
    publish('/app/chat.typing', { partnerId: receiverId, typing: false });
    lastTypingSent.current = 0;
    if (!publish('/app/chat.private', message)) outbox.current.push(message);

    window.setTimeout(() => {
      if (outbox.current.some((item) => item.clientId === message.clientId)) return;
      setPending((current) =>
        current.map((item) => (item.clientId === message.clientId ? { ...item, failed: true } : item))
      );
    }, SEND_TIMEOUT);
  }, [publish]);

  const retry = useCallback((message: Message) => {
    setPending((current) => current.filter((item) => item.clientId !== message.clientId));
    sendMessage(message.content);
  }, [sendMessage]);

  const notifyTyping = useCallback(() => {
    const partnerId = activeRef.current;
    if (!partnerId || Date.now() - lastTypingSent.current < TYPING_REPEAT) return;
    if (publish('/app/chat.typing', { partnerId, typing: true })) lastTypingSent.current = Date.now();
  }, [publish]);

  const clearChat = useCallback(async () => {
    const partnerId = activeRef.current;
    if (!partnerId) return;
    await api.delete('/messages/clear', { params: { partnerId } });
    setHistory([]);
    await loadConversations();
  }, [loadConversations]);

  const messages = [...history, ...pending.filter((item) => item.receiverId === activeId)];

  return {
    myId,
    users,
    conversations,
    activeId,
    messages,
    online,
    typing,
    connected,
    loadingHistory,
    openChat,
    sendMessage,
    retry,
    notifyTyping,
    clearChat,
    loadUsers,
  };
}
