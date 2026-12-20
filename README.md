# ChessMate

ChessMate is a mobile chess application built with Expo and React Native. It supports account sign-in, computer chess, and real-time multiplayer rooms backed by a Node.js API and MongoDB.

## Features

- Register, sign in, restore a saved session, and sign out.
- Play chess against the computer.
- Create or join multiplayer rooms using six-character room codes.
- Synchronize multiplayer moves through authenticated Socket.IO connections.
- Save completed games and view account game history.

Email/OTP verification is not enabled. Registration and sign-in use email and password directly.

## Technology

- **Mobile:** React Native, JavaScript, Expo, Expo Router
- **API:** Node.js, Express
- **Database:** MongoDB Atlas, Mongoose
- **Chess:** chess.js
- **Real time:** Socket.IO
- **Authentication:** bcryptjs password hashing and JWT

## Project structure

```text
ChessMate/
├── backend/
│   ├── src/
│   │   ├── config/        # Environment and MongoDB configuration
│   │   ├── controllers/   # HTTP request handlers
│   │   ├── middleware/    # Authentication, validation, and error handling
│   │   ├── models/        # Mongoose User and Game models
│   │   ├── routes/        # Health, authentication, and game APIs
│   │   ├── services/      # Authentication and game business logic
│   │   ├── sockets/       # Authenticated multiplayer room and move events
│   │   └── utils/         # JWT and shared API utilities
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── app/               # Expo Router routes
│   ├── assets/            # App icons and splash assets
│   ├── src/
│   │   ├── components/    # Chessboard and reusable UI
│   │   ├── constants/     # Theme values
│   │   ├── context/       # Session and app settings
│   │   ├── hooks/         # Chess game hooks
│   │   ├── screens/       # Screen implementations
│   │   ├── services/      # REST, session, chess, and Socket.IO clients
│   │   └── utils/         # Chess helpers
│   ├── .env.example
│   └── package.json
├── render.yaml            # Render backend Blueprint
└── README.md
```

## Requirements

- Node.js compatible with Expo SDK 58 and Mongoose 9 (Node.js 22 LTS is recommended).
- npm.
- A MongoDB Atlas database and database user.
- Expo Go on a phone for device testing.

## Local setup

### 1. Configure the backend

In PowerShell:

```powershell
Set-Location .\backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set these values in `backend/.env`:

| Variable | Purpose |
| --- | --- |
| `PORT` | Local API port; the example uses `5000`. |
| `MONGODB_URI` | MongoDB Atlas connection string. |
| `JWT_SECRET` | Private signing secret of at least 32 bytes. |
| `JWT_EXPIRES_IN` | JWT lifetime, for example `7d`. |

Keep actual credentials in `.env`; do not commit them. The backend connects to the `ChessMateDB` database and starts listening only after MongoDB connects.

Start the backend:

```powershell
npm run dev
```

The health endpoint is `http://localhost:5000/api/health`.

### 2. Configure the Expo app

Open a second PowerShell terminal:

```powershell
Set-Location .\frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set `EXPO_PUBLIC_API_URL` in `frontend/.env` to the backend URL followed by `/api`:

```text
EXPO_PUBLIC_API_URL=http://<COMPUTER-LAN-IP>:5000/api
```

For a physical phone using Expo Go, use the computer's current LAN IPv4 address, not `localhost` or `127.0.0.1`. Keep the phone and computer on the same network and allow the backend port through the computer's firewall.

Start Expo:

```powershell
npm start
```

Scan the displayed QR code in Expo Go. The frontend derives its Socket.IO server address from `EXPO_PUBLIC_API_URL`.

## API overview

All REST endpoints are under `/api`.

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Backend health check. |
| `POST` | `/auth/register` | No | Create an account and return a session. |
| `POST` | `/auth/login` | No | Authenticate and return a session. |
| `GET` | `/auth/profile` | Bearer JWT | Read the authenticated user's profile. |
| `POST` | `/auth/logout` | Bearer JWT | Stateless logout response; the client clears its token. |
| `GET` | `/games/history` | Bearer JWT | Get the authenticated user's completed games. |
| `GET` | `/games/:id` | Bearer JWT | Read a game in which the user participated. |
| `POST` | `/games/computer-result` | Bearer JWT | Save a completed computer game. |

Send protected requests with `Authorization: Bearer <token>`. Passwords are hashed by the backend and are not returned in API responses.

## Multiplayer overview

Socket.IO connects to the backend origin (the API URL without its trailing `/api`). Authenticate the connection with the JWT in the Socket.IO `auth.token` field.

Main client events:

- `room:create` — create a room and receive its code.
- `room:join` — join a waiting room using its code.
- `room:resume` — reconnect to an existing room.
- `game:move` — submit a move for server-side chess.js validation.
- `game:resign` — resign an active game.
- `room:leave` — leave the current room.

The server assigns player colors, checks turn order and move legality, and persists completed multiplayer results.

## Run checks

```powershell
Set-Location .\frontend
npm run lint
npx expo export --platform android
```

The export command validates/bundles the Android app for Expo; it does not generate an APK.

## Render deployment

The root `render.yaml` defines a Render Blueprint web service for the backend. After the project is in a Git repository connected to Render:

1. Import the repository as a Blueprint in Render.
2. Set `MONGODB_URI` and a strong `JWT_SECRET` as private Render environment variables.
3. Keep `JWT_EXPIRES_IN` and `NODE_ENV` as configured by the Blueprint; Render provides the service `PORT`.
4. Ensure MongoDB Atlas network access allows the Render service to connect.
5. After deployment, verify `https://<RENDER-SERVICE-URL>/api/health`.
6. Set the frontend's `EXPO_PUBLIC_API_URL` to `https://<RENDER-SERVICE-URL>/api` before creating a production Expo build.

Never put database credentials, JWT secrets, or real `.env` values in source control or frontend configuration.
