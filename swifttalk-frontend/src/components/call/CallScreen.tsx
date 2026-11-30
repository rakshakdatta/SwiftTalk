'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from 'lucide-react';
import UserAvatar from '@/components/shared/UserAvatar';
import { formatDuration } from '@/lib/format';
import type { useWebRTC } from '@/hooks/useWebRTC';
import type { User } from '@/types/chat';

function Stream({ stream, muted, className }: { stream: MediaStream; muted?: boolean; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch(() => {});
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

function RoundButton({ label, onClick, tone = 'plain', children }: { label: string; onClick: () => void; tone?: 'plain' | 'active' | 'red' | 'green'; children: ReactNode }) {
  const tones = {
    plain: 'bg-white/15 text-white hover:bg-white/25',
    active: 'bg-white text-night',
    red: 'bg-[#ea0038] text-white hover:bg-[#c8002f]',
    green: 'bg-[#25d366] text-white hover:bg-[#1da955]',
  };
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`grid size-14 place-items-center rounded-full backdrop-blur transition-colors sm:size-16 ${tones[tone]}`}>
      {children}
    </button>
  );
}

export default function CallScreen({ rtc, peer }: { rtc: ReturnType<typeof useWebRTC>; peer: User | undefined }) {
  const { call, localStream, remoteStream, muted, cameraOff, seconds } = rtc;
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const checkVideo = useCallback(() => {
    setHasRemoteVideo(!!remoteStream?.getVideoTracks().some((track) => !track.muted));
  }, [remoteStream]);

  useEffect(() => {
    checkVideo();
    const tracks = remoteStream?.getVideoTracks() ?? [];
    tracks.forEach((track) => track.addEventListener('unmute', checkVideo));
    return () => tracks.forEach((track) => track.removeEventListener('unmute', checkVideo));
  }, [remoteStream, checkVideo]);

  if (!call) return null;

  const name = peer?.username ?? 'SwiftTalk user';
  const live = call.phase === 'connected' || call.phase === 'reconnecting';
  const showRemoteVideo = call.video && live && hasRemoteVideo;
  const hasCamera = !!localStream?.getVideoTracks().length;
  const status =
    call.phase === 'incoming'
      ? `Incoming ${call.video ? 'video' : 'voice'} call`
      : call.phase === 'connected'
        ? formatDuration(seconds)
        : call.phase === 'reconnecting'
          ? 'Reconnecting…'
          : call.note;

  return (
    <div role="dialog" aria-label={`Call with ${name}`} className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#37306e,#0b0c14_70%)] text-white">
      {remoteStream && (
        <Stream stream={remoteStream} className={showRemoteVideo ? 'absolute inset-0 size-full object-contain bg-black' : 'absolute size-px opacity-0'} />
      )}

      <div className={`relative z-10 flex flex-col items-center px-6 pt-[max(3rem,env(safe-area-inset-top))] text-center ${showRemoteVideo ? 'bg-gradient-to-b from-black/80 to-transparent pb-10 !pt-5 [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]' : ''}`}>
        <h2 className="max-w-full truncate text-2xl font-semibold">{name}</h2>
        <p className="mt-1 text-sm text-white/75" aria-live="polite">{status}</p>
      </div>

      <div className="grid min-h-0 flex-1 place-items-center">
        {!showRemoteVideo && (
          <div className="relative">
            {call.phase !== 'connected' && call.phase !== 'ended' && <span className="absolute inset-0 animate-ping rounded-full bg-white/10" />}
            <div className="relative rounded-full ring-8 ring-white/5">
              <UserAvatar user={peer} size={150} />
            </div>
          </div>
        )}
      </div>

      {call.video && localStream && hasCamera && !cameraOff && (
        <Stream
          stream={localStream}
          muted
          className="absolute bottom-32 right-4 z-10 h-44 w-28 -scale-x-100 rounded-2xl border border-white/20 bg-black object-cover shadow-2xl sm:bottom-32 sm:h-40 sm:w-56"
        />
      )}

      <div className="relative z-20 flex items-center justify-center gap-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:gap-6">
        {call.phase === 'incoming' ? (
          <div className="flex w-full max-w-xs justify-between">
            <div className="flex flex-col items-center gap-2">
              <RoundButton label="Decline" tone="red" onClick={rtc.rejectCall}>
                <PhoneOff size={26} />
              </RoundButton>
              <span className="text-xs text-white/70">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <RoundButton label="Accept" tone="green" onClick={() => void rtc.acceptCall()}>
                {call.video ? <Video size={26} /> : <Phone size={26} />}
              </RoundButton>
              <span className="text-xs text-white/70">Accept</span>
            </div>
          </div>
        ) : call.phase !== 'ended' ? (
          <>
            {call.video && hasCamera && (
              <>
                <RoundButton label={cameraOff ? 'Turn camera on' : 'Turn camera off'} tone={cameraOff ? 'active' : 'plain'} onClick={rtc.toggleCamera}>
                  {cameraOff ? <VideoOff size={24} /> : <Video size={24} />}
                </RoundButton>
                <RoundButton label="Switch camera" onClick={() => void rtc.switchCamera().catch(() => {})}>
                  <SwitchCamera size={24} />
                </RoundButton>
              </>
            )}
            <RoundButton label={muted ? 'Unmute' : 'Mute'} tone={muted ? 'active' : 'plain'} onClick={rtc.toggleMute}>
              {muted ? <MicOff size={24} /> : <Mic size={24} />}
            </RoundButton>
            <RoundButton label="End call" tone="red" onClick={rtc.hangUp}>
              <PhoneOff size={26} />
            </RoundButton>
          </>
        ) : (
          <div className="h-16" />
        )}
      </div>
    </div>
  );
}
