package com.SwiftTalk.dto;

public record ConversationResponse(Long partnerId, MessageResponse lastMessage, long unread) {
}
