package com.SwiftTalk.security;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import com.SwiftTalk.service.CallLogService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

@Component
public class SignalingHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(SignalingHandler.class);
    private static final String USER_ID = "userId";
    private static final Set<String> TYPES = Set.of("offer", "ringing", "answer", "candidate", "end", "rejected",
            "busy", "missed");

    private final Map<Long, Map<String, WebSocketSession>> users = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final CallLogService callLogService;
    private final JwtTokenProvider tokenProvider;

    public SignalingHandler(CallLogService callLogService, JwtTokenProvider tokenProvider) {
        this.callLogService = callLogService;
        this.tokenProvider = tokenProvider;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String token = session.getUri() == null ? null
                : UriComponentsBuilder.fromUri(session.getUri()).build().getQueryParams().getFirst("token");
        if (token == null || !tokenProvider.validateToken(token)) {
            session.close(CloseStatus.POLICY_VIOLATION);
            return;
        }
        Long userId = tokenProvider.getUserIdFromToken(token);
        session.getAttributes().put(USER_ID, userId);
        users.computeIfAbsent(userId, id -> new ConcurrentHashMap<>())
                .put(session.getId(), new ConcurrentWebSocketSessionDecorator(session, 10000, 512 * 1024));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        Long from = (Long) session.getAttributes().get(USER_ID);
        if (from == null) {
            return;
        }
        JsonNode parsed = objectMapper.readTree(message.getPayload());
        if (!(parsed instanceof ObjectNode signal)) {
            return;
        }
        String type = signal.path("type").asText();
        Long to = signal.path("to").asLong();
        if (!TYPES.contains(type) || to == 0 || to.equals(from)) {
            return;
        }
        signal.put("from", String.valueOf(from));
        List<WebSocketSession> targets = sessionsOf(to);
        record(signal.path("callId").asText(), type, from, to, signal.path("isVideoCall").asBoolean(),
                !targets.isEmpty());
        if (targets.isEmpty()) {
            if (type.equals("offer")) {
                send(users.getOrDefault(from, Map.of()).get(session.getId()), reply("unavailable", signal, to));
            }
            return;
        }
        String payload = signal.toString();
        targets.forEach(target -> send(target, payload));

        if (type.equals("answer") || type.equals("rejected")) {
            String handled = reply("handled", signal, to);
            users.getOrDefault(from, Map.of()).forEach((id, other) -> {
                if (!id.equals(session.getId())) {
                    send(other, handled);
                }
            });
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Long userId = (Long) session.getAttributes().get(USER_ID);
        if (userId != null) {
            users.computeIfPresent(userId, (id, sessions) -> {
                sessions.remove(session.getId());
                return sessions.isEmpty() ? null : sessions;
            });
        }
    }

    private String reply(String type, ObjectNode signal, Long from) {
        return objectMapper.createObjectNode()
                .put("type", type)
                .put("callId", signal.path("callId").asText())
                .put("from", String.valueOf(from))
                .toString();
    }

    private List<WebSocketSession> sessionsOf(Long userId) {
        return users.getOrDefault(userId, Map.of()).values().stream().filter(WebSocketSession::isOpen).toList();
    }

    private void send(WebSocketSession session, String payload) {
        if (session == null || !session.isOpen()) {
            return;
        }
        try {
            session.sendMessage(new TextMessage(payload));
        } catch (IOException ex) {
            log.warn("Could not deliver a call signal: {}", ex.getMessage());
        }
    }

    private void record(String callId, String type, Long from, Long to, boolean video, boolean reachable) {
        if (type.equals("candidate") || type.equals("ringing")) {
            return;
        }
        try {
            callLogService.record(callId, type, from, to, video, reachable);
        } catch (RuntimeException ex) {
            log.warn("Could not save the call log: {}", ex.getMessage());
        }
    }
}
