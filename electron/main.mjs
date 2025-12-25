import { app, BrowserWindow, ipcMain } from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 开发模式：优先取 Vite 提供的 dev server URL，否则用默认 3000（与 vite.config.ts 一致）
const devServerURL = process.env.VITE_DEV_SERVER_URL || "http://localhost:3000";
// 配置文件路径：开发模式用项目根目录，打包后用用户数据目录（这样更新应用不会丢失配置）
const getProfilePath = () => {
  if (!app.isPackaged) {
    // 开发模式：使用项目根目录
    return path.join(__dirname, "..", "profile.json");
  } else {
    // 打包后：使用用户数据目录（Windows: %APPDATA%\Evangelism 对话草拟\profile.json）
    return path.join(app.getPath("userData"), "profile.json");
  }
};

const ensureProfileDir = (profilePath) => {
  const profileDir = path.dirname(profilePath);
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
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
    const profilePath = getProfilePath();
    // 使用异步文件读取，避免阻塞主进程
    const txt = await fs.promises.readFile(profilePath, "utf-8");
    return JSON.parse(txt);
  } catch (e) {
    // 文件不存在或其他错误，返回 null
    return null;
  }
});

ipcMain.handle("profile:save", async (_event, profile) => {
  try {
    const profilePath = getProfilePath();
    ensureProfileDir(profilePath);
    // 使用异步文件写入，避免阻塞主进程
    await fs.promises.writeFile(profilePath, JSON.stringify(profile, null, 2), "utf-8");
  } catch (e) {
    console.error("保存配置文件失败:", e);
    throw new Error("保存配置文件失败，请检查文件权限");
  }
});

ipcMain.handle("profile:clear", async () => {
  try {
    const profilePath = getProfilePath();
    // 使用异步文件删除
    await fs.promises.unlink(profilePath);
  } catch (e) {
    // 文件不存在或其他错误，忽略
    console.warn("删除配置文件失败:", e);
  }
});

