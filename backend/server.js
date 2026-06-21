const WebSocket = require('ws');
const http = require('http');
const express = require('express');
const cors = require('cors');
const path = require('path');
const Y = require('yjs');
const awarenessProtocol = require('y-protocols/awareness');
const Redis = require('ioredis');
const { setupWSConnection, docs } = require('y-websocket/bin/utils');

const port = process.env.PORT || 1234;

const app = express();
app.use(cors());

// Serve the built frontend static files
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));

// Fallback: serve index.html for any non-API route (SPA support)
app.get('{*path}', (req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Set up Redis clients
const redisPub = new Redis();
const redisSub = new Redis();

redisSub.psubscribe('crdt-*');
redisSub.on('pmessage', (pattern, channel, message) => {
  const docName = channel.replace('crdt-', '');
  // If no local clients are connected to this room, ignore the update
  if (!docs.has(docName)) return;

  const doc = docs.get(docName);
  try {
    const data = JSON.parse(message);
    const update = Buffer.from(data.update, 'base64');
    
    if (data.type === 'doc') {
      Y.applyUpdate(doc, update, 'redis');
    } else if (data.type === 'awareness') {
      awarenessProtocol.applyAwarenessUpdate(doc.awareness, update, 'redis');
    }
  } catch (err) {
    console.error('Error applying redis update:', err);
  }
});

const pty = require('node-pty');

wss.on('connection', (ws, req) => {
  console.log('New connection:', req.url);

  if (req.url === '/terminal') {
    const shell = process.env.SHELL || '/bin/zsh';
    const ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-color',
      cols: 80,
      rows: 24,
      cwd: process.env.HOME || process.cwd(),
      env: process.env
    });

    ptyProcess.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    ws.on('message', (msg) => {
      const msgStr = msg.toString();
      try {
        const payload = JSON.parse(msgStr);
        if (payload.type === 'resize') {
          ptyProcess.resize(payload.cols, payload.rows);
        } else if (payload.type === 'input') {
          ptyProcess.write(payload.data);
        }
      } catch (e) {
        ptyProcess.write(msgStr);
      }
    });

    ws.on('close', () => {
      ptyProcess.kill();
    });

    return;
  }
  
  // Hand off to standard y-websocket connection handler
  setupWSConnection(ws, req);

  // Extract docName exactly how y-websocket does it internally
  const docName = req.url.slice(1).split('?')[0];
  const doc = docs.get(docName);

  // Attach Redis publish hooks only once per document
  if (doc && !doc.hasRedisHooks) {
    doc.hasRedisHooks = true;
    
    doc.on('update', (update, origin) => {
      // Don't re-publish updates that came from Redis!
      if (origin !== 'redis') {
        const message = JSON.stringify({
          type: 'doc',
          update: Buffer.from(update).toString('base64')
        });
        redisPub.publish(`crdt-${docName}`, message);
      }
    });

    doc.awareness.on('update', ({ added, updated, removed }, origin) => {
      if (origin !== 'redis') {
        const changedClients = added.concat(updated).concat(removed);
        const update = awarenessProtocol.encodeAwarenessUpdate(doc.awareness, changedClients);
        const message = JSON.stringify({
          type: 'awareness',
          update: Buffer.from(update).toString('base64')
        });
        redisPub.publish(`crdt-${docName}`, message);
      }
    });
  }
});

server.listen(port, () => {
  console.log(`✅ Server running at http://localhost:${port}`);
  console.log(`   Serving frontend from: ${frontendDist}`);
});
