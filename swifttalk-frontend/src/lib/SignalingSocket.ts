import { BACKEND_URL } from './backend';

export type SignalMessage = {
  type: 'offer' | 'ringing' | 'answer' | 'candidate' | 'end' | 'missed' | 'rejected' | 'busy' | 'unavailable' | 'handled';
  callId: string;
  from?: string;
  to?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  isVideoCall?: boolean;
};

export class SignalingSocket {
  private socket: WebSocket | null = null;
  private queue: string[] = [];
  private retryTimer = 0;
  private pingTimer = 0;
  private attempts = 0;
  private closed = false;

  constructor(private token: string, private onMessage: (message: SignalMessage) => void) {
    this.connect();
  }

  get ready() {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  send(message: SignalMessage) {
    const payload = JSON.stringify(message);
    if (this.ready) this.socket?.send(payload);
    else this.queue.push(payload);
  }

  close() {
    this.closed = true;
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.pingTimer);
    this.socket?.close();
  }

  private connect() {
    const url = `${BACKEND_URL.replace(/^http/, 'ws')}/signaling?token=${encodeURIComponent(this.token)}`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.onopen = () => {
      this.attempts = 0;
      for (const payload of this.queue.splice(0)) socket.send(payload);
      this.pingTimer = window.setInterval(() => socket.send('{"type":"ping"}'), 25000);
    };
    socket.onmessage = (event) => this.onMessage(JSON.parse(event.data) as SignalMessage);
    socket.onclose = (event) => {
      window.clearInterval(this.pingTimer);
      if (this.closed || event.code === 1008) return;
      this.attempts += 1;
      this.retryTimer = window.setTimeout(() => this.connect(), Math.min(this.attempts * 1000, 5000));
    };
  }
}
