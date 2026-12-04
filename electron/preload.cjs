const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('naviNative', {
  isDesktop: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  fetchPage: (url, lang) => ipcRenderer.invoke('navi:fetch-page', url, lang),
  searchWeb: (query, lang) => ipcRenderer.invoke('navi:search-web', query, lang),
  suggestSearch: (query, lang) => ipcRenderer.invoke('navi:suggest-search', query, lang),
  searchSocial: (platform, query, lang) => ipcRenderer.invoke('navi:search-social', { platform, query, lang }),
  getAiDefaults: () => ipcRenderer.invoke('navi:get-ai-defaults'),
  askExternalAI: (payload) => ipcRenderer.invoke('navi:ask-external-ai', payload),
  onOpenUrlInNavi: (callback) => {
    const handler = (_event, url) => callback(url);
    ipcRenderer.on('navi:open-url-in-navi', handler);
    return () => ipcRenderer.removeListener('navi:open-url-in-navi', handler);
  },
  loadState: () => ipcRenderer.invoke('navi:storage-load'),
  saveState: (state) => ipcRenderer.invoke('navi:storage-save', state),
  setPrivacyShield: (enabled) => ipcRenderer.invoke('navi:set-privacy-shield', enabled),
  getWebviewPreloadPath: () => ipcRenderer.invoke('navi:get-webview-preload'),
  openLocalFile: () => ipcRenderer.invoke('navi:open-local-file'),
  saveExamSubmission: (receipt) => ipcRenderer.invoke('navi:save-exam-submission', receipt),
  submitOnlineExam: (payload) => ipcRenderer.invoke('navi:submit-online-exam', payload),
  windowControl: (action) => ipcRenderer.invoke('navi:window-control', action),
});
