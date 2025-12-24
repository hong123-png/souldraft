import { app, BrowserWindow, ipcMain } from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 开发模式：优先取 Vite 提供的 dev server URL，否则用默认 3000（与 vite.config.ts 一致）
const devServerURL = process.env.VITE_DEV_SERVER_URL || "http://localhost:3000";
// 将配置文件写在项目根目录（与用户需求保持一致）
const PROFILE_DIR = path.join(__dirname, "..");
const PROFILE_PATH = path.join(PROFILE_DIR, "profile.json");

const ensureProfileDir = () => {
  if (!fs.existsSync(PROFILE_DIR)) {
    fs.mkdirSync(PROFILE_DIR, { recursive: true });
  }
};

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    icon: path.join(__dirname, "..", "assets", "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // 隐藏菜单栏
  win.setMenuBarVisibility(false);

  // ⚠️ 打包后通常没有 NODE_ENV=production，必须用 app.isPackaged 判断
  if (!app.isPackaged) {
    win.loadURL(devServerURL);
    // 如需调试可手动打开：win.webContents.openDevTools();
  } else {
    const indexHtml = path.join(__dirname, "..", "dist", "index.html");
    win.loadFile(indexHtml);
  }
};

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("profile:load", async () => {
  try {
    const txt = fs.readFileSync(PROFILE_PATH, "utf-8");
    return JSON.parse(txt);
  } catch (e) {
    return null;
  }
});

ipcMain.handle("profile:save", async (_event, profile) => {
  ensureProfileDir();
  fs.writeFileSync(PROFILE_PATH, JSON.stringify(profile, null, 2), "utf-8");
});

ipcMain.handle("profile:clear", async () => {
  try {
    fs.unlinkSync(PROFILE_PATH);
  } catch (e) {
    // ignore
  }
});

