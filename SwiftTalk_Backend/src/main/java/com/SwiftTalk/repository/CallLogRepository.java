package com.SwiftTalk.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.SwiftTalk.entity.CallLog;

public interface CallLogRepository extends JpaRepository<CallLog, Long> {

    Optional<CallLog> findFirstByCallId(String callId);

    @Query("SELECT c FROM CallLog c WHERE c.callId IS NOT NULL AND (c.caller.id = :userId OR c.receiver.id = :userId) "
            + "ORDER BY c.timestamp DESC, c.id DESC")
    List<CallLog> findRecent(@Param("userId") Long userId, Pageable page);
}
