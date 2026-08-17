// ============================================================
//  WebSocket File-Upload Test Server
//  Firewall test labı üçün. Faylı WebSocket (binary frame)
//  üzərindən qəbul edir və diska yazır — məhz Palo Alto-nun
//  File Blocking-in tuneldə tuta bilmədiyi ssenari.
// ============================================================

const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;
const UPLOAD_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// --- HTTP serveri: səhifə + yüklənən faylların siyahısı + download ---
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);

  // 1) Yüklənən faylların JSON siyahısı
  if (urlPath === "/files") {
    fs.readdir(UPLOAD_DIR, (err, names) => {
      if (err) { res.writeHead(500); res.end("[]"); return; }
      const list = names.map((n) => {
        const st = fs.statSync(path.join(UPLOAD_DIR, n));
        return { name: n, size: st.size, mtime: st.mtime };
      }).sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(list));
    });
    return;
  }

  // 2) Konkret faylı download et
  if (urlPath.startsWith("/download/")) {
    const raw = urlPath.replace("/download/", "");
    const safe = path.basename(raw); // path traversal-a qarşı
    const fp = path.join(UPLOAD_DIR, safe);
    fs.readFile(fp, (err, data) => {
      if (err) { res.writeHead(404); res.end("Fayl tapılmadı"); return; }
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safe}"`,
      });
      res.end(data);
    });
    return;
  }

  // 3) Statik səhifə (index.html və s.)
  let filePath = urlPath === "/" ? "/index.html" : urlPath;
  filePath = path.join(__dirname, "public", path.normalize(filePath).replace(/^(\.\.[\/\\])+/, ""));

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    const types = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
});

// --- WebSocket serveri (faylı tunel içində qəbul edir) ---
const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`[+] WS connection from ${clientIp}`);

  let currentFile = null; // { name, size, stream, received }

  ws.on("message", (data, isBinary) => {
    // İlk mesaj JSON metadata (fayl adı, ölçüsü), sonrakılar binary frame-lər
    if (!isBinary) {
      try {
        const meta = JSON.parse(data.toString());
        if (meta.type === "start") {
          const safeName = path.basename(meta.name).replace(/[^\w.\-]/g, "_");
          const dest = path.join(UPLOAD_DIR, `${Date.now()}_${safeName}`);
          currentFile = {
            name: safeName,
            size: meta.size,
            path: dest,
            stream: fs.createWriteStream(dest),
            received: 0,
          };
          console.log(`[>] Upload started: ${safeName} (${meta.size} bytes)`);
          ws.send(JSON.stringify({ type: "ready" }));
        } else if (meta.type === "end") {
          if (currentFile) {
            currentFile.stream.end();
            console.log(`[✓] Upload complete: ${currentFile.name} — ${currentFile.received} bytes saved to ${currentFile.path}`);
            ws.send(JSON.stringify({ type: "done", name: currentFile.name, bytes: currentFile.received }));
            currentFile = null;
          }
        }
      } catch (e) {
        console.error("Bad control message:", e.message);
      }
    } else {
      // Binary frame = fayl məzmununun bir hissəsi
      if (currentFile) {
        currentFile.stream.write(data);
        currentFile.received += data.length;
        // Progress bildirişi
        ws.send(JSON.stringify({
          type: "progress",
          received: currentFile.received,
          total: currentFile.size,
        }));
      }
    }
  });

  ws.on("close", () => {
    if (currentFile) currentFile.stream.end();
    console.log(`[-] WS closed from ${clientIp}`);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  WebSocket upload test server işləyir:`);
  console.log(`  → http://0.0.0.0:${PORT}\n`);
  console.log(`  Yüklənən fayllar: ${UPLOAD_DIR}\n`);
});
