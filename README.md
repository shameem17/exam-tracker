# Exam Tracker

Private, single-user exam performance tracker (BCS and CSE). React, TypeScript, Vite, Firebase (Spark plan).

## Run it
Needs Node.js 22.12+ and Git. First complete [docs/SETUP.md](docs/SETUP.md).

    npm install
    npm run dev          # http://localhost:5173

## Commands
| Command | Purpose |
| --- | --- |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build |
| `npm run test:rules` | Security rules tests (emulator, Java 21+) |
| `npm run deploy:rules` | Generate rules with your UID and deploy |
| `npm run check:security` | Verify your live project rejects strangers |
