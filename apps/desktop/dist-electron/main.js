"use strict";
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
const electron = require("electron");
const path = require("node:path");
const net = require("node:net");
const os = require("node:os");
const crypto = require("node:crypto");
const node_events = require("node:events");
const PROTOCOL_VERSION = 1;
const DEFAULT_CONTROL_PORT = 47800;
const PAIRING_TOKEN_TTL_MS = 12e4;
const FRAME_HEADER_BYTES = 13;
const FRAME_FLAG_KEYFRAME = 1;
const MAX_FRAME_BYTES = 8 * 1024 * 1024;
const HANDSHAKE_TIMEOUT_MS = 1e4;
const KEEPALIVE_DELAY_MS = 5e3;
const LIVE_STATUSES = ["waiting", "connected", "streaming"];
class StreamServer extends node_events.EventEmitter {
  constructor() {
    super(...arguments);
    __publicField(this, "server", null);
    __publicField(this, "sockets", /* @__PURE__ */ new Set());
    __publicField(this, "payload", null);
    __publicField(this, "token", "");
    __publicField(this, "paired", null);
    __publicField(this, "deviceName");
    __publicField(this, "streamInfo");
    __publicField(this, "expiryTimer", null);
    __publicField(this, "state", { status: "idle" });
  }
  getState() {
    return this.state;
  }
  async start() {
    await this.stop();
    const host = pickLanAddress();
    if (!host) {
      throw new Error("No LAN IPv4 address found. Connect to Wi-Fi or turn on the Windows Wi-Fi Hotspot first.");
    }
    this.token = crypto.randomBytes(16).toString("hex");
    const expiresAt = Date.now() + PAIRING_TOKEN_TTL_MS;
    this.payload = { v: PROTOCOL_VERSION, host, port: DEFAULT_CONTROL_PORT, token: this.token, expiresAt };
    const server2 = net.createServer((socket) => this.onConnection(socket, expiresAt));
    await new Promise((resolve, reject) => {
      const onError = (err) => reject(err);
      server2.once("error", onError);
      server2.listen(DEFAULT_CONTROL_PORT, "0.0.0.0", () => {
        server2.off("error", onError);
        resolve();
      });
    });
    this.server = server2;
    this.expiryTimer = setTimeout(() => this.onPairingExpired(), PAIRING_TOKEN_TTL_MS);
    this.publish("waiting");
    return this.state;
  }
  async stop() {
    const server2 = this.server;
    this.server = null;
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
    const paired = this.paired;
    this.paired = null;
    for (const socket of this.sockets) {
      if (socket === paired) {
        socket.end(JSON.stringify({ type: "stream_stop" }) + "\n");
      } else {
        socket.destroy();
      }
    }
    this.sockets.clear();
    this.payload = null;
    this.token = "";
    this.deviceName = void 0;
    this.streamInfo = void 0;
    if (server2) {
      await new Promise((resolve) => server2.close(() => resolve()));
    }
    if (this.state.status !== "idle") this.publish("idle");
  }
  publish(status) {
    this.state = {
      status,
      payload: LIVE_STATUSES.includes(status) && this.payload ? this.payload : void 0,
      deviceName: this.deviceName,
      streamInfo: this.streamInfo
    };
    this.emit("state", this.state);
  }
  onPairingExpired() {
    this.expiryTimer = null;
    if (this.paired) return;
    void this.stop().then(() => this.publish("expired"));
  }
  onConnection(socket, expiresAt) {
    if (this.paired) {
      socket.end(JSON.stringify({ type: "pair_rejected", reason: "busy" }) + "\n");
      return;
    }
    this.sockets.add(socket);
    socket.setNoDelay(true);
    socket.setKeepAlive(true, KEEPALIVE_DELAY_MS);
    let phase = "control";
    let helloOk = false;
    let helloName = "Android device";
    let buf = Buffer.alloc(0);
    const handshakeTimer = setTimeout(() => socket.destroy(), HANDSHAKE_TIMEOUT_MS);
    const send2 = (msg) => {
      socket.write(JSON.stringify(msg) + "\n");
    };
    const reject = (reason) => {
      send2({ type: "pair_rejected", reason });
      socket.destroy();
    };
    const handleControl = (line) => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        reject("bad_token");
        return;
      }
      switch (msg.type) {
        case "hello":
          if (msg.protocolVersion !== PROTOCOL_VERSION) {
            reject("version_mismatch");
            return;
          }
          helloOk = true;
          helloName = msg.deviceName;
          return;
        case "pair": {
          if (!helloOk) return reject("version_mismatch");
          if (!this.payload || Date.now() >= expiresAt) return reject("expired");
          if (this.paired) return reject("busy");
          if (!tokensMatch(msg.token, this.token)) return reject("bad_token");
          clearTimeout(handshakeTimer);
          this.paired = socket;
          this.deviceName = helloName;
          if (this.expiryTimer) {
            clearTimeout(this.expiryTimer);
            this.expiryTimer = null;
          }
          send2({ type: "pair_ok", sessionId: crypto.randomUUID() });
          this.publish("connected");
          return;
        }
        case "stream_start":
          if (this.paired !== socket) return reject("bad_token");
          this.streamInfo = { codec: msg.codec, width: msg.width, height: msg.height, fps: msg.fps };
          phase = "frames";
          this.publish("streaming");
          return;
        default:
          return;
      }
    };
    const drain = () => {
      if (phase === "control") {
        let idx = buf.indexOf(10);
        while (phase === "control" && idx !== -1) {
          const line = buf.subarray(0, idx).toString("utf8");
          buf = buf.subarray(idx + 1);
          handleControl(line);
          if (socket.destroyed) return;
          idx = buf.indexOf(10);
        }
      }
      if (phase === "frames" && this.paired === socket) {
        while (buf.length >= FRAME_HEADER_BYTES) {
          const len = buf.readUInt32BE(0);
          if (len > MAX_FRAME_BYTES) {
            socket.destroy();
            return;
          }
          if (buf.length < FRAME_HEADER_BYTES + len) break;
          const keyframe = (buf[4] & FRAME_FLAG_KEYFRAME) !== 0;
          const timestamp = Number(buf.readBigUInt64BE(5));
          const data = new Uint8Array(buf.subarray(FRAME_HEADER_BYTES, FRAME_HEADER_BYTES + len));
          buf = buf.subarray(FRAME_HEADER_BYTES + len);
          const packet = { keyframe, timestamp, data };
          this.emit("frame", packet);
        }
      }
    };
    socket.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      drain();
    });
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      clearTimeout(handshakeTimer);
      this.sockets.delete(socket);
      if (this.paired === socket) {
        void this.stop().then(() => this.publish("disconnected"));
      }
    });
  }
}
function tokensMatch(received, expected) {
  if (!expected) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function pickLanAddress() {
  const candidates = [];
  for (const infos of Object.values(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      if (info.family === "IPv4" && !info.internal) candidates.push(info.address);
    }
  }
  return candidates.find((a) => a.startsWith("192.168.137.")) ?? candidates.find((a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) ?? candidates[0] ?? null;
}
let win = null;
const server = new StreamServer();
function send(channel, payload) {
  win == null ? void 0 : win.webContents.send(channel, payload);
}
function createWindow() {
  win = new electron.BrowserWindow({
    width: 1100,
    height: 760,
    title: "PhoneBridge",
    webPreferences: {
      // Built by vite-plugin-electron to dist-electron/preload.js, next to main.js.
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.on("enter-full-screen", () => send("window:fullscreen", true));
  win.on("leave-full-screen", () => send("window:fullscreen", false));
  win.on("closed", () => {
    win = null;
  });
  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}
electron.app.whenReady().then(() => {
  server.on("state", (state) => send("session:state", state));
  server.on("frame", (frame) => send("session:frame", frame));
  electron.ipcMain.handle("session:start", () => server.start());
  electron.ipcMain.handle("session:stop", async () => {
    await server.stop();
    return server.getState();
  });
  electron.ipcMain.handle("session:getState", () => server.getState());
  electron.ipcMain.handle("window:set-fullscreen", (_event, on) => {
    win == null ? void 0 : win.setFullScreen(Boolean(on));
    return (win == null ? void 0 : win.isFullScreen()) ?? false;
  });
  electron.ipcMain.handle("window:is-fullscreen", () => (win == null ? void 0 : win.isFullScreen()) ?? false);
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((err) => {
  console.error("PhoneBridge failed to start:", err);
  electron.app.exit(1);
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") electron.app.quit();
});
electron.app.on("before-quit", () => {
  void server.stop();
});
