package com.SwiftTalk.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.SwiftTalk.entity.ChatRoom;
import com.SwiftTalk.entity.Message;
import com.SwiftTalk.entity.User;

public interface MessageRepository extends JpaRepository<Message, Long> {

    List<Message> findByReceiver(User receiver);

    List<Message> findByChatRoom(ChatRoom chatRoom);

    @Query("SELECT m FROM Message m WHERE "
            + "(m.sender = :user1 AND m.receiver = :user2) OR "
            + "(m.sender = :user2 AND m.receiver = :user1) "
            + "ORDER BY m.timestamp ASC, m.id ASC")
    List<Message> findConversationBetweenUsers(@Param("user1") User user1, @Param("user2") User user2);

    @Query("SELECT m FROM Message m WHERE m.receiver IS NOT NULL AND (m.sender = :user OR m.receiver = :user) "
            + "ORDER BY m.timestamp DESC, m.id DESC")
    List<Message> findAllInvolving(@Param("user") User user);

    @Modifying
    @Query("UPDATE Message m SET m.isRead = true WHERE m.receiver.id = :readerId AND m.sender.id = :senderId "
            + "AND m.isRead = false")
    int markRead(@Param("readerId") Long readerId, @Param("senderId") Long senderId);
}
