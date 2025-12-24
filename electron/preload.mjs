import { contextBridge, ipcRenderer } from "electron";

// 调试：确认 preload 是否被加载
console.log("[preload] loaded, exposing electronAPI");

contextBridge.exposeInMainWorld("electronAPI", {
  loadProfile: () => ipcRenderer.invoke("profile:load"),
  saveProfile: (profile) => ipcRenderer.invoke("profile:save", profile),
  clearProfile: () => ipcRenderer.invoke("profile:clear"),
});

