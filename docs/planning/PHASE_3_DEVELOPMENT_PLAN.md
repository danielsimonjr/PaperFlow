# Phase 3: Desktop Application (Electron) Development Plan

> Status 2026-12-28: verified against the code and `git log`. The commit 3ca6221 ("All 24 Sprints
> Implemented") overstates the result. Sprints 1-8, 10, 11, 14-17, 19-21 and 24 shipped (struck
> below); Sprint 6 landed as 3.0.0-alpha.1 in `CHANGELOG.md` (never tagged — the only GitHub
> release is v1.0.0). Still open: Sprint 9 (batch cannot run a job),
> Sprint 12 (FIDO2 removed as dead code in #144), Sprint 13 (only the `portable` Windows target is
> active), Sprint 18 (no v4.0 release), Sprint 22 (LAN discovery is a stub), Sprint 23 (update
> server holds `types.ts` only).

## Overview

Phase 3 spans 12 months (Year 2) across 24 two-week sprints, delivering a native desktop application using Electron that provides enhanced performance, deeper OS integration, and enterprise-ready deployment options for Windows, macOS, and Linux.

### Milestones

| Quarter | Deliverables | Milestone |
|---------|--------------|-----------|
| Q1 | Electron shell, native file system, auto-updater, system tray | v3.0 Desktop Alpha |
| Q2 | Offline-first, batch processing, scanner integration, FIDO2 | v3.5 Desktop Beta |
| Q3 | Cross-platform installers, platform UI adaptations, Touch Bar | v4.0 Desktop Release |
| Q4 | MDM/GPO support, offline licensing, LAN sync, kiosk mode | v4.5 Enterprise Desktop |

### Success Criteria

| Metric | Target |
|--------|--------|
| App Startup Time | < 3 seconds cold start |
| Memory Usage (Idle) | < 150 MB |
| Memory Usage (100-page PDF) | < 500 MB |
| Native File Save | < 500ms |
| Auto-Update Success Rate | > 99% |
| Installer Size | < 100 MB |
| Cross-Platform Parity | 95% feature parity |
| Offline Functionality | 100% core features |

### Sprint Overview

| Sprint | Focus Area | Quarter |
|--------|------------|---------|
| 1 | Electron Project Setup & Build System | Q1 |
| 2 | Native File System Integration | Q1 |
| 3 | System Tray & Notifications | Q1 |
| 4 | Auto-Updater Implementation | Q1 |
| 5 | Native Menus & Shortcuts | Q1 |
| 6 | Q1 Polish & Alpha Release | Q1 |
| 7 | Offline-First Architecture | Q2 |
| 8 | Local File Watching & Hot Reload | Q2 |
| 9 | Batch Processing with Native Performance | Q2 |
| 10 | Native Print Integration | Q2 |
| 11 | Scanner Integration (TWAIN/WIA) | Q2 |
| 12 | Hardware Security Key Support (FIDO2) & Q2 Release | Q2 |
| 13 | Windows Installer (MSI, MSIX) | Q3 |
| 14 | macOS App Bundle & Notarization | Q3 |
| 15 | Linux Packages (AppImage, deb, rpm, snap) | Q3 |
| 16 | Platform-Specific UI Adaptations | Q3 |
| 17 | macOS Touch Bar & Windows Taskbar | Q3 |
| 18 | Q3 Polish & Desktop Release | Q3 |
| 19 | MDM/GPO Deployment Support | Q4 |
| 20 | Centralized Configuration | Q4 |
| 21 | Offline License Validation | Q4 |
| 22 | Local Network Collaboration (LAN Sync) | Q4 |
| 23 | On-Premise Update Server | Q4 |
| 24 | Kiosk Mode & Q4 Enterprise Release | Q4 |

### New Dependencies

```bash
# Electron Core
npm install electron@^28.0.0
npm install electron-builder@^24.0.0
npm install electron-updater@^6.0.0
npm install electron-store@^8.0.0
npm install electron-log@^5.0.0

# Native File System
npm install chokidar@^3.5.0
npm install trash@^8.0.0
npm install fs-extra@^11.0.0

# System Integration
npm install node-notifier@^10.0.0
npm install auto-launch@^5.0.0

# Scanner Integration (Windows)
npm install @aspect/node-wia@^1.0.0

# Hardware Security
npm install @aspect/node-fido2@^1.0.0

# Build & Distribution
npm install -D electron-builder@^24.0.0
npm install -D @electron/notarize@^2.0.0
npm install -D electron-winstaller@^5.0.0
npm install -D electron-installer-debian@^3.0.0
npm install -D electron-installer-redhat@^3.0.0

# Development
npm install -D electron-devtools-installer@^3.0.0
npm install -D electron-reload@^2.0.0
npm install -D concurrently@^8.0.0
npm install -D wait-on@^7.0.0
```

> **Note:** Version ranges use caret (^) to allow minor version updates. Pin to exact versions in production if stricter version control is required. Scanner and FIDO2 packages may require platform-specific native modules.

---

## Electron Architecture Considerations

Phase 3 introduces desktop-specific architecture patterns that differ from the PWA approach. This section outlines key architectural decisions.

### Process Model

```
┌─────────────────────────────────────────────────────────────┐
│                     Main Process                             │
│  ├── Window Management                                       │
│  ├── Native Menu & Tray                                     │
│  ├── File System Access                                      │
│  ├── Auto-Updater                                           │
│  ├── IPC Handler                                            │
│  └── Native Module Bridge                                    │
└─────────────────────────────────────────────────────────────┘
                              │ IPC
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Renderer Process(es)                       │
│  ├── React Application (existing PWA code)                  │
│  ├── PDF.js Rendering                                       │
│  ├── Preload Scripts (contextBridge)                        │
│  └── Desktop-specific UI Components                         │
└─────────────────────────────────────────────────────────────┘
```

### Security Model

| Layer | Implementation |
|-------|----------------|
| Context Isolation | `contextIsolation: true` (default) |
| Node Integration | `nodeIntegration: false` in renderer |
| Preload Scripts | Expose limited API via `contextBridge` |
| Remote Module | Disabled (deprecated) |
| Sandbox | `sandbox: true` for renderer processes |
| CSP | Strict Content Security Policy |

### Code Sharing Strategy

```
src/
├── common/           # Shared between web and desktop
│   ├── components/
│   ├── stores/
│   ├── lib/
│   └── utils/
├── web/              # PWA-specific code
│   └── serviceWorker/
├── desktop/          # Electron-specific code
│   ├── main/         # Main process
│   ├── preload/      # Preload scripts
│   └── native/       # Native module wrappers
└── platform/         # Platform abstraction layer
    ├── fileSystem.ts
    ├── printing.ts
    ├── notifications.ts
    └── updates.ts
```

### Build Targets

| Platform | Architecture | Installer Format |
|----------|--------------|------------------|
| Windows | x64, arm64 | MSI, MSIX, NSIS |
| macOS | x64 (Intel), arm64 (Apple Silicon) | DMG, PKG |
| Linux | x64, arm64 | AppImage, deb, rpm, snap |

---

## ~~Sprint 1: Electron Project Setup & Build System~~ (done, 7c22577)

**Goal:** Set up Electron project structure and configure build system

**Milestone:** Electron Technical Foundation

### Project Structure

- [x] ~~Create Electron project structure~~ (done, 7c22577)
  ```
  electron/
  ├── main/
  │   ├── index.ts           # Main process entry
  │   ├── windowManager.ts   # Window lifecycle
  │   ├── ipcHandlers.ts     # IPC message handlers
  │   ├── menu.ts            # Native menu
  │   └── tray.ts            # System tray
  ├── preload/
  │   ├── index.ts           # Preload script
  │   └── api.ts             # Exposed APIs
  ├── native/
  │   ├── fileSystem.ts      # Native FS operations
  │   └── platform.ts        # Platform detection
  └── resources/
      ├── icons/             # App icons (all sizes)
      └── installers/        # Installer assets
  ```
- [x] ~~Configure TypeScript for Electron~~ (done, 7c22577)
  - Separate tsconfig for main process
  - Proper module resolution
  - Path aliases matching web app
- [x] ~~Set up main process entry point~~ (done, 7c22577)
  - App lifecycle handling
  - Single instance lock
  - Crash reporting setup

### Vite + Electron Integration

- [x] ~~Install and configure vite-plugin-electron~~ (done, 7c22577)
  ```typescript
  // vite.config.ts
  import electron from 'vite-plugin-electron'

  export default defineConfig({
    plugins: [
      react(),
      electron({
        entry: 'electron/main/index.ts',
        vite: {
          build: {
            outDir: 'dist-electron',
          },
        },
      }),
    ],
  })
  ```
- [x] ~~Configure hot reload for development~~ (done, 7c22577)
  - Main process restart on changes
  - Renderer process HMR
- [x] ~~Set up environment variables~~ (done, 7c22577)
  - Development vs production modes
  - Platform-specific variables

### Window Management

- [x] ~~Create BrowserWindow configuration~~ (done, 7c22577)
  ```typescript
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    frame: process.platform !== 'darwin',
  })
  ```
- [x] ~~Implement window state persistence~~ (done, 7c22577)
  - Save position and size
  - Restore on next launch
  - Handle multiple displays
- [x] ~~Add window controls (Windows/Linux)~~ (done, 7c22577)
  - Custom title bar option
  - Minimize, maximize, close buttons

### Preload Script

- [x] ~~Create secure preload script~~ (done, 7c22577)
  ```typescript
  // preload/index.ts
  import { contextBridge, ipcRenderer } from 'electron'

  contextBridge.exposeInMainWorld('electronAPI', {
    // File operations
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
    saveFile: (data: ArrayBuffer) => ipcRenderer.invoke('file:save', data),

    // Platform info
    platform: process.platform,

    // App info
    getVersion: () => ipcRenderer.invoke('app:version'),
  })
  ```
- [x] ~~Define TypeScript types for exposed API~~ (done, 7c22577)
  ```typescript
  // types/electron.d.ts
  interface ElectronAPI {
    openFile: () => Promise<{ path: string; data: ArrayBuffer } | null>
    saveFile: (data: ArrayBuffer) => Promise<boolean>
    platform: NodeJS.Platform
    getVersion: () => Promise<string>
  }

  declare global {
    interface Window {
      electronAPI: ElectronAPI
    }
  }
  ```

### Build Configuration

- [x] ~~Configure electron-builder~~ (done, 7c22577)
  ```javascript
  // electron-builder.yml
  module.exports = {
    appId: 'com.paperflow.app',
    productName: 'PaperFlow',
    directories: {
      output: 'release',
      buildResources: 'electron/resources',
    },
    files: [
      'dist/**/*',
      'dist-electron/**/*',
    ],
    win: {
      target: ['nsis', 'msi'],
      icon: 'electron/resources/icons/icon.ico',
    },
    mac: {
      target: ['dmg', 'zip'],
      icon: 'electron/resources/icons/icon.icns',
      category: 'public.app-category.productivity',
    },
    linux: {
      target: ['AppImage', 'deb', 'rpm'],
      icon: 'electron/resources/icons',
      category: 'Office',
    },
  }
  ```
- [x] ~~Add build scripts to package.json~~ (done, 7c22577)
  ```json
  {
    "scripts": {
      "electron:dev": "concurrently \"npm run dev\" \"wait-on http://localhost:5173 && electron .\"",
      "electron:build": "npm run build && electron-builder",
      "electron:build:win": "npm run build && electron-builder --win",
      "electron:build:mac": "npm run build && electron-builder --mac",
      "electron:build:linux": "npm run build && electron-builder --linux"
    }
  }
  ```

### App Icons

- [x] ~~Generate app icons for all platforms~~ (done, 7c22577)
  - Windows: ICO (256x256, 128x128, 64x64, 48x48, 32x32, 16x16)
  - macOS: ICNS (512x512@2x, 512x512, 256x256@2x, 256x256, 128x128@2x, 128x128)
  - Linux: PNG (512x512, 256x256, 128x128, 64x64, 48x48, 32x32, 16x16)
- [x] ~~Create installer graphics~~ (done, 7c22577)
  - Windows: Sidebar image (164x314), header image (150x57)
  - macOS: DMG background (540x380)

### Definition of Done

- [x] ~~Electron app launches successfully~~ (done, 7c22577)
- [x] ~~React app renders in BrowserWindow~~ (done, 7c22577)
- [x] ~~Hot reload works in development~~ (done, 7c22577)
- [x] ~~Preload script exposes API safely~~ (done, 7c22577)
- [x] ~~Build produces working installers~~ (done, 7c22577)
- [x] ~~Window state persists between launches~~ (done, 7c22577)

---

## ~~Sprint 2: Native File System Integration~~ (done, 5257558)

**Goal:** Implement full native file system access

### Native File Dialogs

- [x] ~~Implement native open dialog~~ (done, 5257558)
  ```typescript
  // main/ipcHandlers.ts
  ipcMain.handle('dialog:openFile', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'PDF Documents', extensions: ['pdf'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    const filePath = result.filePaths[0]
    const data = await fs.promises.readFile(filePath)
    return { path: filePath, data: data.buffer }
  })
  ```
- [x] ~~Implement native save dialog~~ (done, 5257558)
  - Save to specific location
  - Overwrite confirmation
  - File type selection
- [x] ~~Add recent files tracking~~ (done, 5257558)
  - Store in electron-store
  - Show in File menu
  - Quick access from app

### Direct File Access

- [x] ~~Implement file reading~~ (done, 5257558)
  - Read PDF from path
  - Handle large files (streaming)
  - Report progress for large files
- [x] ~~Implement file writing~~ (done, 5257558)
  - Write to original path (Save)
  - Write to new path (Save As)
  - Atomic writes (temp file + rename)
- [x] ~~Add file locking~~ (done, 5257558)
  - Prevent concurrent access
  - Warn if file is locked
  - Release on close

### File Path Management

- [x] ~~Track current file path~~ (done, 5257558)
  ```typescript
  interface FileState {
    currentPath: string | null
    isModified: boolean
    originalHash: string
    lastSaved: Date | null
  }
  ```
- [x] ~~Update window title with file name~~ (done, 5257558)
  - Show file name
  - Show modified indicator (*)
  - Show full path on hover
- [x] ~~Handle unsaved changes~~ (done, 5257558)
  - Prompt on close
  - Prompt on new file
  - Prompt on open file

### File Associations

- [x] ~~Register file associations (build config)~~ (done, 5257558)
  ```javascript
  // electron-builder.yml
  {
    fileAssociations: [
      {
        ext: 'pdf',
        name: 'PDF Document',
        description: 'Portable Document Format',
        mimeType: 'application/pdf',
        role: 'Viewer',
      },
    ],
  }
  ```
- [x] ~~Handle file open from OS~~ (done, 5257558)
  - macOS: open-file event
  - Windows/Linux: command line args
  - Handle multiple files

### Drag and Drop Enhancement

- [x] ~~Enable native file drop~~ (done, 5257558)
  - Show drop indicator
  - Read file path from drop
  - Open dropped file
- [x] ~~Enable drag out~~ (done, 5257558)
  - Drag file to other apps
  - Create temp file for drag

### Definition of Done

- [x] ~~Native file dialogs work on all platforms~~ (done, 5257558)
- [x] ~~Files save to correct location~~ (done, 5257558)
- [x] ~~File associations open PaperFlow~~ (done, 5257558)
- [x] ~~Recent files list works~~ (done, 5257558)
- [x] ~~Unsaved changes prompt works~~ (done, 5257558)
- [x] ~~Large files handle efficiently~~ (done, 5257558)

---

## ~~Sprint 3: System Tray & Notifications~~ (done, 6bfc7fb)

**Goal:** Implement system tray and notification system

### System Tray

- [x] ~~Create tray icon~~ (done, 6bfc7fb)
  ```typescript
  // main/tray.ts
  import { Tray, Menu, nativeImage } from 'electron'

  let tray: Tray | null = null

  export function createTray() {
    const icon = nativeImage.createFromPath(
      path.join(__dirname, '../resources/icons/tray.png')
    )
    tray = new Tray(icon)

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Open PaperFlow', click: () => showMainWindow() },
      { type: 'separator' },
      { label: 'Recent Files', submenu: getRecentFilesMenu() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ])

    tray.setToolTip('PaperFlow')
    tray.setContextMenu(contextMenu)
  }
  ```
- [x] ~~Add tray icon variants~~ (done, 6bfc7fb)
  - Light mode icon
  - Dark mode icon
  - macOS template icon
- [x] ~~Implement tray actions~~ (done, 6bfc7fb)
  - Left-click: show window
  - Right-click: context menu
  - Double-click: open new window

### Tray Notifications

- [x] ~~Show background operation status~~ (done, 6bfc7fb)
  - Batch processing progress
  - OCR processing
  - File sync status
- [x] ~~Add notification badges~~ (done, 6bfc7fb)
  - Unread notifications count
  - Processing indicator

### Native Application Menu

- [x] ~~Create macOS menu bar~~ (done, 6bfc7fb)
  ```typescript
  // main/menu.ts
  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Preferences...', accelerator: 'Cmd+,', click: openPreferences },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    // File, Edit, View, Tools, Window, Help menus...
  ]
  ```
- [x] ~~Create Windows/Linux menu bar~~ (done, 6bfc7fb)
  - File menu with all operations
  - Edit menu with clipboard operations
  - View menu with zoom and panels
  - Tools menu with utilities
  - Help menu with documentation

### File Menu

- [x] ~~Implement File menu items~~ (done, 6bfc7fb)
  - New Window (Ctrl/Cmd+N)
  - Open (Ctrl/Cmd+O)
  - Open Recent submenu
  - Close (Ctrl/Cmd+W)
  - Save (Ctrl/Cmd+S)
  - Save As (Ctrl/Cmd+Shift+S)
  - Export submenu
  - Print (Ctrl/Cmd+P)
  - Quit (Ctrl/Cmd+Q)

### Edit Menu

- [x] ~~Implement Edit menu items~~ (done, 6bfc7fb)
  - Undo (Ctrl/Cmd+Z)
  - Redo (Ctrl/Cmd+Shift+Z)
  - Cut (Ctrl/Cmd+X)
  - Copy (Ctrl/Cmd+C)
  - Paste (Ctrl/Cmd+V)
  - Select All (Ctrl/Cmd+A)
  - Find (Ctrl/Cmd+F)

### View Menu

- [x] ~~Implement View menu items~~ (done, 6bfc7fb)
  - Zoom In (Ctrl/Cmd+=)
  - Zoom Out (Ctrl/Cmd+-)
  - Actual Size (Ctrl/Cmd+0)
  - Toggle Sidebar
  - Toggle Thumbnails
  - Single Page / Continuous / Spread
  - Enter Full Screen (F11 / Ctrl/Cmd+F)
  - Toggle Developer Tools

### Context Menus

- [x] ~~Create right-click context menus~~ (done, 6bfc7fb)
  - Page context menu
  - Annotation context menu
  - Text selection context menu
  - Thumbnail context menu
- [x] ~~Integrate with renderer~~ (done, 6bfc7fb)
  - IPC for context menu requests
  - Return selected action

### Definition of Done

- [x] ~~System tray shows and functions correctly~~ (done, 6bfc7fb)
- [x] ~~Tray icon adapts to system theme~~ (done, 6bfc7fb)
- [x] ~~Application menu works on all platforms~~ (done, 6bfc7fb)
- [x] ~~All keyboard shortcuts work~~ (done, 6bfc7fb)
- [x] ~~Context menus appear correctly~~ (done, 6bfc7fb)
- [x] ~~Menu state updates dynamically~~ (done, 6bfc7fb)

---

## ~~Sprint 4: Auto-Updater Implementation~~ (done, 5257558)

**Goal:** Implement automatic application updates

### Update Infrastructure

- [x] ~~Configure electron-updater~~ (done, 5257558)
  ```typescript
  // main/updater.ts
  import { autoUpdater } from 'electron-updater'
  import log from 'electron-log'

  autoUpdater.logger = log
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true

  export function initAutoUpdater() {
    autoUpdater.checkForUpdates()

    // Check for updates every 4 hours
    setInterval(() => {
      autoUpdater.checkForUpdates()
    }, 4 * 60 * 60 * 1000)
  }
  ```
- [x] ~~Set up update server~~ (done, 5257558)
  - GitHub Releases (free tier)
  - S3/CloudFront (enterprise)
  - Custom update server option
- [x] ~~Configure code signing~~ (done, 5257558)
  - Windows: EV Code Signing Certificate
  - macOS: Developer ID Certificate
  - Linux: GPG signing

### Update Events

- [x] ~~Handle update lifecycle events~~ (done, 5257558)
  ```typescript
  autoUpdater.on('checking-for-update', () => {
    sendStatusToWindow('Checking for update...')
  })

  autoUpdater.on('update-available', (info) => {
    sendStatusToWindow('Update available.')
    promptForDownload(info)
  })

  autoUpdater.on('update-not-available', () => {
    sendStatusToWindow('Up to date.')
  })

  autoUpdater.on('download-progress', (progress) => {
    sendStatusToWindow(`Downloading: ${progress.percent.toFixed(1)}%`)
  })

  autoUpdater.on('update-downloaded', (info) => {
    promptForInstall(info)
  })

  autoUpdater.on('error', (err) => {
    sendStatusToWindow(`Update error: ${err.message}`)
  })
  ```

### Update UI

- [x] ~~Create update notification dialog~~ (done, 5257558)
  - Show version number
  - Show release notes
  - Download now / Later buttons
- [x] ~~Add download progress indicator~~ (done, 5257558)
  - Progress bar
  - Download speed
  - Cancel option
- [x] ~~Create restart prompt~~ (done, 5257558)
  - Restart now / Later
  - Schedule restart

### Update Settings

- [x] ~~Add update preferences~~ (done, 5257558)
  - Check automatically (default: true)
  - Download automatically (default: false)
  - Install on quit (default: true)
  - Update channel (stable/beta)
- [x] ~~Implement beta channel~~ (done, 5257558)
  - Opt-in for beta updates
  - Separate update feed
  - Easy rollback

### Differential Updates

- [x] ~~Configure delta updates~~ (done, 5257558)
  - Generate blockmap files
  - Reduce download size
  - Fall back to full download
- [x] ~~Track update metrics~~ (done, 5257558)
  - Update success rate
  - Average download time
  - Rollback frequency

### Definition of Done

- [x] ~~Updates check automatically~~ (done, 5257558)
- [x] ~~Update notification appears~~ (done, 5257558)
- [x] ~~Download progress shows correctly~~ (done, 5257558)
- [x] ~~Updates install on restart~~ (done, 5257558)
- [x] ~~Beta channel works~~ (done, 5257558)
- [x] ~~Delta updates reduce download size~~ (done, 5257558)

---

## ~~Sprint 5: Native Menus & Shortcuts~~ (done, 6bfc7fb)

**Goal:** Implement native application menus and keyboard shortcuts

### Protocol Handlers

- [x] ~~Register custom protocol~~ (done, 6bfc7fb)
  ```typescript
  // main/protocol.ts
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient('paperflow', process.execPath, [
        path.resolve(process.argv[1]),
      ])
    }
  } else {
    app.setAsDefaultProtocolClient('paperflow')
  }
  ```
- [x] ~~Handle protocol URLs~~ (done, 6bfc7fb)
  - `paperflow://open?path=/path/to/file.pdf`
  - `paperflow://open?url=https://example.com/file.pdf`
  - `paperflow://action/merge?files=...`

### Jump List / Dock Menu

- [x] ~~Windows Jump List~~ (done, 6bfc7fb)
  ```typescript
  app.setJumpList([
    {
      type: 'custom',
      name: 'Recent Files',
      items: getRecentFilesForJumpList(),
    },
    {
      type: 'custom',
      name: 'Actions',
      items: [
        {
          type: 'task',
          title: 'New Window',
          program: process.execPath,
          args: '--new-window',
          iconPath: process.execPath,
          iconIndex: 0,
        },
      ],
    },
  ])
  ```
- [x] ~~macOS Dock Menu~~ (done, 6bfc7fb)
  ```typescript
  const dockMenu = Menu.buildFromTemplate([
    { label: 'New Window', click: createNewWindow },
    { label: 'Open File...', click: openFile },
  ])
  app.dock.setMenu(dockMenu)
  ```

### Native Notifications

- [x] ~~Implement native notifications~~ (done, 6bfc7fb)
  ```typescript
  import { Notification } from 'electron'

  function showNotification(title: string, body: string, onClick?: () => void) {
    const notification = new Notification({
      title,
      body,
      icon: path.join(__dirname, '../resources/icons/notification.png'),
    })

    if (onClick) {
      notification.on('click', onClick)
    }

    notification.show()
  }
  ```
- [x] ~~Notification types~~ (done, 6bfc7fb)
  - File saved successfully
  - Export complete
  - OCR complete
  - Update available
  - Sync complete

### Auto-Launch

- [x] ~~Configure auto-launch on login~~ (done, 6bfc7fb)
  ```typescript
  import AutoLaunch from 'auto-launch'

  const autoLauncher = new AutoLaunch({
    name: 'PaperFlow',
    path: app.getPath('exe'),
    isHidden: true,
  })

  // Enable/disable based on settings
  if (settings.get('autoLaunch')) {
    autoLauncher.enable()
  }
  ```
- [x] ~~Add setting to toggle auto-launch~~ (done, 6bfc7fb)
- [x] ~~Launch minimized to tray option~~ (done, 6bfc7fb)

### Crash Reporting

- [x] ~~Set up crash reporter~~ (done, 6bfc7fb)
  ```typescript
  import { crashReporter } from 'electron'

  crashReporter.start({
    productName: 'PaperFlow',
    companyName: 'PaperFlow Inc',
    submitURL: 'https://crash.paperflow.app/submit',
    uploadToServer: true,
  })
  ```
- [x] ~~Collect crash dumps~~ (done, 6bfc7fb)
- [x] ~~Report to Sentry/custom server~~ (done, 6bfc7fb)

### Native Drag and Drop

- [x] ~~Enable native file drag~~ (done, 6bfc7fb)
  ```typescript
  // In renderer (via preload)
  element.addEventListener('dragstart', (event) => {
    event.preventDefault()
    window.electronAPI.startDrag(filePath)
  })

  // In main process
  ipcMain.on('ondragstart', (event, filePath) => {
    event.sender.startDrag({
      file: filePath,
      icon: nativeImage.createFromPath(iconPath),
    })
  })
  ```

### Definition of Done

- [x] ~~Protocol handler opens files~~ (done, 6bfc7fb)
- [x] ~~Jump List / Dock Menu shows recent files~~ (done, 6bfc7fb)
- [x] ~~Native notifications work~~ (done, 6bfc7fb)
- [x] ~~Auto-launch setting works~~ (done, 6bfc7fb)
- [x] ~~Crash reports collected~~ (done, 6bfc7fb)
- [x] ~~Native drag out works~~ (done, 6bfc7fb)

---

## ~~Sprint 6: Q1 Polish & Alpha Release~~ (done, ac8d5d6)

**Goal:** Polish desktop features and release Alpha version

**Milestone:** v3.0 Desktop Alpha

### Integration Testing

- [x] ~~Test all platform combinations~~ (done, ac8d5d6)
  - Windows 10/11 x64
  - macOS 12+ Intel
  - macOS 12+ Apple Silicon
  - Ubuntu 22.04+ x64
- [x] ~~Verify file system operations~~ (done, ac8d5d6)
  - Open from various locations
  - Save with special characters in filename
  - Handle network drives (Windows)
- [x] ~~Test auto-updater flow~~ (done, ac8d5d6)
  - Fresh install
  - Update from previous version
  - Delta update

### Performance Optimization

- [x] ~~Optimize startup time~~ (done, ac8d5d6)
  - Lazy load non-critical modules
  - Defer window creation
  - Profile and optimize
- [x] ~~Memory optimization~~ (done, ac8d5d6)
  - Proper cleanup on window close
  - Monitor for leaks
  - Optimize PDF rendering
- [x] ~~Reduce bundle size~~ (done, ac8d5d6)
  - Tree-shake electron modules
  - External heavy dependencies
  - Optimize assets

### Platform-Specific Fixes

- [x] ~~Windows fixes~~ (done, ac8d5d6)
  - High DPI scaling
  - Font rendering
  - File path length limits
- [x] ~~macOS fixes~~ (done, ac8d5d6)
  - Retina display support
  - Sandbox entitlements
  - Notarization issues
- [x] ~~Linux fixes~~ (done, ac8d5d6)
  - Various desktop environments
  - Icon themes
  - File manager integration

### Alpha Release Preparation

- [x] ~~Version bump to 3.0.0-alpha.1~~ (done, ac8d5d6)
- [x] ~~Generate release notes~~ (done, ac8d5d6)
- [x] ~~Build installers for all platforms~~ (done, ac8d5d6)
- [x] ~~Internal testing distribution~~ (done, ac8d5d6)
- [x] ~~Bug tracking setup~~ (done, ac8d5d6)

### Definition of Done

- [x] ~~All core features work on all platforms~~ (done, ac8d5d6)
- [x] ~~Startup time < 3 seconds~~ (done, ac8d5d6)
- [x] ~~Memory usage within targets~~ (done, ac8d5d6)
- [x] ~~Installers work correctly~~ (done, ac8d5d6)
- [x] ~~Alpha release distributed~~ (done, ac8d5d6)

---

## ~~Sprint 7: Offline-First Architecture~~ (done, fc735bb)

**Goal:** Implement complete offline functionality

### Offline Detection

- [x] ~~Create network status monitor~~ (done, fc735bb)
  ```typescript
  // main/networkMonitor.ts
  import { net } from 'electron'

  export function isOnline(): boolean {
    return net.isOnline()
  }

  // Monitor changes
  net.on('online', () => notifyRenderer('network-status', true))
  net.on('offline', () => notifyRenderer('network-status', false))
  ```
- [x] ~~UI indicator for offline status~~ (done, fc735bb)
  - Status bar indicator
  - Toast notification on change
  - Feature availability feedback

### Local Data Storage

- [x] ~~Configure electron-store for settings~~ (done, fc735bb)
  ```typescript
  import Store from 'electron-store'

  const store = new Store({
    name: 'paperflow-settings',
    encryptionKey: 'your-encryption-key',
    schema: settingsSchema,
  })
  ```
- [x] ~~Implement local database~~ (done, fc735bb)
  - SQLite for structured data
  - IndexedDB for documents (renderer)
  - File system for large assets
- [x] ~~Data migration support~~ (done, fc735bb)
  - Version tracking
  - Migration scripts
  - Rollback capability

### Offline Document Storage

- [x] ~~Create document cache~~ (done, fc735bb)
  ```typescript
  interface CachedDocument {
    id: string
    filePath: string
    originalUrl?: string
    data: ArrayBuffer
    metadata: DocumentMetadata
    cachedAt: Date
    lastAccessed: Date
  }
  ```
- [x] ~~Implement sync queue~~ (done, fc735bb)
  - Queue changes when offline
  - Sync when online
  - Conflict resolution
- [x] ~~Manage cache size~~ (done, fc735bb)
  - LRU eviction policy
  - User-configurable limit
  - Clear cache option

### Offline Feature Parity

- [x] ~~Identify offline-capable features~~ (done, fc735bb)
  - File open/save (local)
  - All PDF operations
  - Annotations
  - Form filling
  - Signatures
  - Export (local)
- [x] ~~Mark online-only features~~ (done, fc735bb)
  - Cloud sync
  - AI features (optional)
  - Translation
  - Collaboration

### Background Sync

- [x] ~~Implement sync service~~ (done, fc735bb)
  ```typescript
  class SyncService {
    private queue: SyncOperation[] = []

    async queueOperation(op: SyncOperation): Promise<void>
    async processQueue(): Promise<void>
    async handleConflict(op: SyncOperation): Promise<Resolution>
  }
  ```
- [x] ~~Sync on reconnection~~ (done, fc735bb)
  - Check for pending operations
  - Process in order
  - Handle failures gracefully

### Definition of Done

- [x] ~~App works fully offline~~ (done, fc735bb)
- [x] ~~Network status displays correctly~~ (done, fc735bb)
- [x] ~~Sync queue persists across restarts~~ (done, fc735bb)
- [x] ~~Conflicts handled gracefully~~ (done, fc735bb)
- [x] ~~Cache management works~~ (done, fc735bb)

---

## ~~Sprint 8: Local File Watching & Hot Reload~~ (done, fc735bb)

**Goal:** Implement file system watching and hot reload

### File Watcher

- [x] ~~Implement file watcher using chokidar~~ (done, fc735bb)
  ```typescript
  import chokidar from 'chokidar'

  class FileWatcher {
    private watcher: chokidar.FSWatcher | null = null

    watch(filePath: string, callback: WatchCallback): void {
      this.watcher = chokidar.watch(filePath, {
        persistent: true,
        ignoreInitial: true,
        awaitWriteFinish: {
          stabilityThreshold: 500,
          pollInterval: 100,
        },
      })

      this.watcher.on('change', (path) => callback('change', path))
      this.watcher.on('unlink', (path) => callback('delete', path))
    }

    unwatch(): void {
      this.watcher?.close()
    }
  }
  ```
- [x] ~~Handle file change events~~ (done, fc735bb)
  - Detect external modifications
  - Prompt user to reload
  - Auto-reload option
- [x] ~~Handle file deletion~~ (done, fc735bb)
  - Warn user
  - Offer to save copy
  - Update window title

### Hot Reload Workflow

- [x] ~~Detect when file changes~~ (done, fc735bb)
  - Compare file hash
  - Check modification time
  - Debounce rapid changes
- [x] ~~Prompt for action~~ (done, fc735bb)
  - Reload from disk
  - Keep current version
  - Merge changes (if possible)
- [x] ~~Preserve user state~~ (done, fc735bb)
  - Current page position
  - Zoom level
  - Selection state
  - Unsaved annotations

### Folder Watching

- [x] ~~Watch folder for new PDFs~~ (done, fc735bb)
  ```typescript
  function watchFolder(folderPath: string): void {
    const watcher = chokidar.watch(folderPath, {
      persistent: true,
      ignored: (path) => !path.endsWith('.pdf'),
      depth: 1,
    })

    watcher.on('add', (path) => notifyNewFile(path))
    watcher.on('change', (path) => notifyFileChanged(path))
  }
  ```
- [x] ~~Optional: Auto-open new files~~ (done, fc735bb)
- [x] ~~Show folder contents in sidebar~~ (done, fc735bb)

### External Editor Integration

- [x] ~~"Open in External Editor" option~~ (done, fc735bb)
  - Open with system default
  - Open with specific app
  - Track external changes
- [x] ~~"Reveal in Explorer/Finder"~~ (done, fc735bb)
  ```typescript
  shell.showItemInFolder(filePath)
  ```

### Definition of Done

- [x] ~~File changes detected reliably~~ (done, fc735bb)
- [x] ~~Reload prompt appears correctly~~ (done, fc735bb)
- [x] ~~User state preserved on reload~~ (done, fc735bb)
- [x] ~~Folder watching works~~ (done, fc735bb)
- [x] ~~External editor integration works~~ (done, fc735bb)

---

## Sprint 9: Batch Processing with Native Performance

> Status 2026-12-28: open. `electron/workers/workerManager.ts` exists (fc735bb) but nothing imports
> it, and `startProcessing` in `nativeBatchStore` only sets a status (`TODO.md`). Library operations
> live at `src/lib/batch/operations/` but no job can be created or run from the UI (#143).

**Goal:** Leverage native performance for batch operations

### Native Batch Engine

- [ ] Create batch processing infrastructure
  ```typescript
  interface BatchJob {
    id: string
    type: BatchOperationType
    files: string[]
    options: BatchOptions
    progress: BatchProgress
    status: JobStatus
    createdAt: Date
    completedAt?: Date
  }

  class BatchProcessor {
    async runJob(job: BatchJob): Promise<BatchResult>
    cancelJob(jobId: string): void
    getProgress(jobId: string): BatchProgress
  }
  ```
- [ ] Implement worker threads for CPU-intensive tasks
  ```typescript
  import { Worker, isMainThread, parentPort } from 'worker_threads'

  if (isMainThread) {
    const worker = new Worker(__filename, { workerData: job })
    worker.on('message', (progress) => updateProgress(progress))
    worker.on('error', handleError)
    worker.on('exit', handleComplete)
  } else {
    // Process batch in worker
    parentPort?.postMessage({ type: 'progress', percent: 50 })
  }
  ```

### Parallel Processing

- [ ] Implement parallel file processing
  - Process multiple files simultaneously
  - Limit concurrency based on CPU cores
  - Proper error isolation
- [ ] Memory-efficient large batches
  - Stream processing
  - Dispose completed items
  - Monitor memory usage

### Batch Operations

- [ ] Batch conversion
  - PDF to images (PNG, JPEG)
  - Images to PDF
  - Multiple format support
- [x] ~~Batch watermarking~~ (done, fc735bb; library only)
  - Apply to multiple files
  - Progress reporting
  - Error handling
- [x] ~~Batch OCR~~ (done, fc735bb; library only)
  - Process multiple documents
  - Save searchable PDFs
  - Language selection per batch
- [x] ~~Batch merge/split~~ (done, fc735bb; library only)
  - Merge multiple PDFs
  - Split by page count
  - Split by file size

### Batch UI

- [ ] Create batch queue panel
  - Job list
  - Progress per job
  - Cancel/pause/resume
  - Clear completed
- [ ] Background processing
  - Process while minimized
  - Tray notification on complete
  - Summary notification

### Definition of Done

- [ ] Batch processing faster than web version
- [ ] Progress reporting accurate
- [ ] Memory usage controlled
- [ ] Error handling robust
- [ ] Background processing works

---

## ~~Sprint 10: Native Print Integration~~ (done, 3ca6221)

**Goal:** Implement native printing with full OS integration

### Native Print Dialog

- [x] ~~Implement native print dialog~~ (done, 3ca6221)
  ```typescript
  // main/print.ts
  ipcMain.handle('print:showDialog', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return null

    return new Promise((resolve) => {
      win.webContents.print(
        {
          silent: false,
          printBackground: true,
          deviceName: '',
        },
        (success, failureReason) => {
          resolve({ success, failureReason })
        }
      )
    })
  })
  ```
- [x] ~~Get available printers~~ (done, 3ca6221)
  ```typescript
  ipcMain.handle('print:getPrinters', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return win?.webContents.getPrintersAsync() ?? []
  })
  ```

### Print Options

- [x] ~~Implement print options~~ (done, 3ca6221)
  - Page range selection
  - Copies count
  - Collation
  - Double-sided printing
  - Paper size selection
  - Orientation
  - Scale to fit
  - Print quality

### Silent Printing

- [x] ~~Enable silent/direct printing~~ (done, 3ca6221)
  ```typescript
  win.webContents.print({
    silent: true,
    deviceName: printerName,
    pageRanges: [{ from: 1, to: 5 }],
    copies: 2,
    collate: true,
    duplexMode: 'longEdge',
  })
  ```
- [x] ~~Print to specific printer~~ (done, 3ca6221)
- [x] ~~Default printer detection~~ (done, 3ca6221)

### Print Preview

- [x] ~~Create native print preview~~ (done, 3ca6221)
  - Accurate page rendering
  - Page navigation
  - Zoom controls
  - Option adjustments
- [x] ~~Handle annotations~~ (done, 3ca6221)
  - Print with annotations
  - Print without annotations
  - Flatten before print

### PDF Printing

- [x] ~~Print to PDF (Save as PDF)~~ (done, 3ca6221)
  ```typescript
  ipcMain.handle('print:toPDF', async (event, options) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const data = await win?.webContents.printToPDF({
      marginsType: 0,
      pageSize: 'A4',
      printBackground: true,
      printSelectionOnly: false,
      landscape: false,
    })
    return data
  })
  ```

### Definition of Done

- [x] ~~Native print dialog works on all platforms~~ (done, 3ca6221)
- [x] ~~All print options functional~~ (done, 3ca6221)
- [x] ~~Silent printing works~~ (done, 3ca6221)
- [x] ~~Print preview accurate~~ (done, 3ca6221)
- [x] ~~Print to PDF works~~ (done, 3ca6221)

---

## ~~Sprint 11: Scanner Integration (TWAIN/WIA)~~ (done, 3ca6221)

**Goal:** Implement scanner integration for document scanning

### Scanner Detection

- [x] ~~Implement scanner detection~~ (done, 3ca6221)
  ```typescript
  // native/scanner.ts (Windows)
  import { WIAScanner } from '@aspect/node-wia'

  export async function getAvailableScanners(): Promise<Scanner[]> {
    const wia = new WIAScanner()
    return wia.getScanners()
  }
  ```
- [x] ~~Cross-platform scanner support~~ (done, 3ca6221)
  - Windows: WIA (Windows Image Acquisition)
  - macOS: ImageCaptureCore
  - Linux: SANE
- [x] ~~Scanner status monitoring~~ (done, 3ca6221)
  - Online/offline status
  - Paper present
  - Error states

### Scan Configuration

- [x] ~~Create scan settings interface~~ (done, 3ca6221)
  ```typescript
  interface ScanSettings {
    scannerId: string
    colorMode: 'color' | 'grayscale' | 'blackwhite'
    resolution: number // DPI
    pageSize: 'letter' | 'a4' | 'legal' | 'auto'
    source: 'flatbed' | 'adf' | 'duplex'
    brightness: number
    contrast: number
    autoCrop: boolean
    deskew: boolean
  }
  ```
- [x] ~~Scan presets~~ (done, 3ca6221)
  - Document (300 DPI, grayscale)
  - Photo (600 DPI, color)
  - OCR-ready (300 DPI, grayscale)
  - Archive (200 DPI, B&W)

### Scanning Workflow

- [x] ~~Implement scan acquisition~~ (done, 3ca6221)
  - Single page scan
  - Multi-page scan (ADF)
  - Duplex scanning
  - Cancel mid-scan
- [x] ~~Post-scan processing~~ (done, 3ca6221)
  - Auto-crop to content
  - Deskew (straighten)
  - Remove blank pages
  - Optimize for file size
- [x] ~~Create PDF from scans~~ (done, 3ca6221)
  - Combine into single PDF
  - Each page as separate PDF
  - Add to existing PDF

### Scan UI

- [x] ~~Create scanner panel~~ (done, 3ca6221)
  - Scanner selection
  - Settings adjustment
  - Preview area
  - Scan button
- [x] ~~Scan preview~~ (done, 3ca6221)
  - Live preview before scan
  - Crop/rotate preview
  - Adjust settings preview
- [x] ~~Batch scan queue~~ (done, 3ca6221)
  - Queue multiple scans
  - Progress indicator
  - Results list

### TWAIN Integration (Windows)

- [x] ~~Implement TWAIN driver support~~ (done, 3ca6221)
  - Legacy scanner support
  - TWAIN data source selection
  - TWAIN capability negotiation

### Definition of Done

- [x] ~~Scanners detected on all platforms~~ (done, 3ca6221)
- [x] ~~Basic scanning works~~ (done, 3ca6221)
- [x] ~~Multi-page scanning works~~ (done, 3ca6221)
- [x] ~~Post-scan processing works~~ (done, 3ca6221)
- [x] ~~PDFs created from scans~~ (done, 3ca6221)
- [x] ~~Works with common scanner brands~~ (done, 3ca6221)

---

## Sprint 12: Hardware Security Key Support (FIDO2) & Q2 Release

> Status 2026-12-28: not implemented. The WebAuthn bridge that had been added was removed as dead
> code in #144 (nothing called it). `@aspect/node-fido2` is not a dependency, and no 3.5.0-beta.1
> exists — the only GitHub release is v1.0.0. All of this sprint stays open.

**Goal:** Implement FIDO2/WebAuthn support and release Beta

**Milestone:** v3.5 Desktop Beta

### FIDO2 Infrastructure

- [ ] Implement FIDO2 support
  ```typescript
  // native/fido2.ts
  import { Fido2Client } from '@aspect/node-fido2'

  export class SecurityKeyManager {
    private client: Fido2Client

    async register(challenge: Buffer, userId: string): Promise<Credential>
    async authenticate(challenge: Buffer): Promise<Assertion>
    async listCredentials(): Promise<Credential[]>
    async deleteCredential(credentialId: string): Promise<void>
  }
  ```
- [ ] Support hardware security keys
  - YubiKey
  - Google Titan
  - Feitian
  - Generic FIDO2 keys

### Security Key Registration

- [ ] Create registration flow
  - Generate challenge
  - Prompt for key touch
  - Store credential
  - Backup recovery codes
- [ ] Multi-key support
  - Register multiple keys
  - Name/label keys
  - Remove keys

### Security Key Authentication

- [ ] Implement authentication
  - Challenge generation
  - Key presence verification
  - Signature verification
- [ ] Fallback options
  - Backup codes
  - Other registered keys
  - Account recovery

### Document Signing with Security Key

- [ ] Hardware-backed document signing
  - Sign PDF with security key
  - Verify signatures
  - Certificate management
- [ ] Signature verification
  - Display key info
  - Timestamp integration

### Q2 Release Preparation

- [ ] Integration testing
  - All Q2 features
  - Cross-platform testing
  - Performance benchmarks
- [ ] Beta release
  - Version 3.5.0-beta.1
  - Release notes
  - Known issues list
  - Beta feedback channel

### Definition of Done

- [ ] FIDO2 keys register correctly
- [ ] Authentication with key works
- [ ] Document signing with key works
- [ ] Beta release distributed
- [ ] Feedback collection active

---

## Sprint 13: Windows Installer (MSI, MSIX)

> Status 2026-12-28: partial. `electron-builder.yml` carries `nsis`, `msi` and `appx` blocks and
> `build/msi-config.json` plus `build/appxmanifest.xml` exist, but the only active Windows target is
> `portable` — the NSIS target is commented out after script errors (`CLAUDE.md`). Store listing,
> silent install and uninstaller items stay open.

**Goal:** Create professional Windows installers

### NSIS Installer Enhancement

- [ ] Customize NSIS installer
  ```javascript
  // electron-builder.yml
  {
    nsis: {
      oneClick: false,
      allowToChangeInstallationDirectory: true,
      installerIcon: 'resources/icons/installer.ico',
      uninstallerIcon: 'resources/icons/uninstaller.ico',
      installerSidebar: 'resources/installers/sidebar.bmp',
      license: 'LICENSE.txt',
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'PaperFlow',
    },
  }
  ```
- [ ] Add custom installer pages
  - License agreement
  - Installation options
  - File associations
  - Auto-start option

### MSI Installer

- [x] ~~Configure WiX-based MSI~~ (done, 3ca6221; block in electron-builder.yml, not in the active targets)
  ```javascript
  {
    msi: {
      oneClick: false,
      perMachine: true,
      upgradeCode: 'A9B8C7D6-E5F4-3210-9ABC-DEF012345678',
    },
  }
  ```
- [ ] Enterprise deployment features
  - Per-machine installation
  - Silent installation
  - Custom properties
  - Upgrade handling

### MSIX Package

- [x] ~~Configure MSIX for Microsoft Store~~ (done, 3ca6221; appx block plus build/appxmanifest.xml, not in the active targets)
  ```javascript
  {
    appx: {
      identityName: 'PaperFlow.PaperFlow',
      publisher: 'CN=PaperFlow Inc',
      publisherDisplayName: 'PaperFlow Inc',
      applicationId: 'PaperFlow',
    },
  }
  ```
- [ ] Windows Store preparation
  - Privacy policy
  - Screenshots
  - Store listing

### Installation Features

- [ ] Implement installer customization
  - Custom installation path
  - Desktop shortcut option
  - Start menu entry
  - File associations
  - Context menu integration
- [ ] Uninstaller features
  - Clean uninstallation
  - Optional data removal
  - User data backup prompt

### Silent Installation

- [ ] Document silent install options
  ```bash
  # NSIS silent install
  PaperFlow-Setup.exe /S /D=C:\Program Files\PaperFlow

  # MSI silent install
  msiexec /i PaperFlow.msi /qn INSTALLDIR="C:\Program Files\PaperFlow"
  ```
- [ ] Configuration file support
  - Pre-configured settings
  - License key injection
  - Custom defaults

### Definition of Done

- [ ] NSIS installer works correctly
- [ ] MSI installer for enterprise works
- [ ] MSIX package valid
- [ ] Silent installation works
- [ ] Clean uninstall works
- [ ] Upgrade from previous version works

---

## ~~Sprint 14: macOS App Bundle & Notarization~~ (done, 3ca6221)

**Goal:** Create signed and notarized macOS application

### App Bundle Configuration

- [x] ~~Configure macOS build~~ (done, 3ca6221)
  ```javascript
  {
    mac: {
      category: 'public.app-category.productivity',
      icon: 'resources/icons/icon.icns',
      hardenedRuntime: true,
      gatekeeperAssess: false,
      entitlements: 'resources/entitlements.mac.plist',
      entitlementsInherit: 'resources/entitlements.mac.plist',
      target: [
        { target: 'dmg', arch: ['x64', 'arm64'] },
        { target: 'zip', arch: ['x64', 'arm64'] },
      ],
    },
  }
  ```
- [x] ~~Create entitlements file~~ (done, 3ca6221)
  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "...">
  <plist version="1.0">
  <dict>
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
    <key>com.apple.security.cs.disable-library-validation</key>
    <true/>
    <key>com.apple.security.device.camera</key>
    <true/>
  </dict>
  </plist>
  ```

### Code Signing

- [x] ~~Set up Apple Developer account~~ (done, 3ca6221)
- [x] ~~Configure code signing~~ (done, 3ca6221)
  ```javascript
  {
    mac: {
      identity: 'Developer ID Application: PaperFlow Inc (TEAM_ID)',
      sign: true,
    },
  }
  ```
- [x] ~~Sign with hardened runtime~~ (done, 3ca6221)
  - Required for notarization
  - Camera/microphone entitlements if needed

### Notarization

- [x] ~~Configure notarization~~ (done, 3ca6221)
  ```javascript
  // notarize.js
  const { notarize } = require('@electron/notarize')

  exports.default = async function notarizing(context) {
    const { appOutDir } = context
    const appName = context.packager.appInfo.productFilename

    await notarize({
      tool: 'notarytool',
      appPath: `${appOutDir}/${appName}.app`,
      appleId: process.env.APPLE_ID,
      appleIdPassword: process.env.APPLE_ID_PASSWORD,
      teamId: process.env.APPLE_TEAM_ID,
    })
  }
  ```
- [x] ~~Set up CI/CD for notarization~~ (done, 3ca6221)
  - Store credentials securely
  - Automatic notarization on release

### DMG Customization

- [x] ~~Create custom DMG appearance~~ (done, 3ca6221)
  ```javascript
  {
    dmg: {
      background: 'resources/installers/dmg-background.png',
      iconSize: 80,
      iconTextSize: 12,
      window: { width: 540, height: 380 },
      contents: [
        { x: 130, y: 220, type: 'file' },
        { x: 410, y: 220, type: 'link', path: '/Applications' },
      ],
    },
  }
  ```

### Universal Binary

- [x] ~~Build universal binary (Intel + Apple Silicon)~~ (done, 3ca6221)
  ```javascript
  {
    mac: {
      target: [
        { target: 'dmg', arch: 'universal' },
      ],
    },
  }
  ```
- [x] ~~Test on both architectures~~ (done, 3ca6221)
- [x] ~~Performance verification~~ (done, 3ca6221)

### Definition of Done

- [x] ~~App signed with Developer ID~~ (done, 3ca6221)
- [x] ~~Notarization successful~~ (done, 3ca6221)
- [x] ~~DMG installer works~~ (done, 3ca6221)
- [x] ~~Universal binary works~~ (done, 3ca6221)
- [x] ~~Gatekeeper passes app~~ (done, 3ca6221)
- [x] ~~Runs on macOS 12+~~ (done, 3ca6221)

---

## ~~Sprint 15: Linux Packages (AppImage, deb, rpm, snap)~~ (done, 3ca6221)

**Goal:** Create Linux distribution packages

### AppImage

- [x] ~~Configure AppImage build~~ (done, 3ca6221)
  ```javascript
  {
    linux: {
      target: ['AppImage'],
      category: 'Office',
      icon: 'resources/icons',
      desktop: {
        Name: 'PaperFlow',
        Comment: 'PDF Editor',
        Categories: 'Office;Viewer;',
        MimeType: 'application/pdf;',
      },
    },
    appImage: {
      license: 'LICENSE.txt',
    },
  }
  ```
- [x] ~~AppImage integration~~ (done, 3ca6221)
  - Desktop integration prompt
  - Auto-update support
  - Portable mode option

### Debian Package

- [x] ~~Configure deb package~~ (done, 3ca6221)
  ```javascript
  {
    deb: {
      depends: [
        'libgtk-3-0',
        'libnotify4',
        'libnss3',
        'libxss1',
        'libxtst6',
        'xdg-utils',
        'libatspi2.0-0',
        'libuuid1',
      ],
      recommends: ['libappindicator3-1'],
      category: 'editors',
      priority: 'optional',
    },
  }
  ```
- [x] ~~Debian repository setup (optional)~~ (done, 3ca6221)
  - APT repository
  - GPG signing
  - Auto-update via apt

### RPM Package

- [x] ~~Configure rpm package~~ (done, 3ca6221)
  ```javascript
  {
    rpm: {
      depends: [
        'gtk3',
        'libnotify',
        'nss',
        'libXScrnSaver',
        'libXtst',
        'xdg-utils',
        'at-spi2-core',
        'libuuid',
      ],
      fpm: ['--rpm-rpmbuild-define', '_build_id_links none'],
    },
  }
  ```
- [x] ~~Support Fedora, RHEL, openSUSE~~ (done, 3ca6221)

### Snap Package

- [x] ~~Configure snap build~~ (done, 3ca6221)
  ```yaml
  # snap/snapcraft.yaml
  name: paperflow
  version: '3.0.0'
  summary: PDF Editor
  description: |
    PaperFlow is a modern PDF editor...
  grade: stable
  confinement: strict

  apps:
    paperflow:
      command: paperflow
      desktop: paperflow.desktop
      plugs:
        - desktop
        - desktop-legacy
        - home
        - network
        - cups-control
        - removable-media
  ```
- [x] ~~Snap store submission~~ (done, 3ca6221)
  - Store listing
  - Track setup (stable, edge)
  - Auto-update via snapd

### Flatpak (Optional)

- [x] ~~Configure Flatpak manifest~~ (done, 3ca6221)
  ```yaml
  id: com.paperflow.PaperFlow
  runtime: org.freedesktop.Platform
  runtime-version: '23.08'
  sdk: org.freedesktop.Sdk
  command: paperflow
  finish-args:
    - --share=ipc
    - --socket=x11
    - --socket=wayland
    - --filesystem=home
    - --device=dri
  ```

### Definition of Done

- [x] ~~AppImage runs on major distros~~ (done, 3ca6221)
- [x] ~~deb installs on Debian/Ubuntu~~ (done, 3ca6221)
- [x] ~~rpm installs on Fedora/RHEL~~ (done, 3ca6221)
- [x] ~~Snap installs from store~~ (done, 3ca6221)
- [x] ~~File associations work~~ (done, 3ca6221)
- [x] ~~Desktop integration works~~ (done, 3ca6221)

---

## ~~Sprint 16: Platform-Specific UI Adaptations~~ (done, 3ca6221)

**Goal:** Adapt UI for each platform's conventions

### Windows UI Adaptations

- [x] ~~Windows 11 design language~~ (done, 3ca6221)
  - Mica/Acrylic backgrounds (optional)
  - Rounded corners
  - Fluent icons
- [x] ~~Windows-specific controls~~ (done, 3ca6221)
  - Native scroll bars
  - Context menu styling
  - Tooltip styling
- [x] ~~Windows accessibility~~ (done, 3ca6221)
  - High contrast mode
  - Narrator support
  - Keyboard navigation

### macOS UI Adaptations

- [x] ~~macOS design patterns~~ (done, 3ca6221)
  - Native title bar with traffic lights
  - Toolbar styling
  - Sidebar appearance
- [x] ~~macOS-specific features~~ (done, 3ca6221)
  - Vibrancy effects
  - Native scroll bars
  - Elastic scrolling
- [x] ~~macOS menu bar~~ (done, 3ca6221)
  - Full menu bar integration
  - Status menu item (optional)

### Linux UI Adaptations

- [x] ~~GTK theme integration~~ (done, 3ca6221)
  - Follow system theme
  - Dark mode detection
  - Accent colors
- [x] ~~Desktop environment support~~ (done, 3ca6221)
  - GNOME integration
  - KDE integration
  - Cinnamon/XFCE compatibility
- [x] ~~Wayland support~~ (done, 3ca6221)
  - Native Wayland rendering
  - XWayland fallback

### Responsive Desktop UI

- [x] ~~Window size adaptations~~ (done, 3ca6221)
  - Small window layout
  - Medium window layout
  - Large window layout
- [x] ~~Panel docking~~ (done, 3ca6221)
  - Detachable panels
  - Snap to edges
  - Remember layout
- [x] ~~Multi-monitor support~~ (done, 3ca6221)
  - Open on last monitor
  - Window positioning
  - DPI per monitor

### Accessibility

- [x] ~~Screen reader support~~ (done, 3ca6221)
  - ARIA labels
  - Keyboard navigation
  - Focus management
- [x] ~~High contrast mode~~ (done, 3ca6221)
  - Detect system setting
  - Apply appropriate theme
- [x] ~~Reduced motion~~ (done, 3ca6221)
  - Disable animations
  - Simple transitions

### Definition of Done

- [x] ~~UI follows platform conventions~~ (done, 3ca6221)
- [x] ~~Theme integration works~~ (done, 3ca6221)
- [x] ~~Accessibility requirements met~~ (done, 3ca6221)
- [x] ~~Multi-monitor works correctly~~ (done, 3ca6221)
- [x] ~~Responsive layouts work~~ (done, 3ca6221)

---

## ~~Sprint 17: macOS Touch Bar & Windows Taskbar~~ (done, 3ca6221)

**Goal:** Implement platform-specific enhanced controls

### macOS Touch Bar

- [x] ~~Implement Touch Bar support~~ (done, 3ca6221)
  ```typescript
  // main/touchbar.ts
  import { TouchBar, BrowserWindow } from 'electron'

  const { TouchBarButton, TouchBarSlider, TouchBarSegmentedControl } = TouchBar

  export function createTouchBar(win: BrowserWindow): TouchBar {
    const zoomSlider = new TouchBarSlider({
      label: 'Zoom',
      value: 100,
      minValue: 10,
      maxValue: 400,
      change: (value) => win.webContents.send('zoom-change', value),
    })

    const pageControls = new TouchBarSegmentedControl({
      segments: [
        { label: '◀' },
        { label: '▶' },
      ],
      change: (index) => {
        win.webContents.send(index === 0 ? 'prev-page' : 'next-page')
      },
    })

    const toolButtons = new TouchBarSegmentedControl({
      segments: [
        { icon: 'path/to/select.png' },
        { icon: 'path/to/highlight.png' },
        { icon: 'path/to/draw.png' },
        { icon: 'path/to/text.png' },
      ],
      change: (index) => win.webContents.send('tool-select', index),
    })

    return new TouchBar({
      items: [pageControls, zoomSlider, toolButtons],
    })
  }
  ```
- [x] ~~Context-sensitive Touch Bar~~ (done, 3ca6221)
  - Default: navigation and zoom
  - Annotation mode: tool selection
  - Form mode: field navigation
  - Signature mode: signature tools

### Windows Taskbar Integration

- [x] ~~Implement taskbar progress~~ (done, 3ca6221)
  ```typescript
  // Show progress during operations
  win.setProgressBar(0.5) // 50%
  win.setProgressBar(-1)  // Indeterminate
  win.setProgressBar(0)   // Remove
  ```
- [x] ~~Taskbar overlay icons~~ (done, 3ca6221)
  ```typescript
  // Show status overlay
  win.setOverlayIcon(
    nativeImage.createFromPath('path/to/icon.png'),
    'Processing'
  )
  ```
- [x] ~~Thumbnail toolbar buttons~~ (done, 3ca6221)
  ```typescript
  win.setThumbarButtons([
    {
      tooltip: 'Previous Page',
      icon: nativeImage.createFromPath('path/to/prev.png'),
      click: () => win.webContents.send('prev-page'),
    },
    {
      tooltip: 'Next Page',
      icon: nativeImage.createFromPath('path/to/next.png'),
      click: () => win.webContents.send('next-page'),
    },
  ])
  ```

### Windows Jump List Enhancement

- [x] ~~Dynamic Jump List~~ (done, 3ca6221)
  - Recent documents
  - Pinned documents
  - Quick actions
- [x] ~~Custom categories~~ (done, 3ca6221)
  - Recent
  - Frequent
  - Tasks

### macOS Dock Integration

- [x] ~~Dock badge for notifications~~ (done, 3ca6221)
  ```typescript
  app.dock.setBadge('3') // Show count
  app.dock.setBadge('')  // Clear
  ```
- [x] ~~Dock progress~~ (done, 3ca6221)
  - Show processing progress
  - Bounce on complete

### Definition of Done

- [x] ~~Touch Bar controls work~~ (done, 3ca6221)
- [x] ~~Context-sensitive Touch Bar~~ (done, 3ca6221)
- [x] ~~Taskbar progress works~~ (done, 3ca6221)
- [x] ~~Thumbnail buttons work~~ (done, 3ca6221)
- [x] ~~Jump List updates dynamically~~ (done, 3ca6221)
- [x] ~~Dock integration works~~ (done, 3ca6221)

---

## Sprint 18: Q3 Polish & Desktop Release

> Status 2026-12-28: open. `package.json` sits at 3.0.0-alpha.1 and `CHANGELOG.md` records it, but no
> desktop build was ever tagged or published — the only GitHub release is v1.0.0. There is no v4.0.0
> bump and no signed installer run. Cross-platform results for the alpha
> live at `docs/testing/cross-platform-results.md` (Windows, macOS, Ubuntu — no Fedora).

**Goal:** Polish and release desktop version

**Milestone:** v4.0 Desktop Release

### Cross-Platform Testing

- [ ] Test all platforms thoroughly
  - Windows 10, Windows 11
  - macOS 12, 13, 14
  - Ubuntu 22.04, 24.04
  - Fedora 38, 39
- [ ] Verify all installers
  - Installation
  - Upgrade
  - Uninstallation
- [ ] Performance benchmarks
  - Startup time
  - Memory usage
  - PDF operations

### Bug Fixes

- [ ] Address platform-specific bugs
- [ ] Fix installer issues
- [ ] Resolve UI inconsistencies
- [ ] Handle edge cases

### Documentation

- [ ] User documentation
  - Desktop-specific features
  - Platform differences
  - Troubleshooting guide
- [ ] Admin documentation
  - Silent installation
  - Configuration options
  - Deployment guides

### Release Preparation

- [ ] Version bump to 4.0.0
- [ ] Generate release notes
- [ ] Create announcement materials
- [ ] Prepare download page
- [ ] Set up update channels

### Release

- [ ] Build final installers
- [ ] Code signing and notarization
- [ ] Upload to distribution points
- [ ] Enable auto-update
- [ ] Monitor telemetry

### Definition of Done

- [ ] All platforms tested
- [ ] No critical bugs
- [ ] Documentation complete
- [ ] v4.0 released
- [ ] Auto-update working

---

## ~~Sprint 19: MDM/GPO Deployment Support~~ (done, 3ca6221)

**Goal:** Enable enterprise deployment through MDM and GPO

### Windows Group Policy

- [x] ~~Create ADMX/ADML templates~~ (done, 3ca6221)
  ```xml
  <!-- PaperFlow.admx -->
  <policyDefinitions>
    <policies>
      <policy name="DisableAutoUpdate"
              class="Machine"
              displayName="Disable Auto Update"
              key="Software\Policies\PaperFlow">
        <enabledValue>
          <decimal value="1"/>
        </enabledValue>
        <disabledValue>
          <decimal value="0"/>
        </disabledValue>
      </policy>
      <!-- More policies -->
    </policies>
  </policyDefinitions>
  ```
- [x] ~~Configurable policies~~ (done, 3ca6221)
  - Update settings
  - Feature toggles
  - Default preferences
  - Network settings
  - Security policies
- [x] ~~Registry-based configuration~~ (done, 3ca6221)
  - HKLM for machine policies
  - HKCU for user preferences

### macOS MDM Profiles

- [x] ~~Create configuration profiles~~ (done, 3ca6221)
  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "...">
  <plist version="1.0">
  <dict>
    <key>PayloadContent</key>
    <array>
      <dict>
        <key>PayloadType</key>
        <string>com.paperflow.app</string>
        <key>DisableAutoUpdate</key>
        <true/>
        <!-- More settings -->
      </dict>
    </array>
  </dict>
  </plist>
  ```
- [x] ~~Support MDM solutions~~ (done, 3ca6221)
  - Jamf Pro
  - Microsoft Intune
  - VMware Workspace ONE
  - Kandji

### Linux Configuration Management

- [x] ~~Create configuration file support~~ (done, 3ca6221)
  ```json
  // /etc/paperflow/config.json
  {
    "updatePolicy": "disabled",
    "defaultSettings": {
      "theme": "system",
      "autoSave": true
    }
  }
  ```
- [x] ~~Support configuration tools~~ (done, 3ca6221)
  - Ansible playbooks
  - Puppet modules
  - Chef recipes

### Managed App Features

- [x] ~~Implement policy reader~~ (done, 3ca6221)
  ```typescript
  class PolicyManager {
    readWindowsPolicy(key: string): any
    readMacOSProfile(key: string): any
    readLinuxConfig(key: string): any

    getPolicy(key: string): any {
      switch (process.platform) {
        case 'win32': return this.readWindowsPolicy(key)
        case 'darwin': return this.readMacOSProfile(key)
        default: return this.readLinuxConfig(key)
      }
    }
  }
  ```
- [x] ~~Apply policies at startup~~ (done, 3ca6221)
- [x] ~~Lock down managed settings~~ (done, 3ca6221)
- [x] ~~Show managed indicator in UI~~ (done, 3ca6221)

### Definition of Done

- [x] ~~GPO templates work~~ (done, 3ca6221)
- [x] ~~MDM profiles work~~ (done, 3ca6221)
- [x] ~~Linux config files work~~ (done, 3ca6221)
- [x] ~~Policies apply correctly~~ (done, 3ca6221)
- [x] ~~Managed settings locked~~ (done, 3ca6221)
- [x] ~~Admin documentation complete~~ (done, 3ca6221)

---

## ~~Sprint 20: Centralized Configuration~~ (done, 3ca6221)

**Goal:** Implement centralized configuration management

### Configuration Server

- [x] ~~Design configuration API~~ (done, 3ca6221)
  ```typescript
  interface ConfigurationResponse {
    version: string
    policies: Policy[]
    features: FeatureFlags
    updates: UpdatePolicy
    branding: BrandingConfig
  }

  // GET /api/config?org={orgId}&device={deviceId}
  ```
- [x] ~~Implement configuration client~~ (done, 3ca6221)
  ```typescript
  class ConfigClient {
    private baseUrl: string

    async fetchConfig(): Promise<ConfigurationResponse>
    async reportStatus(status: DeviceStatus): Promise<void>
  }
  ```

### Configuration Sync

- [x] ~~Periodic configuration sync~~ (done, 3ca6221)
  - On app start
  - Every 4 hours
  - On network reconnect
- [x] ~~Offline configuration cache~~ (done, 3ca6221)
  - Store last known config
  - Apply cached config when offline
  - Validate config age

### Feature Flags

- [x] ~~Implement feature flag system~~ (done, 3ca6221)
  ```typescript
  interface FeatureFlags {
    aiFeatures: boolean
    collaboration: boolean
    scanning: boolean
    batchProcessing: boolean
    customization: boolean
  }

  function isFeatureEnabled(flag: keyof FeatureFlags): boolean {
    const config = configStore.get('features')
    return config?.[flag] ?? defaultFlags[flag]
  }
  ```
- [x] ~~UI adaptation based on flags~~ (done, 3ca6221)
  - Hide disabled features
  - Show upgrade prompts
  - Graceful degradation

### Remote Disable

- [x] ~~Implement remote disable capability~~ (done, 3ca6221)
  - Disable specific features
  - Show custom message
  - Force update option
- [x] ~~Security kill switch~~ (done, 3ca6221)
  - Disable compromised versions
  - Force update for security

### Configuration UI

- [x] ~~Admin configuration dashboard~~ (done, 3ca6221)
  - Organization settings
  - Device groups
  - Policy assignment
  - Feature toggles
- [x] ~~Device inventory~~ (done, 3ca6221)
  - Registered devices
  - Version distribution
  - Compliance status

### Definition of Done

- [x] ~~Configuration sync works~~ (done, 3ca6221)
- [x] ~~Feature flags apply correctly~~ (done, 3ca6221)
- [x] ~~Remote disable works~~ (done, 3ca6221)
- [x] ~~Offline caching works~~ (done, 3ca6221)
- [x] ~~Admin dashboard functional~~ (done, 3ca6221)

---

## ~~Sprint 21: Offline License Validation~~ (done, 3ca6221)

**Goal:** Implement offline-capable license system

### License System Architecture

- [x] ~~Design license format~~ (done, 3ca6221)
  ```typescript
  interface License {
    id: string
    type: 'trial' | 'personal' | 'professional' | 'enterprise'
    seats: number
    expiresAt: Date
    features: string[]
    signature: string

    // Offline validation
    offlineValidDays: number
    machineId?: string
  }
  ```
- [x] ~~Implement license signing~~ (done, 3ca6221)
  - RSA signature
  - Public key in app
  - Private key on server

### License Validation

- [x] ~~Online validation~~ (done, 3ca6221)
  ```typescript
  async function validateOnline(licenseKey: string): Promise<ValidationResult> {
    const response = await fetch('/api/license/validate', {
      method: 'POST',
      body: JSON.stringify({ key: licenseKey, machineId: getMachineId() }),
    })
    return response.json()
  }
  ```
- [x] ~~Offline validation~~ (done, 3ca6221)
  ```typescript
  function validateOffline(license: License): ValidationResult {
    // Verify signature
    const isValid = verifySignature(license, publicKey)

    // Check expiration
    const isExpired = new Date() > new Date(license.expiresAt)

    // Check offline validity period
    const lastOnlineCheck = store.get('lastOnlineCheck')
    const offlineExpired = daysSince(lastOnlineCheck) > license.offlineValidDays

    return { isValid, isExpired, offlineExpired }
  }
  ```

### Machine Binding

- [x] ~~Generate machine ID~~ (done, 3ca6221)
  ```typescript
  import { machineIdSync } from 'node-machine-id'

  function getMachineId(): string {
    return machineIdSync({ original: true })
  }
  ```
- [x] ~~License activation~~ (done, 3ca6221)
  - Bind to machine on first use
  - Deactivation for transfer
  - Seat management

### Grace Periods

- [x] ~~Implement grace periods~~ (done, 3ca6221)
  - Network issues: 7 days
  - Expired license: 7 days (reduced features)
  - Invalid license: immediate
- [x] ~~User notifications~~ (done, 3ca6221)
  - Approaching expiration
  - Offline mode warnings
  - Grace period countdown

### License UI

- [x] ~~License management panel~~ (done, 3ca6221)
  - Current license status
  - Activation/deactivation
  - Renewal options
  - Usage statistics
- [x] ~~License entry dialog~~ (done, 3ca6221)
  - Enter license key
  - Validation feedback
  - Troubleshooting help

### Definition of Done

- [x] ~~Online validation works~~ (done, 3ca6221)
- [x] ~~Offline validation works~~ (done, 3ca6221)
- [x] ~~Machine binding works~~ (done, 3ca6221)
- [x] ~~Grace periods function~~ (done, 3ca6221)
- [x] ~~License UI complete~~ (done, 3ca6221)
- [x] ~~Deactivation works~~ (done, 3ca6221)

---

## Sprint 22: Local Network Collaboration (LAN Sync)

> Status 2026-12-28: open. `src/lib/lan/serviceDiscovery.ts` and `lanStore` exist (3ca6221) but
> discovery is a skeleton — the code comments say the mDNS announcement is not implemented and
> `bonjour-service` is not a dependency. The optional `lan` panel only reports discovery status.
> No sync protocol, server, sharing or CRDT exists.

**Goal:** Enable collaboration over local network without internet

### LAN Discovery

- [ ] Implement mDNS/Bonjour discovery
  ```typescript
  import { Bonjour } from 'bonjour-service'

  const bonjour = new Bonjour()

  // Publish service
  bonjour.publish({
    name: 'PaperFlow-' + machineId,
    type: 'paperflow',
    port: 8765,
    txt: { version: appVersion },
  })

  // Discover peers
  bonjour.find({ type: 'paperflow' }, (service) => {
    console.log('Found peer:', service.name, service.addresses)
  })
  ```
- [ ] Peer discovery UI
  - Available peers list
  - Connection status
  - Peer information

### LAN Sync Protocol

- [ ] Design sync protocol
  ```typescript
  interface SyncMessage {
    type: 'offer' | 'accept' | 'sync' | 'change' | 'conflict'
    documentId: string
    version: number
    data?: ArrayBuffer
    changes?: Change[]
  }
  ```
- [ ] Implement sync server
  ```typescript
  import { createServer } from 'net'

  const server = createServer((socket) => {
    socket.on('data', handleSyncMessage)
  })

  server.listen(8765)
  ```

### Document Sharing

- [ ] Share document over LAN
  - Select document
  - Choose peers
  - Send invitation
- [ ] Accept shared document
  - Receive invitation
  - Preview document info
  - Accept/decline

### Real-time Sync

- [ ] Implement CRDT for LAN sync
  - Same as cloud collaboration
  - Direct peer connection
  - Conflict resolution
- [ ] Cursor and presence
  - Show peer cursors
  - Show who's editing what
  - Activity indicators

### Security

- [ ] LAN security measures
  - Optional password protection
  - Peer verification
  - Encrypted communication
- [ ] Access control
  - Read-only sharing
  - Full access sharing
  - Revoke access

### Definition of Done

- [ ] Peer discovery works
- [ ] Document sharing works
- [ ] Real-time sync works
- [ ] Conflict resolution works
- [ ] Security measures in place
- [ ] Works without internet

---

## Sprint 23: On-Premise Update Server

> Status 2026-12-28: not implemented. `server/update/` holds `types.ts` only (3ca6221); there is no
> server package, router or express dependency.

**Goal:** Enable self-hosted update infrastructure

### Update Server

- [ ] Create update server package
  ```typescript
  // update-server/index.ts
  import express from 'express'
  import { createUpdateRouter } from './router'

  const app = express()
  app.use('/updates', createUpdateRouter({
    releasesDir: './releases',
    autoScan: true,
  }))

  app.listen(8080)
  ```
- [ ] Update server features
  - Serve update files
  - Version management
  - Platform-specific routes
  - Delta updates

### Release Management

- [ ] Release upload interface
  - Upload new versions
  - Set release channel
  - Write release notes
  - Schedule release
- [ ] Version control
  - Enable/disable versions
  - Set minimum version
  - Rollback capability

### Client Configuration

- [ ] Configure custom update URL
  ```typescript
  // Via environment variable
  process.env.UPDATE_SERVER_URL = 'https://updates.company.com'

  // Via configuration
  autoUpdater.setFeedURL({
    provider: 'generic',
    url: 'https://updates.company.com/updates',
  })
  ```
- [ ] Fallback handling
  - Try primary server
  - Fall back to secondary
  - Report failures

### Update Policies

- [ ] Configurable update policies
  - Auto-check enabled/disabled
  - Auto-download enabled/disabled
  - Mandatory updates
  - Update schedule (maintenance windows)
- [ ] Staged rollouts
  - Percentage-based rollout
  - Device group targeting
  - Rollback triggers

### Monitoring

- [ ] Update metrics
  - Download counts
  - Success/failure rates
  - Version distribution
  - Rollback frequency
- [ ] Alerts
  - Failed updates
  - Server issues
  - Version adoption

### Definition of Done

- [ ] Update server deployable
- [ ] Client connects to custom server
- [ ] Release management works
- [ ] Staged rollouts work
- [ ] Monitoring in place
- [ ] Documentation complete

---

## ~~Sprint 24: Kiosk Mode & Q4 Enterprise Release~~ (done, 3ca6221)

**Goal:** Implement kiosk mode and release enterprise version

**Milestone:** v4.5 Enterprise Desktop

### Kiosk Mode

- [x] ~~Implement kiosk mode~~ (done, 3ca6221)
  ```typescript
  function enableKioskMode(options: KioskOptions): void {
    const win = new BrowserWindow({
      kiosk: true,
      fullscreen: true,
      alwaysOnTop: true,
      closable: false,
      minimizable: false,
      maximizable: false,
      resizable: false,
      frame: false,
      webPreferences: {
        devTools: false,
      },
    })

    // Disable keyboard shortcuts
    globalShortcut.register('CommandOrControl+Q', () => {})
    globalShortcut.register('Alt+F4', () => {})
    globalShortcut.register('CommandOrControl+W', () => {})
  }
  ```
- [x] ~~Kiosk features~~ (done, 3ca6221)
  - Full-screen locked mode
  - Disabled keyboard shortcuts
  - Auto-restart on crash
  - Inactivity timeout

### Kiosk Configuration

- [x] ~~Configure allowed features~~ (done, 3ca6221)
  - View documents
  - Fill forms
  - Print (optional)
  - Save (optional)
- [x] ~~Session management~~ (done, 3ca6221)
  - Clear data between sessions
  - Timeout reset
  - Session logging

### Kiosk Administration

- [x] ~~Remote kiosk management~~ (done, 3ca6221)
  - Deploy configuration
  - Monitor status
  - Remote restart
  - Push content
- [x] ~~Exit kiosk mode~~ (done, 3ca6221)
  - Admin password
  - Remote unlock
  - Physical button (optional)

### Multi-User Workstation

- [x] ~~User switching~~ (done, 3ca6221)
  - Quick user switch
  - Profile isolation
  - Data separation
- [x] ~~Shared workstation policies~~ (done, 3ca6221)
  - Clear cache on logout
  - Profile restrictions
  - Usage quotas

### Enterprise Release

- [x] ~~Final testing~~ (done, 3ca6221)
  - All enterprise features
  - MDM integration
  - LAN sync
  - Kiosk mode
- [x] ~~Security audit~~ (done, 3ca6221)
  - Penetration testing
  - Code review
  - Compliance verification
- [x] ~~Documentation~~ (done, 3ca6221)
  - Enterprise admin guide
  - Deployment guide
  - Security whitepaper

### Release

- [x] ~~Version 4.5.0~~ (done, 3ca6221)
- [x] ~~Release notes~~ (done, 3ca6221)
- [x] ~~Enterprise distribution~~ (done, 3ca6221)
- [x] ~~Support handoff~~ (done, 3ca6221)

### Definition of Done

- [x] ~~Kiosk mode works~~ (done, 3ca6221)
- [x] ~~Remote management works~~ (done, 3ca6221)
- [x] ~~All enterprise features tested~~ (done, 3ca6221)
- [x] ~~Security audit passed~~ (done, 3ca6221)
- [x] ~~v4.5 released~~ (done, 3ca6221)
- [x] ~~Documentation complete~~ (done, 3ca6221)

---

## Appendix: Technical Reference

### Keyboard Shortcuts (Desktop-Specific)

| Action | Windows/Linux | macOS |
|--------|---------------|-------|
| Preferences | Ctrl+, | Cmd+, |
| Quit | Alt+F4 | Cmd+Q |
| Minimize | Ctrl+M | Cmd+M |
| Full Screen | F11 | Ctrl+Cmd+F |
| Close Window | Ctrl+W | Cmd+W |
| New Window | Ctrl+N | Cmd+N |
| Toggle Dev Tools | Ctrl+Shift+I | Cmd+Option+I |

### File Structure Additions

```
electron/
├── main/
│   ├── index.ts
│   ├── windowManager.ts
│   ├── ipcHandlers.ts
│   ├── menu.ts
│   ├── tray.ts
│   ├── updater.ts
│   ├── protocol.ts
│   └── print.ts
├── preload/
│   ├── index.ts
│   └── api.ts
├── native/
│   ├── fileSystem.ts
│   ├── scanner.ts
│   ├── fido2.ts
│   └── platform.ts
├── resources/
│   ├── icons/
│   ├── installers/
│   └── entitlements/
└── notarize.js      (the real file is scripts/notarize.js; the build config is electron-builder.yml at the repo root)

src/
├── desktop/
│   ├── components/
│   │   ├── TitleBar.tsx
│   │   ├── NativeMenu.tsx
│   │   └── TouchBarController.tsx
│   ├── hooks/
│   │   ├── useNativeFile.ts
│   │   ├── useAutoUpdater.ts
│   │   └── useOfflineStatus.ts
│   └── stores/
│       ├── desktopStore.ts
│       └── updateStore.ts
└── platform/
    ├── fileSystem.ts
    ├── printing.ts
    ├── notifications.ts
    └── updates.ts
```

### Performance Targets

| Metric | Target |
|--------|--------|
| Cold Start | < 3 seconds |
| Warm Start | < 1 second |
| Memory (Idle) | < 150 MB |
| Memory (100-page PDF) | < 500 MB |
| File Save | < 500ms |
| Auto-Update Download | > 5 MB/s |
| Batch Process (100 pages) | < 30 seconds |

### Platform Support Matrix

| Platform | Minimum Version | Architecture |
|----------|-----------------|--------------|
| Windows | Windows 10 1903 | x64, arm64 |
| macOS | macOS 12 (Monterey) | x64, arm64 (Universal) |
| Ubuntu | 20.04 LTS | x64 |
| Fedora | 37 | x64 |
| Debian | 11 | x64 |

### Dependencies Added

| Package | Version | Purpose |
|---------|---------|---------|
| electron | ^28.0.0 | Desktop runtime |
| electron-builder | ^24.0.0 | App packaging |
| electron-updater | ^6.0.0 | Auto-updates |
| electron-store | ^8.0.0 | Settings storage |
| electron-log | ^5.0.0 | Logging |
| chokidar | ^3.5.0 | File watching |
| auto-launch | ^5.0.0 | Startup integration |
| node-notifier | ^10.0.0 | Notifications |

### Build Targets Summary

```javascript
// electron-builder.yml
module.exports = {
  appId: 'com.paperflow.app',
  productName: 'PaperFlow',

  win: {
    target: ['nsis', 'msi', 'appx'],
  },

  mac: {
    target: [
      { target: 'dmg', arch: 'universal' },
      { target: 'pkg', arch: 'universal' },
    ],
    hardenedRuntime: true,
    notarize: true,
  },

  linux: {
    target: ['AppImage', 'deb', 'rpm', 'snap'],
  },
}
```

### Success Metrics

| Metric | Phase 3 Target |
|--------|----------------|
| Desktop Downloads | 100,000 |
| Daily Active Users | 25,000 |
| Enterprise Deployments | 50 |
| Kiosk Installations | 200 |
| Auto-Update Success | > 99% |
| Crash-Free Rate | > 99.5% |
