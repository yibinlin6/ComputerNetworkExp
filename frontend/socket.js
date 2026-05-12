/**
 * socket.js - WebSocket 通信模块
 * 管理与后端的 WebSocket 长连接，负责数据接收与指令发送。
 */

const Socket = (() => {
  const WS_URL = 'ws://localhost:8000/ws';
  let ws = null;
  let onMessage = null;

  function connect() {
    if (ws && ws.readyState === WebSocket.OPEN) return;
    ws = new WebSocket(WS_URL);
    ws.onopen = () => console.log('[WS] 连接已建立');
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (onMessage) onMessage(m); };
    ws.onclose = () => console.log('[WS] 连接已关闭');
    ws.onerror = (e) => console.error('[WS] 连接错误', e);
  }

  function setOnMessage(cb) { onMessage = cb; }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    } else {
      console.warn('[WS] 未连接，无法发送消息');
    }
  }

  function start(algorithm, data, speed, extra) {
    send({ action: 'start', algorithm, data, speed, ...extra });
  }

  function stepOnce() {
    send({ action: 'step_once' });
  }

  function prev() {
    send({ action: 'prev' });
  }

  function setSpeed(speed) {
    send({ action: 'set_speed', speed });
  }

  function pause() { send({ action: 'pause' }); }
  function resume() { send({ action: 'resume' }); }
  function reset() { send({ action: 'reset' }); }

  return { connect, setOnMessage, start, stepOnce, prev, setSpeed, pause, resume, reset };
})();
