import { app, BrowserWindow, dialog, ipcMain, net, session, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseLegacyPptBuffer, parsePdfBuffer, parsePlainOrHtmlDocument, parsePptxBuffer } from '../shared/document-reader.js';
import { getExternalAiDefaults, handleExternalAI, loadEnvFile } from '../shared/external-ai.js';
import { fetchAndExtractPage, getSearchSuggestions, searchSocialPlatform, searchWeb, submitOnlineExam } from '../shared/web-service.js';

loadEnvFile();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRELOAD_PATH = path.join(__dirname, 'preload.cjs');
const WEBVIEW_PRELOAD_PATH = path.join(__dirname, 'webview-preload.cjs');
const DIST_INDEX = path.resolve(__dirname, '../dist/index.html');

const TRACKER_HOSTS = [
  'google-analytics.com',
  'googletagmanager.com',
  'doubleclick.net',
  'googlesyndication.com',
  'connect.facebook.net',
  'scorecardresearch.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
];

let privacyShieldEnabled = true;
let mainWindow = null;

function getStoragePath() {
  return path.join(app.getPath('userData'), 'navi-browser-state.json');
}

function setupPrivacyPartition() {
  const naviSession = session.fromPartition('persist:navi-browser');
  naviSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    if (!privacyShieldEnabled) {
      callback({ cancel: false });
      return;
    }
    try {
      const host = new URL(details.url).hostname.toLowerCase();
      const blocked = TRACKER_HOSTS.some((tracker) => host === tracker || host.endsWith(`.${tracker}`));
      callback({ cancel: blocked });
    } catch {
      callback({ cancel: false });
    }
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 375,
    minHeight: 620,
    title: 'Navi Browser — Browse Beyond Sight',
    backgroundColor: '#FFF8F7',
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  // Keep links that request a new window inside Navi instead of opening external browsers
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('navi:open-url-in-navi', url);
    }
    return { action: 'deny' };
  });

  // Enforce safe preload on attached <webview> elements
  mainWindow.webContents.on('will-attach-webview', (_event, webPreferences) => {
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.preload = WEBVIEW_PRELOAD_PATH;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[Navi Desktop] Browser window loaded:', mainWindow.webContents.getURL());
  });

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error(`[Navi Desktop] Failed to load ${url}: (${code}) ${desc}`);
  });

  mainWindow.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2) {
      console.error(`[Navi Renderer] ${message}`);
    }
  });

  if (process.env.NAVI_DEV === '1') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(DIST_INDEX);
  }
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url) && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('navi:open-url-in-navi', url);
      }
      return { action: 'deny' };
    });
  }
});

app.whenReady().then(() => {
  setupPrivacyPartition();

  ipcMain.handle('navi:get-ai-defaults', () => {
    return getExternalAiDefaults();
  });

  ipcMain.handle('navi:suggest-search', async (_event, query, lang = 'en') => {
    try {
      const suggestions = await getSearchSuggestions(query, net.fetch.bind(net), lang);
      return { ok: true, suggestions };
    } catch {
      return { ok: false, suggestions: [] };
    }
  });

  ipcMain.handle('navi:fetch-page', async (_event, url, lang = 'en') => {
    try {
      const page = await fetchAndExtractPage(url, { fetchImpl: net.fetch.bind(net), lang });
      return { ok: true, page };
    } catch (err) {
      return { ok: false, error: err.message || 'Failed to load webpage.' };
    }
  });

  ipcMain.handle('navi:search-web', async (_event, query, lang = 'en') => {
    try {
      const results = await searchWeb(query, net.fetch.bind(net), lang);
      return { ok: true, results };
    } catch (err) {
      return { ok: false, error: err.message || 'Search failed.' };
    }
  });

  ipcMain.handle('navi:search-social', async (_event, { platform, query, lang = 'en' }) => {
    try {
      const results = await searchSocialPlatform(platform, query, net.fetch.bind(net), lang);
      return { ok: true, results };
    } catch (err) {
      return { ok: false, error: err.message || 'Social search failed.' };
    }
  });

  ipcMain.handle('navi:ask-external-ai', async (_event, payload) => {
    try {
      const answer = await handleExternalAI(payload);
      return { ok: true, answer };
    } catch (err) {
      return { ok: false, error: err.message || 'AI request failed.' };
    }
  });

  ipcMain.handle('navi:storage-load', async () => {
    try {
      const raw = await fs.readFile(getStoragePath(), 'utf-8');
      return { ok: true, data: JSON.parse(raw) };
    } catch {
      return { ok: true, data: null };
    }
  });

  ipcMain.handle('navi:storage-save', async (_event, state) => {
    try {
      await fs.writeFile(getStoragePath(), JSON.stringify(state, null, 2), 'utf-8');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('navi:set-privacy-shield', (_event, enabled) => {
    privacyShieldEnabled = Boolean(enabled);
    return { ok: true, enabled: privacyShieldEnabled };
  });

  ipcMain.handle('navi:get-webview-preload', () => {
    return `file://${WEBVIEW_PRELOAD_PATH.replace(/\\/g, '/')}`;
  });

  ipcMain.handle('navi:open-local-file', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Open PDF Book, PowerPoint, or Offline Exam',
        properties: ['openFile'],
        filters: [
          { name: 'Books, Presentations & Exams', extensions: ['pdf', 'pptx', 'ppt', 'txt', 'md', 'json', 'html', 'htm'] },
          { name: 'PDF Documents', extensions: ['pdf'] },
          { name: 'PowerPoint Presentations', extensions: ['pptx', 'ppt'] },
          { name: 'Text / Exam Files', extensions: ['txt', 'md', 'json', 'html', 'htm'] },
        ],
      });
      if (result.canceled || !result.filePaths?.length) {
        return { ok: false, canceled: true };
      }

      const filePath = result.filePaths[0];
      const fileName = path.basename(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const buffer = await fs.readFile(filePath);

      let page;
      if (ext === '.pdf') {
        page = await parsePdfBuffer(buffer, fileName, pdfjsLib);
      } else if (ext === '.pptx') {
        page = await parsePptxBuffer(buffer, fileName, (xml) => parseHTML(xml).document);
      } else if (ext === '.ppt') {
        page = parseLegacyPptBuffer(buffer, fileName);
      } else {
        page = parsePlainOrHtmlDocument(buffer.toString('utf-8'), fileName, (html) => parseHTML(html).document);
      }

      return { ok: true, page, filePath };
    } catch (err) {
      return { ok: false, error: err.message || 'Unable to open file.' };
    }
  });

  ipcMain.handle('navi:save-exam-submission', async (_event, receipt) => {
    try {
      const file = path.join(app.getPath('userData'), 'navi-exam-submissions.json');
      let list = [];
      try {
        list = JSON.parse(await fs.readFile(file, 'utf-8'));
      } catch {
        list = [];
      }
      list.unshift(receipt);
      await fs.writeFile(file, JSON.stringify(list.slice(0, 100), null, 2), 'utf-8');
      return { ok: true, path: file };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('navi:submit-online-exam', async (_event, payload) => {
    try {
      return await submitOnlineExam(payload, net.fetch.bind(net));
    } catch (err) {
      return { ok: false, error: err.message || 'Online exam submission failed.' };
    }
  });

  ipcMain.handle('navi:window-control', (_event, action) => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
    if (action === 'close') mainWindow.close();
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
