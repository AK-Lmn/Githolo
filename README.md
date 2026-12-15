# githolo

Turns a GitHub username into a shareable 3D tilt card.

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui
- PostgreSQL 16 with Drizzle ORM
- Vitest and Playwright for tests

## Setup

1. Copy the env file and fill in values:

   ```sh
   cp .env.example .env
   ```

   `DATABASE_URL` points at Postgres. `GITHUB_TOKEN` is required: the contribution
   streak uses the GraphQL API, which needs auth. A classic or fine-grained
   token with no scopes is enough.

2. Install dependencies:

   ```sh
   npm ci
   ```

3. Start Postgres and apply migrations:

   ```sh
   docker compose up -d db
   npm run db:migrate
   ```

## Run

```sh
npm run dev
```

The app serves on http://localhost:3000. To run the app and database together
in containers, use `docker compose up --build`.

## Test

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

## License

MIT
