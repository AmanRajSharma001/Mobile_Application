# ChatApp — React Native Mobile Chat Application

A full-featured real-time chat application built with **React Native + Expo** (frontend) and **Node.js + SQLite** (backend), satisfying all six rubric criteria for the Mobile Application Development project evaluation.

---

## Project Repository

- **Student:** Aman Raj Sharma
- **GitHub:** [AmanRajSharma001/Mobile_Application](https://github.com/AmanRajSharma001/Mobile_Application)
- **Reference Repo:** [onlyaditya/Mobile_app_dev](https://github.com/onlyaditya/Mobile_app_dev)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React Native + Expo SDK 52 |
| Navigation | React Navigation 7 (Stack + Bottom Tabs) |
| Real-Time | WebSockets (`ws` library) |
| Backend | Node.js (ES Modules), Express 4 |
| Database | SQLite (`node:sqlite` DatabaseSync) |
| Auth | JWT (jsonwebtoken + bcryptjs) |
| Local Storage | AsyncStorage + expo-secure-store |
| Media | expo-image-picker, multer (server-side) |
| Notifications | expo-notifications (Expo Push API) |
| Networking | @react-native-community/netinfo |

---

## Rubric Coverage

### Criterion 1 — Mobile Fundamentals & Native UI Components ✅

- All layouts use `View`; all visible strings use `Text`; all images use `Image`
- All tappable elements use `Pressable` or `TouchableOpacity`
- All text inputs use `TextInput`
- Zero HTML elements (`div`, `span`, `onClick`) in the codebase
- Native React Native StyleSheet used throughout — no inline web-style CSS
- **AppState integration**: foreground/background transitions handled in `App.js`
  - On background/inactive: active chat cleared, notification suppression lifted
  - On foreground: WebSocket reconnect triggered, `app:foreground` event emitted
  - Current screen and conversation preserved across transitions

### Criterion 2 — Screen Architecture & Navigation ✅

**Screens implemented:**

| Screen | Purpose |
|---|---|
| `LoginScreen` | Email/password login with server config modal |
| `RegisterScreen` | Account registration |
| `ChatListScreen` | Conversation list with swipe actions |
| `IndividualChatScreen` | Real-time 1:1 chat with media support |
| `ContactsScreen` | User discovery and new conversation start |
| `NewChatModal` | Presented as a modal screen |
| `UserProfileScreen` | View another user's profile |
| `SettingsScreen` | App-wide settings (tab screen) |
| `EditProfileScreen` | Edit name, bio, avatar photo |
| `NotificationSettingsScreen` | Sound, vibration, preview toggles |
| `PrivacySettingsScreen` | Last-seen visibility, online status, read receipts |
| `ArchivedChatsScreen` | Archived conversation list |
| `BlockedUsersScreen` | Manage blocked users |
| `StatusScreen` | Status/story viewer |

**Navigation structure:**
- `NavigationContainer` with `createNativeStackNavigator`
- Bottom Tab Navigator (`TabNavigator`) for authenticated root (Chats, Contacts, Status, Settings)
- Modals presented with `presentation: "modal"`
- `navigationRef` enables external navigation (notification deep links)
- `route.params` used to pass `chatId`, `partnerId`, `name`, `avatarUrl` between screens
- Hardware back button handled via `BackHandler` in `IndividualChatScreen`
- Cold-start notification deep linking via `getLastNotificationResponseAsync`

### Criterion 3 — Data Layer: Remote Integration & Local Persistence ✅

**Remote API endpoints used:**

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/login` | Authenticate user |
| `POST /api/auth/register` | Register new account |
| `PUT /api/auth/password` | Change password |
| `GET /api/users/me` | Fetch own profile |
| `PUT /api/users/me` | Update profile (name, bio, avatar_url) |
| `GET /api/users/me/settings` | Fetch notification + privacy settings |
| `PUT /api/users/me/settings` | Update settings |
| `GET /api/users/search?q=` | Search users |
| `POST /api/users/push-token` | Register Expo push token |
| `GET/POST /api/users/blocked` | Block/unblock users |
| `GET /api/chats` | List conversations |
| `GET /api/chats/:id/messages` | Load message history |
| `POST /api/chats/:id/messages` | Send message (REST fallback) |
| `POST /api/chats/:id/read` | Mark messages as read |
| `PUT /api/chats/:id/meta` | Pin/mute/archive conversation |
| `POST /api/media/upload` | Upload image (multipart/form-data) |
| `POST /api/media/upload-base64` | Upload image (base64) |

Every API call includes **loading**, **error**, and **success** state handling. Errors display `ErrorBanner` with retry actions.

**FlatList usage:**
- `ChatListScreen` — conversation list
- `IndividualChatScreen` — message list with `inverted` scroll
- `ContactsScreen` — user search results
- `ArchivedChatsScreen` — archived conversations
- `BlockedUsersScreen` — blocked user list

**AsyncStorage / SecureStore persistence:**

| Data | Storage |
|---|---|
| JWT auth token | `expo-secure-store` (encrypted) |
| Legacy token migration | Auto-migrated from AsyncStorage on first read |
| User preferences (theme, etc.) | AsyncStorage via `storageService` |
| Notification preferences | AsyncStorage |
| Last opened conversation | AsyncStorage |
| Draft messages (per chat) | AsyncStorage |
| Cached chat list | AsyncStorage (offline fallback) |
| Cached messages (per chat, capped 150) | AsyncStorage |
| Expo push token | AsyncStorage |

Corrupted/missing stored data handled gracefully with `try/catch` and defaults.

### Criterion 4 — Real-Time UX & Message/Action Lifecycle ✅

**Chat interface:**
- Outgoing messages right-aligned with `colors.chatMine` bubble
- Incoming messages left-aligned with `colors.chatTheirs` bubble
- Bubbles sized by content (not full-width)
- Timestamps displayed on every message
- `KeyboardAvoidingView` keeps input above keyboard on iOS and Android
- Auto-scroll to bottom on new messages (suppressed when user is scrolled up)
- `FlatList` with `inverted` layout for natural chat order

**Message lifecycle states displayed:**
- `sending` → ⏳ clock icon (optimistic UI)
- `sent` → ✓ single check
- `delivered` → ✓✓ double check
- `read` → ✓✓ coloured double check
- `failed` → ✗ red X with **Retry** button

**Failure handling:**
- ACK timeout (6 s) triggers REST fallback send
- Failed messages show retry UI; retries reuse `clientMsgId` to prevent duplicates
- Server-side `UNIQUE(conversation_id, sender_id, client_msg_id)` index prevents double inserts

**Real-time features (WebSocket):**
- Typing indicators (debounced, auto-clear after 3 s of silence)
- Online/offline presence
- Read receipts broadcast instantly
- Delivery acknowledgements
- Reconnection with exponential back-off (max 12 attempts)
- Re-sync after reconnect via `app:foreground` event
- Duplicate message prevention via `client_msg_id` deduplication on both client and server

### Criterion 5 — Device Hardware, Permissions & Media ✅

**Gallery integration:**
- `mediaService.pickFromGallery()` using `expo-image-picker`
- Requests `mediaLibrary` permission with rationale before first use
- If denied permanently → opens OS Settings via `Linking.openSettings()`
- Shows preview modal before sending (can cancel or add caption)
- Selected image uploaded to server `/api/media/upload`
- Persistent `media_url` stored in message; `resolveMediaUrl()` renders full URL

**Camera integration:**
- `mediaService.captureWithCamera()` using `expo-image-picker`
- Requests `camera` permission separately
- Falls back to gallery if camera unavailable
- Same preview → confirm → upload flow

**Permission handling (all outcomes):**
- `granted` → proceed normally
- `denied` → Alert with explanation, no crash
- `blocked` / `undetermined` → `Linking.openSettings()` guidance
- Permissions requested only when needed, not on app start

**Media preview and persistence:**
- `previewAsset` state shown in `Modal` before send
- Caption editable in preview
- `localPreviewUri` shown immediately (optimistic), replaced by server URL on ACK
- Server stores uploaded files in `server/uploads/` served as static assets
- Received images fully accessible by other users via stable HTTP URL

### Criterion 6 — Notifications, App-State Awareness & Failure Handling ✅

**Push notifications:**
- `notificationService.registerForPushNotificationsAsync()` requests permission on login
- Expo push token generated and POSTed to `/api/users/push-token`
- Token persisted in AsyncStorage; refreshed via `subscribeToTokenRefresh()`
- Backend `notificationService.js` sends via Expo Push API
- Invalid/expired tokens caught and removed from DB

**Android notification channels (4 channels for sound × vibration combos):**

| Channel ID | Sound | Vibration |
|---|---|---|
| `chat-messages` | ✅ | ✅ |
| `chat-messages-silent` | ❌ | ✅ |
| `chat-messages-quiet` | ✅ | ❌ |
| `chat-messages-muted` | ❌ | ❌ |

**Notification content:**
- Title: sender's display name
- Body: message text preview or `📷 Photo` / `🎥 Video` for media
- `data` payload includes `conversationId` for deep linking

**App-state awareness:**
- Active conversation tracked; notifications suppressed while chat is open
- Background: active chat cleared, suppression lifted → notifications delivered
- Foreground return: WebSocket reconnect + data re-sync
- NetInfo listener: auto-reconnect when network comes back online
- Cold-start deep link: `getLastNotificationResponseAsync()` reads missed notification tap

**Failure handling:**
- Network offline banner in ChatList and IndividualChat screens
- WebSocket disconnect banner with reconnect button
- All API calls have error state with user-friendly messages
- Empty states for all lists (no data)
- Graceful handling of blocked users, missing profiles, expired sessions (auto-logout on 401)

---

## Project Structure

```
Mobile_Application/
├── App.js                          # Root: AppState + NetInfo + notification listeners
├── app.json                        # Expo config (Android package, permissions, plugins)
├── index.js                        # Entry point
├── assets/                         # Icons and splash images
├── src/
│   ├── components/
│   │   ├── common/                 # Avatar, Button, Badge, Card, Divider, EmptyState,
│   │   │                           # ErrorBanner, IconButton, Input, LoadingIndicator,
│   │   │                           # ScreenContainer, SearchBar
│   │   └── chat/                   # ChatItem, SwipeableChatItem
│   ├── config/
│   │   └── api.js                  # Base URL config, resolveMediaUrl
│   ├── context/
│   │   └── AuthContext.js          # Auth state, session management, 401 handler
│   ├── data/                       # Initial seed data stubs (JSON)
│   ├── navigation/
│   │   ├── AppNavigator.jsx        # Root stack navigator
│   │   ├── TabNavigator.jsx        # Bottom tab navigator
│   │   ├── navigationRef.js        # Imperative navigation + deep link queue
│   │   └── index.js
│   ├── screens/                    # All 14 screens
│   ├── services/
│   │   ├── apiService.js           # HTTP client with auth, timeout, 401 handler
│   │   ├── mediaService.js         # Permission flows, image picker, camera
│   │   ├── notificationService.js  # Expo notifications client wrapper
│   │   ├── secureStorageService.js # SecureStore wrapper + AsyncStorage migration
│   │   ├── socketService.js        # WebSocket client, reconnect, deduplication
│   │   └── storageService.js       # AsyncStorage CRUD helpers
│   └── theme/
│       ├── colors.js               # Light + dark colour tokens
│       ├── ThemeContext.js         # Theme provider + useTheme hook
│       └── index.js
└── server/
    ├── src/
    │   ├── db.js                   # SQLite setup, schema migration (ensureColumn)
    │   ├── server.js               # Express app, routes, static /uploads
    │   ├── websocket.js            # WS server, presence, typing, deduplication
    │   ├── middleware/auth.js       # JWT verify middleware
    │   ├── routes/
    │   │   ├── authRoutes.js       # Login, register, password change
    │   │   ├── chatRoutes.js       # Conversations, messages, read receipts, meta
    │   │   ├── mediaRoutes.js      # Multipart + base64 image upload
    │   │   └── userRoutes.js       # Profile, settings, search, block, push token
    │   ├── services/
    │   │   └── notificationService.js  # Expo Push API, channel selection
    │   └── utils/
    │       └── privacy.js          # Visibility masks, contacts check
    └── tests/
        └── test-backend.js         # 16 E2E integration tests
```

---

## Running the Project

### Prerequisites

- Node.js 20+
- Expo CLI (`npm install -g expo-cli`)
- EAS CLI (`npm install -g eas-cli`) — for APK builds
- Android emulator or physical device with Expo Go

### 1. Start the Backend

```bash
cd server
npm install
npm start
# Server starts on http://localhost:3000
```

### 2. Start the Frontend

```bash
# In project root
npm install
npx expo start
# Press 'a' for Android emulator, scan QR for Expo Go
```

### 3. Configure Server URL

On first launch, tap **"Configure Server"** on the Login screen and enter your server's IP address (e.g., `http://192.168.1.x:3000` for LAN testing).

---

## Running Backend Tests

```bash
cd server
npm test
```

Expected output:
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

## Building the APK

```bash
# Configure EAS (first time only)
eas build:configure

# Build Android APK (preview profile)
eas build --platform android --profile preview
```

The build is queued on EAS cloud servers. Download the `.apk` from the EAS dashboard once complete.

### eas.json (preview profile)

```json
{
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "aab"
      }
    }
  }
}
```

---

## Key Features Summary

| Feature | Implementation |
|---|---|
| Real-time messaging | WebSocket with exponential backoff reconnect |
| Typing indicators | Debounced WS events, auto-clear after 3 s |
| Online/offline presence | Per-socket presence broadcast |
| Read receipts | WS + REST, privacy-gated |
| Message status | sending → sent → delivered → read → failed |
| Retry on failure | clientMsgId deduplication, REST fallback |
| Image sharing | expo-image-picker + multer upload + stable URL |
| Camera capture | expo-image-picker camera mode |
| Push notifications | Expo Push API, 4 Android channels |
| Deep links from notification | Cold-start + foreground handled |
| Secure token storage | expo-secure-store (encrypted) |
| Offline mode | Cached chats + messages shown when offline |
| Draft persistence | Per-chat drafts in AsyncStorage |
| Theme support | Light + dark mode via ThemeContext |
| Privacy controls | last_seen (everyone/contacts/nobody), online, read receipts |
| Block/unblock | Prevents messages; hides from search |
| Archive / Pin / Mute | Per-conversation meta via REST |

---

## Development Timeline

| Day | Focus |
|---|---|
| Day 1 | Project setup, authentication, navigation, chat list, individual chat screen, WebSocket foundation |
| Day 2 | Privacy controls, settings screens, contacts/search, archived chats, blocked users, push notifications, read receipts |
| Day 3 | Media sharing (camera + gallery), SecureStore migration, NetInfo awareness, EditProfile, NotificationSettings, PrivacySettings screens, 4-channel Android notifications, duplicate prevention, backend media upload, full E2E test suite |
