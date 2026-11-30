package com.SwiftTalk.service;

import java.util.List;

import com.SwiftTalk.dto.CallEntry;

public interface CallLogService {

    void record(String callId, String type, Long from, Long to, boolean video, boolean reachable);

    List<CallEntry> history(Long userId);
}
