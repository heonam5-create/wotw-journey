// 온라인 협동 — PeerJS(WebRTC) P2P. 방장이 게임을 진행(권한)하고 참가자는 행동만 보냅니다.
const PREFIX = 'wotw-kr-journey-';
export const makeCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export class Host {
  constructor(code, handlers) {
    this.code = code; this.h = handlers; this.conns = new Map(); // peerId -> conn
    this.peer = new window.Peer(PREFIX + code, { debug: 1 });
    this.peer.on('open', () => handlers.onOpen && handlers.onOpen(code));
    this.peer.on('error', e => {
      if (e.type === 'unavailable-id') handlers.onError && handlers.onError('방 코드가 이미 사용 중입니다. 다시 시도하세요.', true);
      else handlers.onError && handlers.onError('연결 오류: ' + e.type);
    });
    this.peer.on('connection', conn => {
      conn.on('open', () => { this.conns.set(conn.peer, conn); });
      conn.on('data', msg => handlers.onMessage && handlers.onMessage(conn.peer, msg));
      conn.on('close', () => { this.conns.delete(conn.peer); handlers.onLeave && handlers.onLeave(conn.peer); });
      conn.on('error', () => {});
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  }
  send(peerId, msg) { const c = this.conns.get(peerId); if (c && c.open) c.send(msg); }
  broadcast(fn) { for (const [id, c] of this.conns) if (c.open) c.send(fn(id)); }
  close() { try { this.peer.destroy(); } catch (e) {} }
}

export class Client {
  constructor(code, name, handlers) {
    this.h = handlers;
    this.peer = new window.Peer({ debug: 1 });
    this.peer.on('open', () => {
      this.conn = this.peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
      this.conn.on('open', () => { this.conn.send({ t: 'hello', name }); handlers.onOpen && handlers.onOpen(); });
      this.conn.on('data', msg => handlers.onMessage && handlers.onMessage(msg));
      this.conn.on('close', () => handlers.onClose && handlers.onClose());
      this.conn.on('error', () => handlers.onError && handlers.onError('방에 연결할 수 없습니다.'));
    });
    this.peer.on('error', e => handlers.onError && handlers.onError(e.type === 'peer-unavailable' ? '방을 찾을 수 없습니다. 코드를 확인하세요.' : '연결 오류: ' + e.type));
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() { try { this.peer.destroy(); } catch (e) {} }
}
