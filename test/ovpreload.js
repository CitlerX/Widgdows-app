const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', { behind: () => ipcRenderer.invoke('behind'), locales: () => ipcRenderer.invoke('locales'), icon: p => ipcRenderer.invoke('icon', p), ovAct: a => ipcRenderer.send('ov-act', a), ovFiles: q => ipcRenderer.invoke('ov-files', q), on: (ch, fn) => ipcRenderer.on(ch, (_, d) => fn(d)) });
