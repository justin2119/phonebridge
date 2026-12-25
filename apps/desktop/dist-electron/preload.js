"use strict";
const electron = require("electron");
function subscribe(channel, cb) {
  const listener = (_event, payload) => cb(payload);
  electron.ipcRenderer.on(channel, listener);
  return () => {
    electron.ipcRenderer.removeListener(channel, listener);
  };
}
const api = {
  platform: process.platform,
  startSession: () => electron.ipcRenderer.invoke("session:start"),
  stopSession: () => electron.ipcRenderer.invoke("session:stop"),
  getState: () => electron.ipcRenderer.invoke("session:getState"),
  onState: (cb) => subscribe("session:state", cb),
  onFrame: (cb) => subscribe("session:frame", cb),
  setFullscreen: (on) => electron.ipcRenderer.invoke("window:set-fullscreen", on),
  isFullscreen: () => electron.ipcRenderer.invoke("window:is-fullscreen"),
  onFullscreen: (cb) => subscribe("window:fullscreen", cb)
};
electron.contextBridge.exposeInMainWorld("phonebridge", api);
