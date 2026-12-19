const WebSocket = require("ws");
let wss;

function attachWebSocket(server) {
  wss = new WebSocket.Server({ server, path: "/ws" });
  wss.on("connection", (socket) => {
    socket.send(JSON.stringify({ type: "CONNECTION_ESTABLISHED", message: "WTF LIVEPULSE connected", at: new Date().toISOString() }));
    socket.on("error", (err) => console.error("WebSocket client error:", err.message));
  });
  return wss;
}

function broadcast(type, payload = {}) {
  if (!wss) return;
  const message = JSON.stringify({ type, ...payload, at: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
}
module.exports = { attachWebSocket, broadcast };
