# Makaan24 – Real Estate Platform

A full-stack real-estate platform for searching, listing and managing properties. Users can browse and filter listings, view property details, register, log in and manage their own properties.

![Homepage design preview](./design-preview-homepage.jpg)

## Features

- Responsive, modern UI with light and dark mode
- Advanced search with filters, sorting and grid/list views
- Property detail pages with image gallery and similar properties
- User registration and login with JWT authentication
- Personal dashboard for managing your own listings
- REST API with Swagger documentation
- Multilingual interface (Arabic, English, German)

## Tech stack

| Area | Technologies |
|------|--------------|
| **Frontend** | Next.js 14, React 18, TypeScript, Tailwind CSS, Context API |
| **Backend** | NestJS 10, TypeScript, Passport/JWT, Swagger |
| **Database** | PostgreSQL with Prisma ORM |
| **DevOps** | Docker, Docker Compose |

## Project structure

```
makaan24/
├── frontend/          Next.js app (pages, components, contexts, API client)
├── backend/           NestJS API
│   ├── src/auth       registration, login, JWT guards and strategies
│   ├── src/properties property CRUD, featured listings, statistics
│   └── prisma/        database schema, migrations and seed data
└── docker-compose.yml PostgreSQL, backend and frontend services
```

## API (excerpt)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Log in (returns JWT) |
| GET | `/api/auth/profile` | Current user profile |
| GET | `/api/properties/featured` | Featured properties |
| GET | `/api/properties/:id` | Property details |
| GET | `/api/properties/my-properties` | Listings of the logged-in user |
| PATCH / DELETE | `/api/properties/:id` | Update or delete a listing |

Full interactive documentation is available at `http://localhost:3001/api/docs` when the backend is running.

## Getting started

Requirements: Node.js 18+, npm and Docker (for PostgreSQL).

```bash
# 1. Start PostgreSQL
docker compose up -d postgres

# 2. Backend
cd backend
cp .env.example .env        # set DATABASE_URL and JWT_SECRET
npm install
npx prisma generate
npx prisma db push
npm run db:seed             # optional demo data
npm run start:dev           # http://localhost:3001

# 3. Frontend (second terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

More guides: [Installation](INSTALLATION.md) · [Quick start](QUICK_START.md) · [macOS](MACOS_GUIDE.md) · [Deployment](DEPLOYMENT.md) · [FAQ](FAQ.md) · [Arabic README](README.ar.md)

## License

[MIT](LICENSE)
