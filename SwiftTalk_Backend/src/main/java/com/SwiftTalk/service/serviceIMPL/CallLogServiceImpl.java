package com.SwiftTalk.service.serviceIMPL;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.SwiftTalk.dto.CallEntry;
import com.SwiftTalk.entity.CallLog;
import com.SwiftTalk.entity.CallLog.CallStatus;
import com.SwiftTalk.repository.CallLogRepository;
import com.SwiftTalk.repository.UserRepository;
import com.SwiftTalk.service.CallLogService;

@Service
public class CallLogServiceImpl implements CallLogService {

    private static final int HISTORY_LIMIT = 100;

    private final CallLogRepository callLogRepository;
    private final UserRepository userRepository;

    public CallLogServiceImpl(CallLogRepository callLogRepository, UserRepository userRepository) {
        this.callLogRepository = callLogRepository;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public void record(String callId, String type, Long from, Long to, boolean video, boolean reachable) {
        if (callId == null || callId.isBlank() || callId.length() > 64) {
            return;
        }
        CallLog call = callLogRepository.findFirstByCallId(callId).orElse(null);

        if (type.equals("offer")) {
            if (call == null) {
                callLogRepository.save(CallLog.builder()
                        .callId(callId)
                        .caller(userRepository.findById(from).orElseThrow())
                        .receiver(userRepository.findById(to).orElseThrow())
                        .isVideoCall(video)
                        .status(reachable ? CallStatus.STARTED : CallStatus.MISSED)
                        .timestamp(LocalDateTime.now())
                        .build());
            }
            return;
        }
        if (call == null || !involves(call, from, to)) {
            return;
        }
        switch (type) {
            case "answer" -> {
                if (call.getAnsweredAt() == null) {
                    call.setAnsweredAt(LocalDateTime.now());
                }
            }
            case "end" -> {
                if (call.getAnsweredAt() == null) {
                    call.setStatus(CallStatus.MISSED);
                } else {
                    call.setStatus(CallStatus.ENDED);
                    call.setDurationInSeconds(
                            (int) Duration.between(call.getAnsweredAt(), LocalDateTime.now()).toSeconds());
                }
            }
            case "missed", "busy" -> call.setStatus(CallStatus.MISSED);
            case "rejected" -> call.setStatus(CallStatus.DECLINED);
            default -> {
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<CallEntry> history(Long userId) {
        return callLogRepository.findRecent(userId, PageRequest.of(0, HISTORY_LIMIT)).stream()
                .map(call -> {
                    boolean outgoing = call.getCaller().getId().equals(userId);
                    return new CallEntry(call.getId(),
                            outgoing ? call.getReceiver().getId() : call.getCaller().getId(),
                            outgoing,
                            call.isVideoCall(),
                            call.getAnsweredAt() != null,
                            call.getStatus() == CallStatus.DECLINED,
                            call.getDurationInSeconds(),
                            call.getTimestamp());
                })
                .toList();
    }

    private boolean involves(CallLog call, Long first, Long second) {
        Long caller = call.getCaller().getId();
        Long receiver = call.getReceiver().getId();
        return (caller.equals(first) && receiver.equals(second)) || (caller.equals(second) && receiver.equals(first));
    }
}
