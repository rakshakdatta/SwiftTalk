package com.SwiftTalk.service;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.context.annotation.Lazy;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Service
public class PresenceService {

    private final Map<String, Long> sessions = new ConcurrentHashMap<>();
    private final SimpMessagingTemplate messagingTemplate;

    public PresenceService(@Lazy SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public Set<Long> onlineUsers() {
        return Set.copyOf(sessions.values());
    }

    @EventListener
    public void connected(SessionConnectedEvent event) {
        if (event.getUser() == null) {
            return;
        }
        String sessionId = StompHeaderAccessor.wrap(event.getMessage()).getSessionId();
        if (sessionId != null) {
            sessions.put(sessionId, Long.valueOf(event.getUser().getName()));
            broadcast();
        }
    }

    @EventListener
    public void disconnected(SessionDisconnectEvent event) {
        if (sessions.remove(event.getSessionId()) != null) {
            broadcast();
        }
    }

    private void broadcast() {
        messagingTemplate.convertAndSend("/topic/presence", onlineUsers());
    }
}
