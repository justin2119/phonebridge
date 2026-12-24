import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('phonebridge', {
  platform: process.platform,
});
