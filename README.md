# Fastify Modular Production Stack

A highly scalable, secure, and production-ready Fastify application structure.

## Features & Package Deep Dive

This project utilizes a wide range of official Fastify plugins to ensure high performance and security.

### 🛡️ Security (`src/plugins/security.js`)

- **`@fastify/helmet`**: Automatically sets important HTTP headers to protect against common web vulnerabilities (XSS, Clickjacking, etc.).
- **`@fastify/cors`**: Manages Cross-Origin Resource Sharing. Configured with `credentials: true` for session support.
- **`@fastify/rate-limit`**: Prevents brute-force and DDoS attacks by limiting requests per minute (default: 100/min).
- **`fastify-bcrypt`**: Provides secure, asynchronous password hashing using the blowfish cipher.
- **`@fastify/cookie` & `@fastify/secure-session`**: Manages encrypted, client-side sessions. The session is stored in an encrypted cookie, ensuring no server-side state is required for basic scaling.
- **`@fastify/csrf-protection`**: Protects against Cross-Site Request Forgery by requiring a secret token for state-changing requests (POST, PUT, DELETE).

### 🗄️ Databases (`src/plugins/db.js`)

- **Prisma ORM**: Modern, type-safe database access for MongoDB. Manages schemas via `prisma/schema.prisma`.
- **`@fastify/redis`**: High-performance key-value store used for session management (refresh tokens) and read caching.

### 🛠️ Utilities & Performance (`src/plugins/utils.js`)

- **`@fastify/multipart`**: Efficiently handles `multipart/form-data` for file uploads using a streaming approach to keep memory usage low.
- **`@fastify/compress`**: Automatically compresses responses (Gzip/Brotli) to reduce bandwidth and improve load times.
- **`@fastify/caching`**: Provides a standard interface for caching responses and data.
- **`@fastify/under-pressure`**: Monitors the event loop delay and memory usage. It can automatically return `503 Service Unavailable` if the server is overloaded, protecting it from crashing.
- **`@fastify/http-proxy`**: (Available but commented) Allows you to proxy requests to another upstream service seamlessly.

### 🔑 Authentication & Real-time

- **`@fastify/jwt` (`src/plugins/auth.js`)**: Implements stateless Access Token flow with a Redis-backed Refresh Token system for secure, long-lived sessions.
- **`@fastify/websocket` (`src/plugins/websocket.js`)**: Adds full WebSocket support for real-time bidirectional communication.

## Project Structure

```text
src/
├── config/
│   └── config.js       # Centralized dotenv configuration
├── plugins/
│   ├── auth.js         # JWT and authentication logic
│   ├── db.js           # Database connections (MongoDB, Redis)
│   ├── security.js     # Security headers, CORS, Rate Limit, CSRF
│   ├── utils.js        # File uploads, Compression, Monitoring
│   └── websocket.js    # Real-time communication
├── routes/
│   └── user.routes.js  # Business logic and API endpoints
└── app.js              # Application factory and plugin orchestration
server.js               # Entry point
```

## Getting Started

### Prerequisites

- Node.js (v18+)
- MongoDB (Local or Atlas)
- Redis (Optional, for caching/sessions)

### Installation

1. Clone the repository.
2. Install dependencies:
   ```bash
   pnpm install
   # or
   npm install
   ```

### Configuration

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
2. Update `.env` with your actual credentials.

### Running the App

**Development Mode (with Nodemon):**

```bash
npm run dev
```

**Production Mode:**

```bash
npm start
```

## API Endpoints

- `GET /health`: Basic health check.
- `GET /status`: Detailed system status.

### Authentication

- `POST /api/login`: Secure login -> Returns Access (JWT) & Refresh tokens.
- `POST /api/refresh`: Renews the Access Token using a valid Refresh Token.

### User Management (Protected)

- `POST /api/users`: Registration (Public).
- `GET /api/users`: List all users (Redis Cached).
- `GET /api/users/:id`: Get specific user (Redis Cached).
- `PUT /api/users/:id`: Update own profile (Invalidates cache).
- `DELETE /api/users/:id`: Delete own account (Invalidates cache).

## Security Best Practices

- Always use `HTTPS` in production.
- Ensure `SESSION_SECRET` is at least 32 characters long.
- Restrict `CORS` origins in `src/plugins/security.js` for production deployments.
