# Rate Your Court 🏟️
A comprehensive full-stack web application for discovering, reviewing, and managing sports courts across multiple sport types.

## ✨ Features

- **Multi-Sport Court Discovery** - Find courts for tennis, pickleball, volleyball, basketball, badminton, and padel
- **User Authentication** - Traditional email/password and Google OAuth integration
- **Community Reviews** - Rate and review courts with photo uploads
- **Court Verification System** - Community-driven data correction and enhancement
- **Progressive Web App** - Install on mobile and desktop devices
- **Admin Dashboard** - Comprehensive moderation and analytics tools
- **Real-time Search** - Fuzzy search with intelligent relevance scoring
- **Automated Discovery** - Background jobs to discover new courts via Google Places API

## 🏗️ Tech Stack

### Frontend
- **React** - Modern UI library with hooks
- **Bootstrap 5** - Responsive design framework
- **React Router** - Client-side routing
- **PWA** - Service worker and offline support

### Backend
- **Node.js/Express** - RESTful API server
- **PostgreSQL** - Primary database
- **Supabase** - Cloud database and authentication
- **Redis** - Background job processing
- **JWT** - Secure authentication tokens

### External APIs
- **Google Places** - Automated court discovery
- **Google OAuth** - Social authentication

## 🚀 Run locally

You need Node.js 18+ and PostgreSQL 14+ running on `localhost:5432`, reachable by your OS user without a password (the Postgres.app or Homebrew default). Redis is optional: without `REDIS_URL` the background discovery queue is off and its admin page reports it as disabled. Google keys are optional too: without them, Google sign-in, discovery and address geocoding do not work, and everything else does.

1. **Create the env files**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Set `JWT_SECRET` in `server/.env` to any long random string, for example the output of `openssl rand -hex 32`.

2. **Install and create the database**
```bash
npm run setup
```
This installs the server and client dependencies, then creates `courtguardian_dev`, applies the migrations and loads the seed data (12 courts, 3 users, a few reviews). Running it again changes nothing.

3. **Start the app in two terminals**
```bash
npm run dev:server   # API on http://localhost:5001 (restarts on change)
npm run dev:client   # React app on http://localhost:3000, proxies /api to the server
```

Open http://localhost:3000.

### Dev logins (seed data)

| Email | Password | Role |
|---|---|---|
| admin@courtguardian.dev | AdminPass123 | admin |
| moderator@courtguardian.dev | ModPass123 | moderator |
| player@courtguardian.dev | PlayerPass123 | user |

### Database commands (run in `server/`)

| Command | What it does |
|---|---|
| `npm run db:migrate` | Applies new files from `server/db/migrations/`. |
| `npm run db:reset` | Drops `courtguardian_dev` and sets it up again from the seed. |
| `npm run db:import-local` | Replaces `courtguardian_dev` with a copy of your local `courtguardian` database, upgraded to the current schema. The `courtguardian` database is only read. Seed logins do not exist after an import. |

See [server/db/SCHEMA.md](./server/db/SCHEMA.md) for the schema and how to add a migration.

Uploaded photos are saved under `server/uploads/` when Supabase Storage is not configured.

### Tests (run in `server/`)

```bash
npm test                  # unit tests, no database needed
npm run test:integration  # creates courtguardian_test, tests every API endpoint over HTTP, then drops it
```

## 🌐 Production Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for comprehensive production setup instructions using Supabase.

## 📖 Documentation

- [Features Documentation](./FEATURES.md) - Complete feature overview
- [Deployment Guide](./DEPLOYMENT.md) - Production setup with Supabase
- [Development Guide](./CLAUDE.md) - Development instructions and architecture

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Google Places API for court discovery
- Supabase for cloud infrastructure
- Bootstrap for UI components
- The React community for excellent tooling

---

**Rate Your Court** - Making sports more accessible, one court at a time! 🎾🏓🏐🏀🏸