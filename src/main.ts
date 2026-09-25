import * as fs from "fs";
import * as path from "path";
import { IUpdateInfo, updateElectronApp } from "update-electron-app";

import { BrowserWindow, Notification, app, shell } from "electron";
import started from "electron-squirrel-startup";

import { aviaVersion } from "../package.json";

import { initAutoLaunch } from "./native/autoLaunch";
import { setBadgeCount } from "./native/badges";
import { config } from "./native/config";
import { initDiscordRpc } from "./native/discordRpc";
import "./native/jsonReader";
import { initTray } from "./native/tray";
import { initVirtualMic } from "./native/virtualMic";
import { BUILD_URL, createMainWindow, mainWindow } from "./native/window";


const applyAppName = () => {
  try {
    app.setName("AviaClient");
    app.name = "AviaClient";
    if (process.platform === "win32") {
      app.setAppUserModelId("AviaClient");
    }
  } catch {
    /* empty */
  }
};

// In Flatpak, we have to update the temp dir to a shared directory across host and sandbox;
// otherwise, the icon will not show up in the tray when using app indicators.
if (process.platform === "linux" && process.env.FLATPAK_ID) {
  const runtimeDir = process.env.XDG_RUNTIME_DIR;
  if (runtimeDir) {
    try {
      const sharedTmpDir = path.join(runtimeDir, "app", process.env.FLATPAK_ID);
      fs.mkdirSync(sharedTmpDir, { recursive: true });
      process.env.TMPDIR = sharedTmpDir;
    } catch (error) {
      console.error("Failed to set up host-visible TMPDIR:", error);
    }
  }
}

// Squirrel-specific logic
// create/remove shortcuts on Windows when installing / uninstalling
// we just need to close out of the app immediately

if (started) {
  app.quit();
}

if (!config.hardwareAcceleration) {
  app.disableHardwareAcceleration();
}

const acquiredLock = app.requestSingleInstanceLock();

const onNotifyUser = () => {
  const notification = new Notification({
    title: "Update Available",
    body: "Restart the app to install the update.",
    silent: true,
  });

  notification.show();
};

const loadInject = () => {
  if (!mainWindow) return;

  mainWindow.webContents.on("dom-ready", async () => {
    try {
      const plugins: string[] = [
        "TitlebarRefresh.js",
        "fixLoginBackground.js",
        "menu.js",
        "ForceEnglish.js",
        "aviaclientcategory.js",
        "inject.js",
        "whatsnew.js",
        "pluginsupport.js",
        "LocalPlugins.js",
        "themes.js",
        "repofrontend.js",
        "aviafavsystem.js",
        "aviaversion.js",
        "ButtonFix.js",
        "headliner.js",
        "aviadesktopversion.js",
        "disableTrayIcon.js",
        "clientBackup.js",
        "AccountSwitcher.js",
        "LoginWithToken.js",
        "UpdateChecker.js",
        "badges.js",
      ];

      for (const plugin of plugins) {
        const pluginPath: string = path.join(__dirname, plugin);
        const pluginCode: string = fs.readFileSync(pluginPath, "utf8");
        await mainWindow.webContents.executeJavaScript(pluginCode, true);
      }
    } catch {
      /* empty */
    }
  });
};

if (acquiredLock) {
  updateElectronApp({ onNotifyUser });

  app.whenReady().then(() => {
    applyAppName();
    createMainWindow();
    if (mainWindow) {
      mainWindow.setTitle("AviaClient");
      mainWindow.on("page-title-updated", (e) => {
        e.preventDefault();
        mainWindow.setTitle("AviaClient");
      });
    }
    loadInject();

    // save first launch state
    if (config.firstLaunch) {
      // Doesn't do anything right now. Used to enable auto start, but that behaviour was removed.
      // Left in case it gets used in the future.
      config.firstLaunch = false;
    }

    initTray();
    initDiscordRpc();
    setBadgeCount(0);
    initVirtualMic();
    initAutoLaunch();

    if (process.platform === "win32") {
      app.setAppUserModelId("AviaClient");
    }

    if (process.platform === "darwin") {
      app.setAboutPanelOptions({
        version: aviaVersion,
      });
    }
  });

  app.on("second-instance", () => {
    mainWindow.show();
    mainWindow.restore();
    mainWindow.focus();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
      if (mainWindow) {
        mainWindow.setTitle("AviaClient");
        mainWindow.on("page-title-updated", (e) => {
          e.preventDefault();
          mainWindow.setTitle("AviaClient");
        });
      }
      loadInject();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on("web-contents-created", (_, contents) => {
    contents.on("will-navigate", (event, navigationUrl) => {
      if (new URL(navigationUrl).origin !== BUILD_URL.origin) {
        event.preventDefault();
      }
    });

    contents.setWindowOpenHandler(({ url }) => {
      if (
        url.startsWith("http:") ||
        url.startsWith("https:") ||
        url.startsWith("mailto:")
      ) {
        setImmediate(() => {
          shell.openExternal(url);
        });
      }

      return { action: "deny" };
    });
  });

  // Prevent ghost badges
  app.on("quit", (_event, _exitCode) => {
    setBadgeCount(0);
  });
} else {
  app.quit();
}
