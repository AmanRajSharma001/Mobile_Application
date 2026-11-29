# ChatApp — React Native Mobile Chat Application

A full-featured real-time chat application built with **React Native + Expo** (frontend) and **Node.js + SQLite** (backend).

> **GitHub:** [AmanRajSharma001/Mobile_Application](https://github.com/AmanRajSharma001/Mobile_Application)  
> **EAS Build Dashboard:** [expo.dev/accounts/amanr001/projects/chatapp](https://expo.dev/accounts/amanr001/projects/chatapp)

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Clone the Repository](#clone-the-repository)
4. [Backend Setup](#backend-setup)
5. [Frontend Setup](#frontend-setup)
6. [Environment Variables](#environment-variables)
7. [Running on Android Emulator](#running-on-android-emulator)
8. [Running on Physical Android Device](#running-on-physical-android-device)
9. [Installing the Pre-built APK](#installing-the-pre-built-apk)
10. [Running Backend Tests](#running-backend-tests)
11. [Building a New APK](#building-a-new-apk)
12. [Backend Deployment (Public Access)](#backend-deployment-public-access)
13. [Project Structure](#project-structure)
14. [Rubric Coverage](#rubric-coverage)

---

## Architecture Overview

```
📱 Mobile App (React Native)          💻 Backend Server (Node.js)
┌─────────────────────────┐           ┌──────────────────────────┐
│  Expo APK / Dev Client  │  HTTP REST│  Express API             │
│  - Chat UI              │◄─────────►│  - Auth routes           │
│  - Camera / Gallery     │  WebSocket│  - Chat routes           │
│  - Push Notifications   │◄─────────►│  - Media upload          │
│  - Offline cache        │           │  - WebSocket server      │
└─────────────────────────┘           │  SQLite Database         │
                                      │  (server/chat.db)        │
                                      └──────────────────────────┘
```

**Key points:**
- The APK contains only the **frontend** (React Native UI).
- The **backend + database** run separately (your laptop or a cloud server).
- Both must be running and reachable from the same network for the app to work.

---

## Prerequisites

| Tool | Minimum Version | Install |
|---|---|---|
| Node.js | 20.x or later | https://nodejs.org |
| npm | 9.x or later | Included with Node.js |
| Expo CLI | Latest | `npm install -g expo-cli` |
| EAS CLI | Latest | `npm install -g eas-cli` |
| Git | Any | https://git-scm.com |
| Android Studio | Latest | For emulator only |
| Expo Go app | Latest | Play Store (physical device) |

---

## Clone the Repository

```bash
git clone https://github.com/AmanRajSharma001/Mobile_Application.git
cd Mobile_Application
```

---

## Backend Setup

The backend is a Node.js + Express server with a SQLite database. The database is created automatically on first run — no migration commands needed.

### 1. Install backend dependencies

```bash
cd server
npm install
```

### 2. Start the backend server

```bash
npm start
```

You will see output like:

```
Backend server listening on port 3001
Local:   http://localhost:3001
Network: http://192.168.1.5:3001   ← use this IP in the mobile app
```

> **The `Network:` IP** is what you enter in the mobile app's server configuration screen when running on a physical device or emulator.

### 3. Verify the backend is running

```bash
curl http://localhost:3001/api/health
# Expected: {"status":"ok","service":"ChatApp Mobile API","time":"..."}
```

### Database

- **Location:** `server/chat.db` (auto-created on first `npm start`)
- **Type:** SQLite — no installation required
- **Schema:** Applied automatically via `CREATE TABLE IF NOT EXISTS` on startup
- **Columns added later:** Handled via `ensureColumn()` migration — safe to run on existing databases
- **Reset database:** Delete `server/chat.db` and restart the server

> `server/chat.db` is listed in `.gitignore` and will not be committed to the repository.

---

## Frontend Setup

### 1. Install frontend dependencies

```bash
# From the project root (Mobile_Application/)
npm install
```

### 2. Start the Expo development server

```bash
npx expo start
```

This opens the Expo Dev Tools in your terminal. From here:
- Press `a` to open on Android emulator
- Scan the QR code with the **Expo Go** app on a physical device

---

## Environment Variables

### Backend — optional overrides

The backend works with **zero configuration** out of the box. You can optionally override:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Port the server listens on |
| `JWT_SECRET` | `chatapp_jwt_secret_dev_key_2026` | JWT signing secret |

Create `server/.env` to override (optional):

```bash
# server/.env
PORT=3001
JWT_SECRET=your_strong_secret_here
```

> **For production**, always set a strong `JWT_SECRET`.

### Frontend — optional override

| Variable | Default | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | Auto-detected | Force a specific backend URL |

Create `.env` in the project root to override (optional):

```bash
# .env  (project root)
EXPO_PUBLIC_API_URL=http://192.168.1.5:3001
```

> Without this variable, the app shows a **"Configure Server"** prompt on the Login screen where you can enter the URL at runtime.

---

## Running on Android Emulator

### Prerequisites
- Android Studio installed with an AVD (Android Virtual Device) configured
- AVD must be running before you start

### Steps

```bash
# Terminal 1 — Start backend
cd server
npm start

# Terminal 2 — Start Expo (project root)
npx expo start
# Press 'a' to launch on the connected Android emulator
```

The emulator connects to the backend using `http://10.0.2.2:3001` by default (Android emulator's alias for the host machine's localhost). **No manual configuration needed.**

---

## Running on Physical Android Device

### Prerequisites
- Android device on the **same Wi-Fi network** as your laptop
- **Expo Go** app installed from the Play Store

### Steps

**Step 1 — Start the backend**
```bash
cd server
npm start
# Note the "Network: http://192.168.x.x:3001" line in the output
```

**Step 2 — Start Expo**
```bash
# Project root
npx expo start
```

**Step 3 — Open in Expo Go**
- Open the **Expo Go** app on your phone
- Scan the QR code shown in the terminal

**Step 4 — Configure server URL in the app**
1. On the Login screen, tap **"Configure Server"**
2. Enter your laptop's Network IP from Step 1:
   ```
   http://192.168.x.x:3001
   ```
3. Tap **Save** — the app will verify the connection

> Find your laptop's IP manually: run `ifconfig | grep "inet "` (Mac/Linux) or `ipconfig` (Windows) and use the `192.168.x.x` address.

---

## Installing the Pre-built APK

A pre-built APK is available from the EAS Build dashboard — no development environment needed.

### Download

👉 **[Download APK](https://expo.dev/accounts/amanr001/projects/chatapp/builds/c450c0c9-60f3-4e8b-b216-d23afa343d22)**

Click **"Download build artifact"** on the build page.

### Install on Android

1. Transfer the `.apk` file to your Android device (USB, Google Drive, WhatsApp, etc.)
2. On the device, open the `.apk` file from the Files app
3. If prompted, enable **"Install from unknown sources"**:
   - Settings → Security → Install unknown apps → Allow for your file manager
4. Tap **Install**
5. Open **ChatApp** from your home screen

### Connect to backend

The installed APK requires a running backend. Options:

**Option A — Local network** *(same Wi-Fi)*
```bash
cd server && npm start
# Then configure http://192.168.x.x:3001 in the app
```

**Option B — Public access with ngrok** *(any network)*
```bash
# Install ngrok: https://ngrok.com/download
ngrok http 3001
# Use the https://xxxx.ngrok.io URL in the app
```

---

## Running Backend Tests

The test suite runs a full end-to-end integration test against an in-memory server instance.

```bash
cd server
npm test
```

Expected output — all 16 tests must pass:

```
PASS: Health check verified
PASS: Expired/invalid JWT returns 401
PASS: Dual-user login verified
PASS: Registration & password change verified
PASS: User search & field schema verified
PASS: Push token registration verified
PASS: Multipart media upload and static serving verified
PASS: Conversation lookup/creation verified
PASS: Two authenticated WebSocket clients connected
PASS: Real-time typing indicator verified
PASS: Real-time messaging, delivery ack, and duplicate prevention verified
PASS: Media message persistence and real-time broadcast verified
PASS: Real-time read receipt verified
PASS: Read receipt privacy enforcement verified
PASS: Chat pin/mute/archive meta persistence verified
PASS: User block/unblock and message prevention verified

ALL BACKEND AND REAL-TIME INTEGRATION TESTS PASSED!
```

---

## Building a New APK

Requires an Expo account. The project is linked to `@amanr001/chatapp`.

```bash
# Install EAS CLI (if not installed)
npm install -g eas-cli

# Log in
eas login

# Build APK (preview profile)
eas build --platform android --profile preview
```

Build profiles are defined in `eas.json`:

| Profile | Output | Use case |
|---|---|---|
| `preview` | `.apk` | Direct install on device |
| `production` | `.app-bundle` | Google Play Store |

---

## Backend Deployment (Public Access)

To make the backend accessible from anywhere (not just local network):

### Option 1 — ngrok (temporary, for demos)

```bash
# Install: https://ngrok.com/download
ngrok http 3001
# Outputs: https://abc123.ngrok.io
```

Enter the ngrok URL in the app's Configure Server screen.

### Option 2 — Railway (permanent, free tier)

```bash
# Install Railway CLI
npm install -g @railway/cli

railway login
cd server
railway init
railway up
# Get your public URL from the Railway dashboard
```

Set environment variables on Railway:
```
PORT=3001
JWT_SECRET=your_strong_secret
```

### Option 3 — Render.com

1. Push `server/` as a separate repo or connect the monorepo
2. Set **Build Command:** `npm install`
3. Set **Start Command:** `npm start`
4. Set environment variables: `PORT`, `JWT_SECRET`

---

## Project Structure

```
Mobile_Application/
├── App.js                          # Root: AppState + NetInfo + notification listeners
├── app.json                        # Expo config (Android package, permissions, plugins)
├── eas.json                        # EAS build profiles (preview APK, production AAB)
├── index.js                        # Expo entry point
├── package.json                    # Frontend dependencies
├── assets/                         # App icons and splash images
│
├── src/
│   ├── components/
│   │   ├── common/                 # Reusable UI: Avatar, Button, Badge, Card,
│   │   │                           # Divider, EmptyState, ErrorBanner, IconButton,
│   │   │                           # Input, LoadingIndicator, ScreenContainer, SearchBar
│   │   └── chat/                   # ChatItem, SwipeableChatItem
│   ├── config/
│   │   └── api.js                  # Base URL, server config, resolveMediaUrl
│   ├── context/
│   │   └── AuthContext.js          # Auth state, session management, 401 auto-logout
│   ├── data/
│   │   ├── initialChats.json       # Empty seed stubs
│   │   ├── initialContacts.json
│   │   └── initialStatuses.json
│   ├── navigation/
│   │   ├── AppNavigator.jsx        # Root stack (auth gating, all screen registration)
│   │   ├── TabNavigator.jsx        # Bottom tabs (Chats, Contacts, Status, Settings)
│   │   ├── navigationRef.js        # Imperative nav ref + notification deep link queue
│   │   └── index.js
│   ├── screens/
│   │   ├── LoginScreen.jsx         # Login + server configure modal
│   │   ├── RegisterScreen.jsx      # Registration
│   │   ├── ChatListScreen.jsx      # Conversation list with offline fallback
│   │   ├── IndividualChatScreen.jsx# Real-time chat, media, typing, retries
│   │   ├── ContactsScreen.jsx      # User search + new conversation
│   │   ├── NewChatModal.jsx        # Modal for starting a new chat
│   │   ├── UserProfileScreen.jsx   # View another user's profile
│   │   ├── EditProfileScreen.jsx   # Edit own profile + avatar photo
│   │   ├── SettingsScreen.jsx      # App settings hub
│   │   ├── NotificationSettingsScreen.jsx  # Sound/vibration/preview toggles
│   │   ├── PrivacySettingsScreen.jsx       # Last-seen, online, read receipts
│   │   ├── ArchivedChatsScreen.jsx # Archived conversations
│   │   ├── BlockedUsersScreen.jsx  # Manage blocked users
│   │   └── StatusScreen.jsx        # Status viewer
│   ├── services/
│   │   ├── apiService.js           # HTTP client (auth headers, timeout, 401 handler)
│   │   ├── mediaService.js         # Permission flows, gallery picker, camera capture
│   │   ├── notificationService.js  # Expo notifications client wrapper
│   │   ├── secureStorageService.js # SecureStore + AsyncStorage migration
│   │   ├── socketService.js        # WebSocket client, reconnect, deduplication
│   │   └── storageService.js       # AsyncStorage CRUD (cache, drafts, prefs)
│   └── theme/
│       ├── colors.js               # Light + dark colour tokens
│       ├── ThemeContext.js         # Theme provider + useTheme hook
│       └── index.js
│
└── server/
    ├── package.json                # Backend dependencies + scripts
    ├── chat.db                     # SQLite database (auto-created, gitignored)
    ├── uploads/                    # Uploaded media files (gitignored)
    ├── src/
    │   ├── server.js               # Express app entry point (port 3001)
    │   ├── db.js                   # DB init, schema, ensureColumn migrations
    │   ├── websocket.js            # WS server: presence, typing, messaging, dedup
    │   ├── middleware/
    │   │   └── auth.js             # JWT verify middleware + token generator
    │   ├── routes/
    │   │   ├── authRoutes.js       # POST /api/auth/login|register, PUT /password
    │   │   ├── chatRoutes.js       # GET|POST /api/chats, messages, read, meta
    │   │   ├── mediaRoutes.js      # POST /api/media/upload|upload-base64
    │   │   └── userRoutes.js       # Profile, settings, search, block, push-token
    │   ├── services/
    │   │   └── notificationService.js  # Expo Push API + Android channel selection
    │   └── utils/
    │       └── privacy.js          # Visibility masks, contacts relationship check
    └── tests/
        └── test-backend.js         # 16 E2E integration tests (node tests/test-backend.js)
```

---

## Rubric Coverage

### Criterion 1 — Mobile Fundamentals & Native UI ✅
- All layouts: `View` | All text: `Text` | All images: `Image`
- All tappable elements: `Pressable` or `TouchableOpacity`
- All inputs: `TextInput` | Zero HTML elements
- `AppState` listener: foreground reconnect, background notification lift, state preserved

### Criterion 2 — Screen Architecture & Navigation ✅
- 14 screens, React Navigation 7 (Stack + Bottom Tabs)
- `route.params` for data passing | `navigationRef` for notification deep links
- `BackHandler` for Android hardware back | Modal presentation

### Criterion 3 — Data Layer ✅
- Full REST API integration (16 endpoints) with loading/error/success states
- `FlatList` for all scrollable lists
- `AsyncStorage` for cache, drafts, preferences | `expo-secure-store` for JWT token

### Criterion 4 — Real-Time UX & Message Lifecycle ✅
- Aligned chat bubbles, `KeyboardAvoidingView`, auto-scroll
- Message states: sending → sent → delivered → read → failed (with retry)
- WebSocket: typing indicators, presence, read receipts, reconnect with backoff

### Criterion 5 — Device Hardware, Permissions & Media ✅
- `expo-image-picker`: gallery + camera with permission rationale
- Denied → `Linking.openSettings()` | Preview modal before send
- Server upload via `multer`, persistent URL stored in DB

### Criterion 6 — Notifications & App-State Awareness ✅
- Expo Push API, 4 Android notification channels (sound × vibration)
- `NetInfo` auto-reconnect | Deep link from notification tap (foreground + cold start)
- Offline banners, error states, 401 auto-logout
