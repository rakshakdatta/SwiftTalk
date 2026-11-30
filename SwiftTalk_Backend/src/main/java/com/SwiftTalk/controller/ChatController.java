package com.SwiftTalk.controller;

import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.SwiftTalk.dto.ChatEvent;
import com.SwiftTalk.dto.ChatMessageDTO;
import com.SwiftTalk.dto.ConversationResponse;
import com.SwiftTalk.dto.MessageResponse;
import com.SwiftTalk.entity.User;
import com.SwiftTalk.service.ChatService;
import com.SwiftTalk.service.PresenceService;

@RestController
public class ChatController {

    private static final int MAX_LENGTH = 4000;

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatService chatService;
    private final PresenceService presenceService;

    public ChatController(SimpMessagingTemplate messagingTemplate, ChatService chatService,
            PresenceService presenceService) {
        this.messagingTemplate = messagingTemplate;
        this.chatService = chatService;
        this.presenceService = presenceService;
    }

    @MessageMapping("/chat.private")
    public void sendPrivateMessage(@Payload ChatMessageDTO dto, Principal principal) {
        String content = dto.getContent();
        if (dto.getReceiverId() == null || content == null || content.isBlank() || content.length() > MAX_LENGTH) {
            return;
        }
        dto.setSenderId(Long.valueOf(principal.getName()));
        dto.setChatRoomId(null);
        dto.setTimestamp(Instant.now().toString());

        MessageResponse saved = chatService.sendMessage(dto);
        saved.setClientId(dto.getClientId());

        deliver(saved.getReceiverId(), "/queue/private", saved);
        if (!saved.getReceiverId().equals(saved.getSenderId())) {
            deliver(saved.getSenderId(), "/queue/private", saved);
        }
    }

    @MessageMapping("/chat.read")
    public void markRead(@Payload ChatEvent event, Principal principal) {
        Long readerId = Long.valueOf(principal.getName());
        if (event.partnerId() != null && chatService.markRead(readerId, event.partnerId()) > 0) {
            deliver(event.partnerId(), "/queue/read", Map.of("readerId", readerId));
        }
    }

    @MessageMapping("/chat.typing")
    public void typing(@Payload ChatEvent event, Principal principal) {
        if (event.partnerId() != null) {
            deliver(event.partnerId(), "/queue/typing",
                    Map.of("userId", Long.valueOf(principal.getName()), "typing", event.typing()));
        }
    }

    @GetMapping("/presence")
    public Set<Long> presence() {
        return presenceService.onlineUsers();
    }

    @GetMapping("/conversations")
    public List<ConversationResponse> conversations(Authentication authentication) {
        return chatService.getConversations(currentUserId(authentication));
    }

    @GetMapping("/messages/{senderId}/{receiverId}")
    public List<MessageResponse> getMessages(@PathVariable Long senderId, @PathVariable Long receiverId,
            Authentication authentication) {
        Long currentUserId = currentUserId(authentication);
        if (!currentUserId.equals(senderId) && !currentUserId.equals(receiverId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        Long partnerId = currentUserId.equals(senderId) ? receiverId : senderId;
        return chatService.getMessagesBetweenUsers(currentUserId, partnerId);
    }

    @DeleteMapping("/messages/clear")
    public String clearChat(@RequestParam Long partnerId, Authentication authentication) {
        chatService.clearChatHistory(currentUserId(authentication), partnerId);
        return "Chat cleared";
    }

    private void deliver(Long userId, String destination, Object payload) {
        messagingTemplate.convertAndSendToUser(String.valueOf(userId), destination, payload);
    }

    private Long currentUserId(Authentication authentication) {
        return ((User) authentication.getPrincipal()).getId();
    }
}
