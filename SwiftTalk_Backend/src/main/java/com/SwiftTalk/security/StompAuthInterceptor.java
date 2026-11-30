package com.SwiftTalk.security;

import java.util.List;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class StompAuthInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider tokenProvider;

    public StompAuthInterceptor(JwtTokenProvider tokenProvider) {
        this.tokenProvider = tokenProvider;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        if (command == StompCommand.CONNECT || command == StompCommand.STOMP) {
            String header = accessor.getFirstNativeHeader("Authorization");
            String token = header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
            if (token == null || !tokenProvider.validateToken(token)) {
                throw new MessagingException("unauthorized");
            }
            String userId = String.valueOf(tokenProvider.getUserIdFromToken(token));
            accessor.setUser(new UsernamePasswordAuthenticationToken(userId, null, List.of()));
        } else if (command == StompCommand.SEND || command == StompCommand.SUBSCRIBE) {
            String destination = accessor.getDestination();
            boolean allowed = destination != null && (command == StompCommand.SEND
                    ? destination.startsWith("/app/")
                    : destination.startsWith("/user/queue/") || destination.equals("/topic/presence"));
            if (accessor.getUser() == null || !allowed) {
                throw new MessagingException("unauthorized");
            }
        }
        return message;
    }
}
