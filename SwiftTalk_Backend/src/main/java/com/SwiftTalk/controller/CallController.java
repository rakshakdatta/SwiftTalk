package com.SwiftTalk.controller;

import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.SwiftTalk.dto.CallEntry;
import com.SwiftTalk.entity.User;
import com.SwiftTalk.service.CallLogService;

@RestController
public class CallController {

    private final CallLogService callLogService;

    public CallController(CallLogService callLogService) {
        this.callLogService = callLogService;
    }

    @GetMapping("/calls")
    public List<CallEntry> history(Authentication authentication) {
        return callLogService.history(((User) authentication.getPrincipal()).getId());
    }
}
