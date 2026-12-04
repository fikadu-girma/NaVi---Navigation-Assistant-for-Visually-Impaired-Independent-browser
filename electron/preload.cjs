const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('naviNative', {
  isDesktop: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  fetchPage: (url) => ipcRenderer.invoke('navi:fetch-page', url),
  searchWeb: (query) => ipcRenderer.invoke('navi:search-web', query),
  searchSocial: (platform, query) => ipcRenderer.invoke('navi:search-social', { platform, query }),
  askExternalAI: (payload) => ipcRenderer.invoke('navi:ask-external-ai', payload),
  loadState: () => ipcRenderer.invoke('navi:storage-load'),
  saveState: (state) => ipcRenderer.invoke('navi:storage-save', state),
  setPrivacyShield: (enabled) => ipcRenderer.invoke('navi:set-privacy-shield', enabled),
  getWebviewPreloadPath: () => ipcRenderer.invoke('navi:get-webview-preload'),
  openLocalFile: () => ipcRenderer.invoke('navi:open-local-file'),
  saveExamSubmission: (receipt) => ipcRenderer.invoke('navi:save-exam-submission', receipt),
  submitOnlineExam: (payload) => ipcRenderer.invoke('navi:submit-online-exam', payload),
  windowControl: (action) => ipcRenderer.invoke('navi:window-control', action),
});
