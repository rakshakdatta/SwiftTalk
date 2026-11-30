package com.SwiftTalk.dto;

import java.time.LocalDateTime;

public record CallEntry(Long id, Long partnerId, boolean outgoing, boolean video, boolean answered, boolean declined,
        int durationInSeconds, LocalDateTime timestamp) {
}
