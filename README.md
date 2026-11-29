# ChatApp — React Native Mobile Chat Application

---

> [!IMPORTANT]
> ## ⚠️ IMPORTANT — Read Before Running the App on Your Phone
>
> This is a **client-server application**. The Android APK is the **frontend only**.
> The backend and database must be running separately on your computer.
> The phone and computer **must be on the same Wi-Fi network**.
>
> ### Step 1 — Start the Backend on Your Computer
>
> Open a terminal and run:
>
> ```bash
> cd Mobile_Application/server
> npm install
> npm run dev
> ```
>
> Wait until you see:
>
> ```
> Backend server listening on port 3001
> Local:   http://localhost:3001
> Network: http://<YOUR-LAN-IP>:3001   ← note this IP
> ```
>
> ### Step 2 — Note Your Network IP and Port
>
> The line that says `Network: http://X.X.X.X:3001` shows your **LAN IP**.
> Example: `http://10.28.144.159:3001`
>
> This is the URL you will enter in the app.
>
> ### Step 3 — Connect the App to the Backend
>
> 1. Install the APK on your Android phone ([Download APK](https://expo.dev/artifacts/eas/UYba_IdNAPJfc5dTxQofihKcyugk-Fq7QZkZpLrfHas.apk))
> 2. Open the app — on the Login screen tap **"tap to configure"** (or the warning banner)
> 3. Enter your Network URL from Step 2, e.g. `http://10.28.144.159:3001`
> 4. Tap **Test Connection** — it should turn 🟢 green
> 5. Tap **Save / Done**
>
> ### Step 4 — Sign In
>
> Use any of the pre-seeded demo accounts:
>
> | Username | Password |
> |---|---|
> | `rahul` | `password123` |
> | `priya` | `password123` |
> | `sneha` | `password123` |
>
> ### Requirements
>
> - ✅ Backend must be running on your computer (`npm run dev` in `server/`)
> - ✅ Phone and computer must be on the **same Wi-Fi network**
> - ✅ App must be configured with the correct `Network:` IP shown in the terminal
> - ✅ Node.js 20+ must be installed on your computer

---

A full-stack real-time mobile chat application built with **React Native (Expo SDK 52)**, **Node.js + Express**, **WebSockets (`ws`)**, and **SQLite (`node:sqlite`)**.

- **GitHub Repository:** [AmanRajSharma001/Mobile_Application](https://github.com/AmanRajSharma001/Mobile_Application)
- **EAS Build Page:** [Build a52e821a (@amanr001/chatapp)](https://expo.dev/accounts/amanr001/projects/chatapp/builds/a52e821a-f428-45c1-8b38-e69799748e91)
- **Latest Android APK Download:** [Download APK](https://expo.dev/artifacts/eas/UYba_IdNAPJfc5dTxQofihKcyugk-Fq7QZkZpLrfHas.apk)

---

## 1. Project Overview and Purpose

ChatApp is an end-to-end mobile messaging application designed around a client-server architecture:
- A native Android/iOS mobile client built with React Native and Expo Router-free React Navigation 7.
- A stateful Node.js REST + WebSocket backend persisting users, conversations, messages, statuses, preferences, block lists, push tokens, and uploaded media in SQLite and local disk storage.
- Offline resilience via `AsyncStorage` caching, per-conversation draft persistence, encrypted JWT storage via `expo-secure-store`, network recovery via `@react-native-community/netinfo`, and foreground/background lifecycle management via React Native `AppState`.

---

## 2. Complete Feature List

- **Authentication & Security:** User registration, login, password update, 30-day JWT authentication, automatic 401 session-expiry logout, encrypted token storage in `expo-secure-store`.
- **Real-Time Messaging:** Instant 1:1 chat over WebSockets with REST fallback on ACK timeout, typing indicators, live online/offline presence, delivery & read receipts, message reactions persisted in SQLite, duplicate prevention via `client_msg_id`, and failed-message retry.
- **Media Sharing:** Camera capture and photo library selection via `expo-image-picker` with permission rationale handling, image preview + optional caption modal before sending, multipart server upload via `multer`, and full-screen image viewer.
- **Status Updates:** Create, view, and delete color-themed status stories backed by `/api/statuses` and SQLite, real-time WebSocket broadcast (`status:new`), and direct "Reply in Chat".
- **Chat Management:** Pin, mute, archive, search, filter unread, delete conversations, and resume last opened conversation.
- **User Discovery & Contacts:** Search registered users by name, username, or phone; inspect profiles; block/unblock users (blocks prevent messaging and hide from search).
- **Privacy Controls:** Configure `last_seen_visibility` (`everyone`, `contacts`, `nobody`), online indicator toggle, and read receipts toggle — enforced server-side across REST and WebSocket events.
- **Push Notifications:** Expo Push API integration, push token registration & refresh, 4 Android notification channels (`sound` × `vibration` combinations), active-chat alert suppression, and foreground/cold-start deep linking to the target conversation.
- **Offline & Connectivity Awareness:** Live backend `/api/health` connection check on Login and Settings, offline banners (`NetInfo` + WebSocket state), cached chats/messages/statuses fallback, and runtime Server URL configuration.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Mobile Framework | React Native `0.76.7` + Expo `~52.0.0` |
| Navigation | React Navigation 7 (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`) |
| Device & Storage APIs | `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-image-picker`, `expo-notifications`, `expo-device`, `@react-native-community/netinfo`, `expo-build-properties` |
| Backend Server | Node.js 20+ (ES Modules), Express `4.21.2`, `ws` `8.18.0`, `multer` `2.5.0`, `cors` |
| Auth & Crypto | `jsonwebtoken` `9.0.2`, `bcryptjs` `2.4.3` |
| Database | SQLite (`node:sqlite` `DatabaseSync`) stored at `server/chat.db` |
| Build Service | Expo Application Services (EAS Build) |

---

## 4. Frontend Architecture and Folder Structure

```
Mobile_Application/
├── App.js                          # Root providers, AppState, NetInfo & notification deep-link listeners
├── app.json                        # Expo & Android manifest config (usesCleartextTraffic, permissions, EAS ID)
├── eas.json                        # EAS build profiles (development, preview APK, production AAB)
├── index.js                        # App entry point
├── package.json                    # Frontend dependencies and npm scripts
├── .env.example                    # Frontend environment variable template
└── src/
    ├── components/
    │   ├── chat/                   # ChatItem.jsx, SwipeableChatItem.jsx
    │   └── common/                 # Avatar, Badge, Button, Card, Divider, EmptyState,
    │                               # ErrorBanner, IconButton, Input, LoadingIndicator,
    │                               # ScreenContainer, SearchBar
    ├── config/api.js               # Dynamic backend HTTP/WS URLs, resolveMediaUrl, runtime override
    ├── context/AuthContext.js      # Auth session, login/register/logout, 401 handler, synced settings
    ├── data/                       # Legacy seed JSON files (retained only for reset helpers; not used in UI)
    ├── navigation/
    │   ├── AppNavigator.jsx        # Auth-gated Stack Navigator (14 registered screens)
    │   ├── TabNavigator.jsx        # Bottom tabs (Chats, Status, Contacts, Settings) + live unread badge
    │   └── navigationRef.js        # Imperative nav ref + notification deep-link queue
    ├── screens/
    │   ├── LoginScreen.jsx         # Login, live backend health pill, Server URL modal + test button
    │   ├── RegisterScreen.jsx      # Account registration
    │   ├── ChatListScreen.jsx      # Conversations FlatList, filters, swipe actions, resume last chat
    │   ├── IndividualChatScreen.jsx# Real-time messages FlatList, media preview/send, reactions, retries
    │   ├── StatusScreen.jsx        # Server-backed status stories, create/view/delete, reply in chat
    │   ├── ContactsScreen.jsx      # Registered user directory + search
    │   ├── NewChatModal.jsx        # Modal user picker creating real backend conversations
    │   ├── UserProfileScreen.jsx   # Partner profile details + block contact
    │   ├── EditProfileScreen.jsx   # Update name/phone/about & upload avatar photo
    │   ├── SettingsScreen.jsx      # Settings hub, server URL test/apply, muted chats, password change
    │   ├── NotificationSettingsScreen.jsx # OS permission status, sound/vibration/preview toggles
    │   ├── PrivacySettingsScreen.jsx      # Last-seen visibility, online status, read receipts
    │   ├── ArchivedChatsScreen.jsx # Archived conversations FlatList
    │   └── BlockedUsersScreen.jsx  # Blocked contacts FlatList + unblock
    ├── services/
    │   ├── apiService.js           # Fetch wrapper with Bearer JWT, multipart uploads, 401 interception
    │   ├── mediaService.js         # Camera & gallery permission rationale, pickers, fallback prompts
    │   ├── notificationService.js  # Expo push token registration, 4 Android channels, local fallback test
    │   ├── secureStorageService.js # Encrypted token storage in SecureStore (+ AsyncStorage migration)
    │   ├── socketService.js        # WebSocket lifecycle, active chat tracking, exponential backoff
    │   └── storageService.js       # AsyncStorage JSON cache (chats, messages, statuses, drafts, prefs)
    └── theme/                      # Light/dark color palettes synced with user_settings.dark_mode
```

---

## 5. Backend Architecture and Folder Structure

```
server/
├── package.json                    # Backend scripts (start, dev, test) and dependencies
├── .env.example                    # Backend environment variable template
├── chat.db                         # SQLite database file (created automatically at runtime, gitignored)
├── uploads/                        # Persistent uploaded images served at /uploads/* (gitignored)
├── src/
│   ├── server.js                   # Express app, middleware, route mounting, HTTP/WS server on 0.0.0.0:3001
│   ├── db.js                       # DatabaseSync init, table creation, safe migrations, initial seed
│   ├── websocket.js                # WS auth, presence broadcast, typing, dedup send, read receipts, reactions
│   ├── middleware/auth.js          # JWT signing & Bearer authentication middleware
│   ├── routes/
│   │   ├── authRoutes.js           # POST /register, POST /login, GET /me, POST /logout, PUT /password
│   │   ├── userRoutes.js           # GET /search, GET|PUT /profile, POST /push-token, GET|PUT /settings, block/unblock
│   │   ├── chatRoutes.js           # GET|POST /chats, GET /:id, messages, read, meta, delete, reaction
│   │   ├── mediaRoutes.js          # POST /api/media/upload (multer), POST /api/media/upload-base64
│   │   └── statusRoutes.js         # GET /api/statuses, POST /api/statuses, DELETE /api/statuses/:id
│   ├── services/notificationService.js # Expo Push API client + channel & privacy rules
│   └── utils/privacy.js            # Last-seen/online/read-receipt masking & contact relationship check
└── tests/
    └── test-backend.js             # End-to-end REST, SQLite, multer, privacy & dual-WebSocket test suite
```

---

## 6. Database Architecture and Schema Overview

The backend uses SQLite (`server/chat.db`) via Node's built-in `node:sqlite` (`DatabaseSync`) with foreign keys enabled (`PRAGMA foreign_keys = ON`).

| Table | Key Columns | Purpose |
|---|---|---|
| `users` | `id`, `username` (UNIQUE), `password_hash`, `name`, `phone`, `about`, `avatar`, `avatar_url`, `avatar_color`, `online`, `last_seen`, `push_token`, `created_at` | User accounts, profile info, live presence, push token |
| `conversations` | `id`, `participant1_id`, `participant2_id`, `created_at`, `updated_at` (`UNIQUE(p1, p2)`) | Canonical 1:1 conversation records |
| `messages` | `id`, `conversation_id`, `sender_id`, `recipient_id`, `text`, `media_url`, `media_type`, `client_msg_id`, `reaction`, `time`, `status`, `created_at` | Persistent messages, media URLs, reactions & delivery states; unique index on `(conversation_id, sender_id, client_msg_id)` |
| `user_chat_meta` | `user_id`, `conversation_id`, `is_pinned`, `is_muted`, `is_archived`, `is_deleted` | Per-user conversation state |
| `user_settings` | `user_id`, `dark_mode`, `notifications_enabled`, `sound_enabled`, `vibration_enabled`, `preview_enabled`, `last_seen_visibility`, `online_visibility`, `read_receipts_enabled` | Synced user notification, theme & privacy settings |
| `blocked_users` | `user_id`, `blocked_id`, `created_at` | Bidirectional message enforcement & search filtering |
| `statuses` | `id`, `user_id`, `content`, `bg_color`, `created_at` | User status updates |

---

## 7. How Frontend, Backend, and Database Communicate

1. **HTTP REST (`src/services/apiService.js` → Express routes → SQLite):** Handles auth, user search, profile updates, settings sync, chat creation, history fetching, chat metadata, statuses, reactions, and `multipart/form-data` media uploads. Every request attaches `Authorization: Bearer <token>` read from `expo-secure-store`.
2. **Real-Time WebSocket (`src/services/socketService.js` ↔ `/ws` → SQLite):** Authenticates via `?token=...`, broadcasts online presence (`presence`), typing (`typing`), instant messages (`message:send` / `message:ack` / `message:receive`), read receipts (`message:read`), reactions (`message:reaction`), and status updates (`status:new`).
3. **REST Fallback & Deduplication:** If a WebSocket `message:ack` does not return within 6 seconds, `IndividualChatScreen` automatically retries via `POST /api/chats/:id/messages` with the same `clientMsgId`. Both WebSocket and REST check `(conversation_id, sender_id, client_msg_id)` to prevent duplicate inserts.
4. **Local Cache:** Fetched chats, messages, and statuses are cached in `AsyncStorage` per `user.id` so the UI remains browsable offline.

---

## 8. Prerequisites and Required Software

- **Node.js** `20.x` or later (required for built-in `node:sqlite`)
- **npm** `9.x` or later
- **Git**
- **Expo Go** on Android/iOS (for development) or an Android device (for APK installation)
- **Android Studio Emulator** (optional, for local emulator runs)
- **EAS CLI** (`npm install -g eas-cli`) — optional, only needed to build new APKs

---

## 9. Repository Cloning Instructions

```bash
git clone https://github.com/AmanRajSharma001/Mobile_Application.git
cd Mobile_Application
```

---

## 10. Frontend Installation and Setup

Run from the repository root (`Mobile_Application/`):

```bash
npm install
```

---

## 11. Backend Installation and Setup

Run from the `server/` folder:

```bash
cd server
npm install
```

---

## 12. Environment Variable Configuration

Both the root `.env` and `server/.env` are **optional** for local development because defaults exist, and `.env` files are excluded from Git via `.gitignore` (never commit real secrets). Template files are included:

- Root template: `.env.example`
  - `EXPO_PUBLIC_API_URL` (optional) — pre-configures the backend URL at bundle time (e.g., `http://192.168.1.5:3001` or `https://your-backend.example.com`). If omitted, the mobile app lets you enter and test the Server URL directly in the UI.
- Server template: `server/.env.example`
  - `PORT` (default: `3001`) — HTTP & WebSocket port.
  - `JWT_SECRET` — secret string used to sign JWT tokens (override with a strong random value in production).

To configure locally:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

---

## 13. Database Creation, Connection, and Migration

- **Automatic Creation:** Running the backend (`npm start` in `server/`) automatically creates `server/chat.db` via `server/src/db.js`. No external database service or separate CLI migration tool is needed.
- **Safe Migrations:** New columns (`users.avatar_url`, `messages.media_url`, `messages.media_type`, `messages.client_msg_id`, `messages.reaction`) are applied non-destructively via `ensureColumn()` on startup, preserving all existing data.
- **Initial Seed:** If `users` is empty on first boot, `seedInitialData()` populates starter accounts and conversations; if `statuses` is empty, `seedInitialStatuses()` adds initial stories.
- **Preserving Data:** Do not delete `server/chat.db` unless you explicitly intend to wipe all saved data.

---

## 14. How to Start the Backend Locally

Open **Terminal 1** in `server/`:

```bash
cd server
npm start
```

Available scripts in `server/package.json`:
- `npm start` — runs `node src/server.js` (binds `0.0.0.0:3001`)
- `npm run dev` — runs `node --watch src/server.js`
- `npm test` — runs `node tests/test-backend.js`

When started, the backend prints both localhost and LAN IP addresses:

```
Backend server listening on port 3001
Local: http://localhost:3001
Network: http://192.168.x.x:3001
```

Verify health from your machine:

```bash
curl http://localhost:3001/api/health
```

---

## 15. How to Start the Mobile Application Using Expo

With the backend running in Terminal 1, open **Terminal 2** in the project root (`Mobile_Application/`):

```bash
npm start
# or
npx expo start
```

Available scripts in root `package.json`:
- `npm start` (`expo start`)
- `npm run android` (`expo start --android`)
- `npm run ios` (`expo start --ios`)
- `npm run web` (`expo start --web`)

---

## 16. Connecting a Physical Android Device to the Local Backend

> **Important:** Inside a physical Android device or installed APK, `http://localhost:3001` refers to the **phone itself**, and `http://10.0.2.2:3001` works **only on an Android Emulator**. Neither points to your computer on a physical phone.

To connect a physical phone to your local backend:
1. Ensure your computer and Android phone are on the **same Wi-Fi network**.
2. Start the backend (`cd server && npm start`) and copy the `Network: http://192.168.x.x:3001` URL printed in the terminal (or run `ifconfig` on Mac/Linux / `ipconfig` on Windows).
3. Ensure firewall settings allow incoming TCP traffic on port `3001`.
4. Open ChatApp (Expo Go or the installed APK) → on the Login screen, tap **"Configure Server URL"** (or the status pill at the top) → enter `http://192.168.x.x:3001` → tap **Test Connection** → tap **Save**.
5. Cleartext HTTP/WS traffic (`http://` and `ws://`) is enabled for local LAN development via `expo-build-properties` (`usesCleartextTraffic: true`) in `app.json`.

For **Android Emulator**, `http://10.0.2.2:3001` is automatically selected by default.

---

## 17. Configuring Production API and WebSocket URLs

When hosting the backend on a public server (Render, Railway, Fly.io, VPS, or an `ngrok` tunnel):
1. Set `JWT_SECRET` and `PORT` environment variables on your host.
2. **Runtime configuration:** Enter `https://your-backend-domain.com` in the app's **Configure Server URL** modal (Login screen or Settings → Backend Server URL). `src/config/api.js` automatically converts `https://` to `wss://` for WebSockets (`wss://your-backend-domain.com/ws`).
3. **Build-time configuration (recommended for distribution):** Before running `eas build`, set `EXPO_PUBLIC_API_URL=https://your-backend-domain.com` in your EAS environment or root `.env` so the APK points to your production server by default without manual entry.

---

## 18. Authentication and Account Setup

- **Create a new account:** Tap **"Create one"** on the Login screen (`RegisterScreen.jsx`) to register a new user stored in `server/chat.db` with a `bcrypt` password hash.
- **Demo accounts:** Freshly seeded databases also include starter accounts (`aman`, `priya`, `rahul`, `sneha`, `vikram`) defined in `server/src/db.js`, along with one-tap demo buttons on `LoginScreen.jsx` for quick two-device testing.
- **Session persistence:** After login, the JWT token is stored encrypted via `expo-secure-store` and automatically validated via `GET /api/auth/me` on app restart.

---

## 19. Push Notification Setup and Configuration

- On login, `notificationService.registerForPushNotificationsAsync()` creates 4 Android notification channels (`chat-messages`, `chat-messages-silent`, `chat-messages-quiet`, `chat-messages-muted`), requests `POST_NOTIFICATIONS` permission, fetches an `ExponentPushToken[...]` on physical devices, and registers it via `POST /api/users/push-token`.
- When sending a message (via WebSocket or REST), the backend checks whether the recipient is actively viewing that conversation (`activeChats`), respects `notifications_enabled`, `sound_enabled`, `vibration_enabled`, `preview_enabled`, and per-chat `is_muted`, and sends the payload via `https://exp.host/--/api/v2/push/send`.
- **Foreground & Cold-Start Deep Linking:** Tapping a notification navigates directly to `IndividualChat` using `navigationRef.js` and `Notifications.getLastNotificationResponseAsync()`.

---

## 20. Camera / Gallery and Media-Sharing Setup

- Permissions (`CAMERA`, `READ_MEDIA_IMAGES`, `READ_EXTERNAL_STORAGE`) and OS rationale text are configured in `app.json` under `expo-image-picker`.
- In `IndividualChatScreen` (`📎` / `📷`) and `EditProfileScreen`, `mediaService.js` checks permissions, shows an explanation dialog before requesting, handles denied/revoked states with **Open Device Settings** (`Linking.openSettings()`), and offers gallery fallback if camera hardware is unavailable.
- Selected/captured images open in an interactive preview modal (cancel, retake, optional caption) before uploading via `POST /api/media/upload` (`multer` saves the file to `server/uploads/`) and dispatching a persistent `/uploads/...` URL accessible to both participants.

---

## 21. Testing Messaging Using Two Different User Accounts

1. Start the backend (`cd server && npm start`).
2. Install the APK (or open Expo Go) on **Device A** and **Device B** (or one physical device + one emulator), and point both to the same backend URL.
3. On **Device A**, sign in as **Account 1** (e.g., `aman` or register `userA`).
4. On **Device B**, sign in as **Account 2** (e.g., `priya` or register `userB`).
5. Start or open the chat between them and verify:
   - Real-time text & image messages appear immediately on the other device.
   - Typing indicator (`typing...`) shows in the header while the partner types.
   - Delivery ticks progress `sending` → `sent` (✓) → `delivered` (✓✓) → `read` (blue ✓✓).
   - Message reactions sync live and persist after app restart.
   - Closing/minimizing **Device B** triggers a push notification on incoming messages; tapping it opens that conversation.

---

## 22. Testing Instructions and Verified Test Results

Run the automated backend, database, media, privacy, status, and dual-client WebSocket integration suite:

```bash
cd server
npm test
```

Latest verified test output (18/18 integration checks passed):

```
PASS: Health check verified
PASS: Expired/invalid JWT returns 401
PASS: Dual-user login verified
PASS: Registration & password change verified
PASS: User search & field schema verified
PASS: Push token registration verified
PASS: Multipart media upload and static serving verified
PASS: Conversation lookup/creation verified (id=1)
PASS: Two authenticated WebSocket clients connected
PASS: Real-time typing indicator verified
PASS: Real-time messaging, delivery ack, and duplicate prevention verified
PASS: Media message persistence and real-time broadcast verified
PASS: Real-time read receipt verified
PASS: Read receipt privacy enforcement verified
PASS: Chat pin/mute/archive meta persistence verified
PASS: User block/unblock and message prevention verified
PASS: Message reaction persistence and real-time broadcast verified
PASS: Status CRUD, DB persistence, and real-time broadcast verified

ALL BACKEND AND REAL-TIME INTEGRATION TESTS PASSED!
```

Additionally, the Android production JavaScript bundle was verified cleanly:

```bash
npx expo export --platform android
# Android Bundled index.js (988 modules) cleanly into Hermes bytecode (.hbc)
```

---

## 23. Android APK Build Instructions Using EAS

Build configuration is stored in `eas.json` (`preview` builds an installable `.apk`, `production` builds an `.app-bundle`).

```bash
# 1. Authenticate with Expo
npx eas-cli login

# 2. Optional: configure EXPO_PUBLIC_API_URL if pointing to a deployed server

# 3. Build the Android APK
npx eas-cli build --platform android --profile preview
```

---

## 24. Latest Verified Android APK Download

- **Build Profile:** `preview` (`android.buildType: "apk"`)
- **Build Status:** `FINISHED`
- **Git Commit Built:** `58f4c1ca15017657d846a6b88b2f6a8b1d4db734`
- **EAS Build Page:** https://expo.dev/accounts/amanr001/projects/chatapp/builds/a52e821a-f428-45c1-8b38-e69799748e91
- **Direct `.apk` Download Link:** https://expo.dev/artifacts/eas/UYba_IdNAPJfc5dTxQofihKcyugk-Fq7QZkZpLrfHas.apk

**To install on Android:**
1. Download the `.apk` from the direct link above on your Android device.
2. Allow **Install unknown apps** if prompted by Android.
3. Install **ChatApp**, open it, and ensure your backend is running and configured via **Configure Server URL** on the Login screen (for local Wi-Fi testing, use your laptop's LAN IP `http://<LAN-IP>:3001`).

---

## 25. Known Limitations and Pending Features

- **Backend Hosting:** No permanent cloud server has been provisioned in this project; the backend (`server/`) runs locally (or via a user-deployed host such as Railway/Render/ngrok). Until deployed publicly, the installed APK requires your computer running `npm start` on the same Wi-Fi network (or via `ngrok http 3001`).
- **On-Device Manual Testing Pending:** While all 18 backend/database/WebSocket integration checks and Android bundle compilation passed, interactive APK runtime testing on a physical Android handset (two-device live push notification delivery via Expo servers with FCM credentials, camera hardware capture, and OS background kill/cold-start deep link tap) could not be executed inside this development environment because no physical Android device or `adb` emulator was attached.
- **Media & Push Limits:** Uploaded files are stored locally under `server/uploads/` rather than external object storage (S3/Cloudinary). Remote Expo push notifications require an `ExponentPushToken` generated on a physical Android device (emulators without Play Services/device token support cannot receive remote Expo pushes, though notification settings, channels, and local test alerts still work).
- **Audio/Video Calls:** Not implemented (chat focuses on text, image sharing, reactions, and status stories).
