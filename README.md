# SwiftTalk

SwiftTalk is a full-stack messaging app with live chat, file sharing, and browser voice and video calls. It combines a Next.js interface with a Java 21 Spring Boot backend, MySQL for persistent data, and Redis for temporary attachments.

## Features

| Feature | What it does |
| --- | --- |
| Accounts and profiles | Sign up and start chatting right away, edit your name, about text and photo, and change your password. |
| Live messaging | Messages arrive without refreshing, with unread counts, sent and read ticks, typing indicator and online status. |
| Attachments | Share photos, videos, audio and documents up to 25 MB, including a photo taken with your phone camera. |
| Voice and video calls | Ring, accept or decline, mute, turn the camera off and switch cameras. Busy, missed and offline calls are reported. |
| Call history | See incoming, outgoing and missed calls with their duration, and call back in one tap. |
| Chat tools | Filter unread or online people, search messages in a chat, browse shared files, and clear a chat. |
| Responsive layout | A dark layout with a side rail on laptops and bottom tabs on phones. |

## Screenshots

### Messaging and shared files

![Chat with a photo and a PDF, next to the contact panel with shared media](docs/chat-attachments.png)

### Video calling

![Video call with the other person full screen and a small self view](docs/video-call.png)

### On a phone

| Chats | Conversation | Video call | Call history |
| --- | --- | --- | --- |
| ![Phone chat list](docs/mobile-chats.png) | ![Phone conversation](docs/mobile-chat.png) | ![Phone video call](docs/mobile-call.png) | ![Phone call history](docs/mobile-calls.png) |

### Signup

![SwiftTalk signup screen](docs/signup.png)

The screenshots use test accounts and an illustrated camera feed.

## Architecture

```mermaid
flowchart LR
    Browser["Next.js / React browser client"] <-->|REST| API["Spring Boot"]
    Browser <-->|STOMP over WebSocket for chat| API
    Browser <-->|WebSocket for call signaling| API
    Browser <-->|WebRTC audio and video| Peer["Other browser"]
    API --> DB["MySQL: accounts, messages, call history"]
    API --> Cache["Redis: temporary attachments"]
```

Both WebSocket connections require the login token, and the server takes the sender from that token. Audio and video flow between the two browsers; the server only passes the messages that set up the call.

## Run locally on Windows

You need JDK 21, Node.js 22, MySQL, and Redis for attachments. The Maven wrapper downloads Maven when needed.

1. Create the database and a dedicated MySQL user. Replace the sample password and enter the same value when the backend prompts for it.

   ```sql
   CREATE DATABASE swift_db CHARACTER SET utf8mb4;
   CREATE USER 'swifttalk'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_YOUR_LOCAL_PASSWORD';
   GRANT ALL PRIVILEGES ON swift_db.* TO 'swifttalk'@'127.0.0.1';
   ```

2. Start Redis. With Docker Desktop:

   ```powershell
   docker run -d --name swifttalk-redis -p 127.0.0.1:6379:6379 redis:7
   ```

   Later, use `docker start swifttalk-redis`.

3. Start the backend from the repository root. The default MySQL address is `127.0.0.1:3306`. Use `DB_URL` and `DB_USER` if your connection differs.

   ```powershell
   Set-Location .\SwiftTalk_Backend
   $env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
   $env:DB_PASSWORD = Read-Host 'SwiftTalk MySQL password'
   $env:JWT_SECRET = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()))
   .\mvnw.cmd '-Dspring-boot.run.profiles=local' spring-boot:run
   ```

   The `local` profile accepts connections from this computer only.

4. Start the frontend in another terminal from the repository root.

   ```powershell
   Set-Location .\swifttalk-frontend
   npm.cmd ci
   npm.cmd exec -- next dev --port 3002 --hostname 127.0.0.1
   ```

5. Open [localhost:3002](http://localhost:3002). Create two accounts in a regular and a private window, then chat, share a file and start a call.

## Use it from a phone on the same Wi-Fi

Do this only on a network you trust. Replace `LAPTOP_IP` with the computer's Wi-Fi address.

1. Start the backend without the `local` profile and allow the phone's address.

   ```powershell
   $env:ALLOWED_ORIGINS = 'http://localhost:3002,http://LAPTOP_IP:3002'
   .\mvnw.cmd spring-boot:run
   ```

2. Start the frontend with `npm.cmd run dev`, which listens on the network.

3. Allow ports 3002 and 8080 through Windows Firewall for private networks.

4. Open `http://LAPTOP_IP:3002` on the phone.

Browsers block the camera and microphone on plain HTTP, so calls from a phone need extra setup. For testing in Chrome on Android, add the address under `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, then turn the setting off afterwards.

## Verification and limits

Two headless Chrome sessions with synthetic camera and microphone input were used against MySQL and Redis. The checks covered login, live messages, read ticks, photo and document sharing, message search, video calls, missed and declined calls, call history, and the phone layout.

Limits:

- Calls use a public STUN server and no TURN server, so calls between different networks may fail.
- Signup does not verify email or phone, and there is no password reset.
- Attachments expire, and anyone with an attachment's link can download it.
- Signed-in users can see other users' email addresses.
- Traffic is plain HTTP and WebSocket. A public deployment needs HTTPS and tighter access controls.
- Chats are one to one. There are no group chats.
