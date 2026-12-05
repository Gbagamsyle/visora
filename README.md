# Visóra

A pnpm monorepo for a Next.js student application, a separate Next.js admin application, a NestJS API, shared TypeScript types, and Prisma database tooling.

## Structure

- `apps/web`: public website and authenticated student experience
- `apps/admin`: separate administrative application
- `apps/api`: NestJS API
- `packages/shared`: shared TypeScript package
- `prisma`: Prisma schema and seed script
- `docs`: architecture and database documentation

## Development

```sh
pnpm install
pnpm dev:web
pnpm dev:admin
```

- Student/public web app: `http://localhost:3000`
- Admin app: `http://localhost:3002`
- API: `http://localhost:3001`

## Initial student routes

- `/` — public landing page
- `/login` — sign-in
- `/register` — registration
- `/onboarding` — academic setup
- `/home` — student dashboard
- `/learn` — learning overview
- `/profile` — student profile
- `/notifications` — notification center
- `/ai` — Visóra AI study companion

## Development services

Run the web app and API in separate terminals:

```sh
pnpm dev:web
pnpm dev:api
```

The API requires Clerk and database configuration. Student routes require authentication and academic onboarding.

## Database

Copy `.env.example` to `.env` and set `DATABASE_URL`.

```sh
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

The Prisma schema has passed `prisma validate` and `prisma format`.

## Visóra AI

Add Gemini through its OpenAI-compatible endpoint to `.env`:

```dotenv
AI_API_URL="https://generativelanguage.googleapis.com/v1beta/openai"
AI_API_KEY="replace-with-your-Gemini-api-key"
AI_MODEL="gemini-3.5-flash"
```

`AI_API_URL` and `AI_API_KEY` are server-only API settings. The API appends `/chat/completions` to the configured base URL. Gemini free-tier availability and quotas are controlled by Google.

When these provider settings are omitted, `/ai` remains available in limited mode and clearly indicates that no live model answer is configured. Restart or redeploy the API after adding provider secrets.

Complete setup details and troubleshooting are documented in `docs/milestone-7-ai.md`.