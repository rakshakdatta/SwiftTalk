import { useCallback, useEffect, useRef, useState } from 'react';
import { SignalingSocket, type SignalMessage } from '@/lib/SignalingSocket';
import { startRingtone } from '@/lib/ringtone';

export type CallPhase = 'outgoing' | 'incoming' | 'connecting' | 'connected' | 'reconnecting' | 'ended';

export interface CallState {
  phase: CallPhase;
  peerId: number;
  video: boolean;
  note: string;
}

interface Session {
  callId: string;
  peerId: number;
  video: boolean;
  caller: boolean;
  offer?: RTCSessionDescriptionInit;
  connection?: RTCPeerConnection;
  stream?: MediaStream;
  candidates: RTCIceCandidateInit[];
}

const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

function mediaError(error: unknown) {
  if (!navigator.mediaDevices) return 'This browser blocks the microphone on this address.';
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError') return 'Allow microphone and camera access, then try again.';
  if (name === 'NotFoundError') return 'No microphone was found.';
  return 'The microphone or camera is not available.';
}

async function openMedia(video: boolean) {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (video) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: 'user' } });
    } catch (error) {
      if ((error as { name?: string }).name === 'NotAllowedError') throw error;
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio });
}

export function useWebRTC(myId: number) {
  const [call, setCall] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');

  const socket = useRef<SignalingSocket | null>(null);
  const session = useRef<Session | null>(null);
  const timeout = useRef(0);
  const endedTimer = useRef(0);
  const stopRing = useRef<() => void>(() => {});
  const facing = useRef<'user' | 'environment'>('user');

  const signal = useCallback((type: SignalMessage['type'], target: Session, extra: Partial<SignalMessage> = {}) => {
    socket.current?.send({ type, callId: target.callId, to: String(target.peerId), ...extra });
  }, []);

  const silence = useCallback(() => {
    stopRing.current();
    stopRing.current = () => {};
  }, []);

  const finish = useCallback((note: string) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    silence();
    window.clearTimeout(timeout.current);
    current.connection?.close();
    current.stream?.getTracks().forEach((track) => track.stop());
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setCall({ phase: 'ended', peerId: current.peerId, video: current.video, note });
    window.clearTimeout(endedTimer.current);
    endedTimer.current = window.setTimeout(() => setCall(null), 2200);
  }, [silence]);

  const hangUp = useCallback((note = 'Call ended') => {
    if (session.current) signal('end', session.current);
    finish(note);
  }, [finish, signal]);

  const expire = useCallback((delay: number, run: () => void) => {
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(run, delay);
  }, []);

  const createConnection = useCallback((current: Session, stream: MediaStream) => {
    const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    current.connection = connection;
    current.stream = stream;
    stream.getTracks().forEach((track) => connection.addTrack(track, stream));
    if (current.caller && current.video && stream.getVideoTracks().length === 0) {
      connection.addTransceiver('video', { direction: 'recvonly' });
    }
    setLocalStream(stream);

    const remote = new MediaStream();
    connection.ontrack = (event) => {
      remote.addTrack(event.track);
      setRemoteStream(new MediaStream(remote.getTracks()));
    };

    connection.onconnectionstatechange = () => {
      if (session.current !== current) return;
      if (connection.connectionState === 'connected') {
        window.clearTimeout(timeout.current);
        silence();
        setCall((state) => state && { ...state, phase: 'connected', note: '' });
      } else if (connection.connectionState === 'disconnected' || connection.connectionState === 'failed') {
        setCall((state) => state && { ...state, phase: 'reconnecting' });
        expire(20000, () => hangUp('Connection lost'));
        if (current.caller && connection.connectionState === 'failed') {
          void (async () => {
            const offer = await connection.createOffer({ iceRestart: true });
            await connection.setLocalDescription(offer);
            signal('offer', current, { sdp: offer, isVideoCall: current.video });
          })().catch(() => {});
        }
      }
    };
    return connection;
  }, [expire, hangUp, signal, silence]);

  const sendDescription = useCallback(
    async (current: Session, connection: RTCPeerConnection, type: 'offer' | 'answer') => {
      const queued: RTCIceCandidateInit[] = [];
      let sent = false;
      connection.onicecandidate = ({ candidate }) => {
        if (!candidate || session.current !== current) return;
        if (sent) signal('candidate', current, { candidate: candidate.toJSON() });
        else queued.push(candidate.toJSON());
      };
      const description = type === 'offer' ? await connection.createOffer() : await connection.createAnswer();
      await connection.setLocalDescription(description);
      if (session.current !== current) return;
      signal(type, current, { sdp: description, isVideoCall: current.video });
      sent = true;
      for (const candidate of queued) signal('candidate', current, { candidate });
    },
    [signal]
  );

  const applyRemote = async (current: Session, description: RTCSessionDescriptionInit) => {
    await current.connection?.setRemoteDescription(description);
    for (const candidate of current.candidates.splice(0)) {
      await current.connection?.addIceCandidate(candidate);
    }
  };

  const callUser = useCallback(async (peerId: number, video: boolean) => {
    if (session.current) return;
    setError('');
    if (!socket.current?.ready) {
      setError('Calling is reconnecting. Try again in a moment.');
      return;
    }
    const current: Session = {
      callId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      peerId,
      video,
      caller: true,
      candidates: [],
    };
    session.current = current;
    window.clearTimeout(endedTimer.current);
    setSeconds(0);
    setCall({ phase: 'outgoing', peerId, video, note: 'Calling…' });

    let stream: MediaStream;
    try {
      stream = await openMedia(video);
    } catch (failure) {
      if (session.current === current) {
        session.current = null;
        setCall(null);
        setError(mediaError(failure));
      }
      return;
    }
    if (session.current !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    try {
      const connection = createConnection(current, stream);
      stopRing.current = startRingtone(false);
      await sendDescription(current, connection, 'offer');
      expire(45000, () => {
        signal('missed', current);
        finish('No answer');
      });
    } catch {
      hangUp('Could not start the call');
    }
  }, [createConnection, expire, finish, hangUp, sendDescription, signal]);

  const acceptCall = useCallback(async () => {
    const current = session.current;
    if (!current?.offer || current.connection) return;
    silence();
    setCall((state) => state && { ...state, phase: 'connecting', note: 'Connecting…' });
    expire(30000, () => hangUp('Could not connect'));

    let stream: MediaStream;
    try {
      stream = await openMedia(current.video);
    } catch (failure) {
      if (session.current === current) {
        signal('rejected', current);
        finish(mediaError(failure));
      }
      return;
    }
    if (session.current !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    try {
      const connection = createConnection(current, stream);
      await applyRemote(current, current.offer);
      await sendDescription(current, connection, 'answer');
    } catch {
      hangUp('Could not connect');
    }
  }, [createConnection, expire, finish, hangUp, sendDescription, signal, silence]);

  const rejectCall = useCallback(() => {
    if (session.current) signal('rejected', session.current);
    finish('Call declined');
  }, [finish, signal]);

  const handleSignal = useCallback(async (message: SignalMessage) => {
    const from = Number(message.from);
    const current = session.current;

    if (message.type === 'offer' && message.sdp) {
      if (current?.callId === message.callId) {
        if (current.connection) {
          await applyRemote(current, message.sdp);
          await sendDescription(current, current.connection, 'answer');
        }
        return;
      }
      const incoming: Session = {
        callId: message.callId,
        peerId: from,
        video: message.isVideoCall === true,
        caller: false,
        offer: message.sdp,
        candidates: [],
      };
      if (current) {
        signal('busy', incoming);
        return;
      }
      session.current = incoming;
      window.clearTimeout(endedTimer.current);
      setError('');
      setSeconds(0);
      setCall({ phase: 'incoming', peerId: from, video: incoming.video, note: '' });
      stopRing.current = startRingtone(true);
      signal('ringing', incoming);
      expire(50000, () => finish('Missed call'));
      return;
    }

    if (!current || message.callId !== current.callId || from !== current.peerId) return;

    switch (message.type) {
      case 'ringing':
        setCall((state) => (state?.phase === 'outgoing' ? { ...state, note: 'Ringing…' } : state));
        break;
      case 'answer':
        if (message.sdp && current.caller && current.connection?.signalingState === 'have-local-offer') {
          silence();
          setCall((state) => (state?.phase === 'outgoing' ? { ...state, phase: 'connecting', note: 'Connecting…' } : state));
          if (current.connection.connectionState !== 'connected') expire(30000, () => hangUp('Could not connect'));
          await applyRemote(current, message.sdp);
        }
        break;
      case 'candidate':
        if (!message.candidate) break;
        if (current.connection?.remoteDescription) await current.connection.addIceCandidate(message.candidate);
        else current.candidates.push(message.candidate);
        break;
      case 'end':
        finish(current.connection || current.caller ? 'Call ended' : 'Missed call');
        break;
      case 'missed':
        finish('Missed call');
        break;
      case 'rejected':
        finish('Call declined');
        break;
      case 'busy':
        finish('On another call');
        break;
      case 'unavailable':
        finish('User is offline');
        break;
      case 'handled':
        if (!current.connection) {
          silence();
          window.clearTimeout(timeout.current);
          session.current = null;
          setCall(null);
        }
        break;
    }
  }, [expire, finish, hangUp, sendDescription, signal, silence]);

  const handler = useRef(handleSignal);
  handler.current = handleSignal;

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!myId || !token) return;
    const signaling = new SignalingSocket(token, (message) => {
      void handler.current(message).catch(() => hangUp('The call could not connect'));
    });
    socket.current = signaling;

    const leave = () => {
      if (session.current) signal('end', session.current);
    };
    window.addEventListener('pagehide', leave);

    return () => {
      window.removeEventListener('pagehide', leave);
      if (session.current) hangUp();
      signaling.close();
      socket.current = null;
    };
  }, [myId, hangUp, signal]);

  useEffect(() => {
    if (call?.phase !== 'connected' && call?.phase !== 'reconnecting') return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [call?.phase]);

  const toggleMute = useCallback(() => {
    const tracks = session.current?.stream?.getAudioTracks() ?? [];
    setMuted((value) => {
      tracks.forEach((track) => (track.enabled = value));
      return !value;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    const tracks = session.current?.stream?.getVideoTracks() ?? [];
    setCameraOff((value) => {
      tracks.forEach((track) => (track.enabled = value));
      return !value;
    });
  }, []);

  const switchCamera = useCallback(async () => {
    const current = session.current;
    const old = current?.stream?.getVideoTracks()[0];
    if (!current?.stream || !current.connection || !old) return;
    const next = facing.current === 'user' ? 'environment' : 'user';
    old.stop();
    let track: MediaStreamTrack;
    try {
      track = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: next } } })).getVideoTracks()[0];
      facing.current = next;
    } catch {
      track = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.current } })).getVideoTracks()[0];
    }
    if (session.current !== current) {
      track.stop();
      return;
    }
    await current.connection.getSenders().find((sender) => sender.track === old)?.replaceTrack(track);
    current.stream.removeTrack(old);
    current.stream.addTrack(track);
    setLocalStream(new MediaStream(current.stream.getTracks()));
  }, []);

  return {
    call,
    localStream,
    remoteStream,
    muted,
    cameraOff,
    seconds,
    error,
    clearError: useCallback(() => setError(''), []),
    callUser,
    acceptCall,
    rejectCall,
    hangUp: useCallback(() => hangUp(), [hangUp]),
    toggleMute,
    toggleCamera,
    switchCamera,
  };
}
