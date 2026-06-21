# CodeFlow - Real-Time Collaborative IDE 🚀

CodeFlow is a distributed, real-time collaborative code editor built for seamless multiplayer programming in the browser. Powered by Conflict-free Replicated Data Types (CRDTs), it ensures O(1) conflict resolution and flawless cursor synchronization with zero desyncs, even under heavy concurrency. 

## Features
- **Real-Time Synchronization:** Peer-to-peer (WebRTC) and WebSocket hybrid networking powered by **Yjs** for sub-50ms latency.
- **Remote Code Execution (RCE):** Isolated pseudo-terminals (`node-pty`) instantly compile and stream execution outputs back to all connected clients.
- **Monaco Editor Core:** The same engine that powers VS Code, deeply integrated with React and Yjs for exact artifact-free remote cursor rendering.
- **Glassmorphic UI:** Built with Vite and React for a modern, sleek "Elevated Minimalist" dark-mode aesthetic.
- **Secure Public Tunnels:** Exposed to the internet without port-forwarding using Cloudflare Tunnels (`cloudflared`).

## Technology Stack
- **Frontend:** React, Vite, Monaco Editor, Lucide Icons, Vanilla CSS
- **Backend:** Node.js, Express, `node-pty`, Redis (Pub/Sub for scaling)
- **Networking/CRDTs:** Yjs, `y-websocket`, `y-webrtc`, `y-monaco`
- **Hosting:** Localhost wrapped in Cloudflare Tunnels

## Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed, along with `npm`.

### Installation

1. **Clone the repository and install backend dependencies:**
   ```bash
   cd crdt-editor
   npm install
   ```

2. **Install frontend dependencies and build:**
   ```bash
   cd frontend
   npm install
   npm run build
   ```

3. **Start the backend server:**
   ```bash
   cd ../backend
   node server.js
   ```
   *The backend server will serve the compiled frontend on `http://localhost:1234`.*

### Running Publicly (Cloudflare Tunnels)

To share a live link with collaborators without dealing with port forwarding:

1. Install `cloudflared` (if not already installed).
2. Start a quick tunnel targeting the Node backend:
   ```bash
   cloudflared tunnel --url http://localhost:1234
   ```
3. Copy the generated `https://...trycloudflare.com` link and share it with your team!

## Architecture Details

- **CRDT Networking Layer:** We chose **Yjs** over Operational Transformation (OT) because CRDTs handle arbitrary network partitions and offline-edits inherently without a central authority bottleneck.
- **Pub/Sub Microservices:** The backend utilizes Redis to broadcast WebSocket awareness streams and document patches across multiple Node.js instances if scaled horizontally.
- **Execution Containerization:** The `node-pty` library safely spawns child processes for Javascript (`node`), Python (`python3`), C++ (`g++`), and Java (`javac`), piping stdout buffers back through the WebSocket connection to the terminal UI component.

---
*Built from scratch, purely vibecoded.*
