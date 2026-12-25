import { contextBridge, ipcRenderer } from 'electron';
import type { FramePacket, PhoneBridgeApi } from '../shared/bridge';
import type { SessionState } from '@phonebridge/protocol';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: unknown, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: PhoneBridgeApi = {
  platform: process.platform,
  startSession: () => ipcRenderer.invoke('session:start') as Promise<SessionState>,
  stopSession: () => ipcRenderer.invoke('session:stop') as Promise<SessionState>,
  getState: () => ipcRenderer.invoke('session:getState') as Promise<SessionState>,
  onState: (cb) => subscribe<SessionState>('session:state', cb),
  onFrame: (cb) => subscribe<FramePacket>('session:frame', cb),
  setFullscreen: (on) => ipcRenderer.invoke('window:set-fullscreen', on) as Promise<boolean>,
  isFullscreen: () => ipcRenderer.invoke('window:is-fullscreen') as Promise<boolean>,
  onFullscreen: (cb) => subscribe<boolean>('window:fullscreen', cb),
};

contextBridge.exposeInMainWorld('phonebridge', api);
