const WebSocket = require("ws");
const ws = new WebSocket("ws://localhost:8080");
const payload = Buffer.from("BU TEST FAYLIDIR - firewall websocket upload yoxlamasi. ".repeat(50));
ws.on("open", () => {
  ws.send(JSON.stringify({ type: "start", name: "test-secret.txt", size: payload.length }));
});
ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.type === "ready") {
    ws.send(payload);                       // faylı binary frame kimi göndər
    ws.send(JSON.stringify({ type: "end" }));
  } else if (msg.type === "done") {
    console.log(`CLIENT: server confirmed -> ${msg.name}, ${msg.bytes} bytes`);
    ws.close();
  }
});
ws.on("close", () => process.exit(0));
