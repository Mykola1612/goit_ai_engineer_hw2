# mediateka-api

REST API for a personal media list. Node 24 runs the TypeScript sources directly (type stripping, no build step). Stack: Express 5, Prisma 7 with SQLite, Zod 4.

## Docs

- `PRD.md`: read it before you change behavior, add an endpoint, or touch a business rule (completion, rating, duplicates, auth, user isolation).
- `ROADMAP.md`: read it when you choose the next task to work on. Set a feature's status to `done` in the same commit as its implementation, never in a separate commit.
- `specs/`: one spec per feature; read the feature's spec before you build or change that feature. Before you commit the implementation, record the confirmed answers under "Decisions" and leave "Open questions" empty.
- `docs/openapi.yaml`: the API contract (paths, parameters, fields, limits, responses), served at `/docs`. Read it before you add, change or call an endpoint. Update it in the same change when an endpoint's path, method, parameters, fields, limits or responses change; an internal refactor needs no update.

## Reuse before you write

Each feature module is `router → controller → service → schema` (see `src/media/`).

- Request validation: `validate({ body, query, params })` in `src/middleware/validate.ts`. The parsed body replaces `req.body`. The parsed query and params go to `res.locals.query` and `res.locals.params`, because `req.query` is read-only in Express 5. Type them with `Response<unknown, { query: ... }>`, as in `src/media/media.controller.ts`.
- Current user: put `authenticate` on the router, then call `getAuthUser(res)` (`src/middleware/authenticate.ts`).
- Session cookie: `readSessionToken`, `setSessionCookie` and `clearSessionCookie` (`src/middleware/authenticate.ts`). Token hash: `hashToken` (`src/helpers/hash-token.ts`).
- Errors: throw `createError(status, message)` from `http-errors`. `errorHandler` (`src/middleware/error-handler.ts`) turns a `ZodError` into 400 `{ message, errors: { field: [...] } }` and an `HttpError` into its status.
- Status, rating and `completedAt`: always go through `applyCompletionRule` (`src/media/completion-rule.ts`). It throws a `ZodError` on `rating`, so the error keeps the 400 format.
- Media output: select with `mediaSelect` (`src/media/media.service.ts`), so `userId` never leaks.
- Schemas:
  - `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, plus the inferred input types.
  - `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`.
  - `src/config/env.ts`: `envSchema`. Read config from `env`, not from `process.env`.
- Enums: import `MediaType` and `MediaStatus` from `generated/prisma/enums.ts`.

## Checks

Run all three before you report a change as done:

```sh
npm run typecheck
npm run lint
npm run format:check
```

`format:check` covers Markdown files too.

## Traps

- Every service function takes `userId` first and scopes each query by it. Another user's item returns 404 "Media item not found", never 403.
- Relative imports end in `.ts`. `tsconfig.json` sets `erasableSyntaxOnly`: use union types or `as const` objects instead of TS `enum`, `namespace` or constructor parameter properties.
- `generated/prisma/` is generated and gitignored. It is not source to edit.
- Body schemas are `z.strictObject`: an unknown key returns 400. Add new fields to the schema.
- `npm run db:reset` wipes `dev.db` and reseeds it. The seed (`prisma/seed.ts`) has 44 items for `demo@example.com`, including duplicate titles ("The Witcher", "Dune"), which are allowed.
- An endpoint change (path, method, fields, limits, responses) updates `docs/openapi.yaml` in the same change. `npm test` catches only route and validity drift; the rest is on you.
- A status change away from `completed` silently clears `rating` and `completedAt`. This is intended (see `PRD.md`).
