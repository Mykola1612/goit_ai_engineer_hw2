# Feature spec: API documentation

Roadmap item: "API documentation". The confirmed rules are rules 18 to 22 in `PRD.md`; this spec turns them into acceptance criteria. The media and account business rules come from `PRD.md`; this spec only says how the documentation shows them.

## Goal

A client developer can learn the whole API from one OpenAPI spec, `docs/openapi.yaml` (this feature creates it), and try every endpoint from a Swagger UI page in the browser, without reading the source code. The spec stays in step with the code: an endpoint change and its spec change ship together.

## Behavior

### Access

Done when:

- `GET /docs` serves the Swagger UI page, rendering `docs/openapi.yaml`.
- `GET /docs/` (with a trailing slash) serves the same page as `GET /docs`.
- Any other path under `/docs`, except the files the page needs (such as `/docs/swagger-ui.css`), returns the same 404 JSON `{ "message": "Route not found" }` as any unknown route; there is no HTML 404 page.
- `GET /docs/openapi.yaml` serves the spec file itself.
- Both work without a session, in every `NODE_ENV`, including `production`.
- The page works without internet access: the server itself serves every file the page needs.
- Every existing endpoint behaves exactly as before: same paths, statuses, bodies and cookies.

### Trying requests from the page

Done when:

- "Try it out" works for every endpoint.
- Requests go to the same server that served the page; the spec names no separate server URL.
- A user signs in by calling `POST /auth/login` or `POST /auth/register` on the page; the browser then keeps the `session` cookie and sends it with the next requests from the page.
- The spec lists only the API endpoints under `/auth` and `/media`; it does not list `/docs` or `/docs/openapi.yaml`.
- The spec describes the `session` cookie as the security scheme of the protected endpoints (`GET /auth/me`, all `/media` endpoints). The page offers no manual way to enter the cookie.
- Requests from the page act on real data, the same as any other client.

### Content of the spec

Done when every endpoint in the app (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `GET`/`POST /media`, `GET`/`PATCH`/`DELETE /media/{id}`) has:

- Every response the code actually returns, with its body shape:
  - success: 200, 201 or 204;
  - 400 in the format `{ message, errors: { field: [...] } }`;
  - 401 `Unauthorized` on protected endpoints;
  - 401 `Invalid email or password` on login;
  - 404 `Media item not found` on `/media/{id}`;
  - 409 `Email is already taken` on register;
  - 500 `{ message: "Internal server error" }` on every endpoint.
- Every field limit:
  - title is trimmed and 1 to 100 characters long;
  - rating is a whole number from 1 to 5;
  - `page` is 1 or more, default 1;
  - `perPage` is 1 to 100, default 20;
  - `id` is a positive whole number;
  - email is a valid email, case-insensitive;
  - password has at least 8 characters on register, at least 1 on login;
  - `type` and `status` list their allowed values; a new item without `status` is `planned`.
- An example for every request body and every success response.
- A short operation description that states each `PRD.md` rule a client cannot see from the schema alone:
  - only a `completed` item can have a rating; a rating for any other status returns 400;
  - `completedAt` is set only by the system and is read-only;
  - a status change away from `completed` clears the rating and `completedAt` without an error;
  - `rating: null` returns 400;
  - unknown fields return 400;
  - an update must change at least one field;
  - another user's item returns 404, the same as a missing item;
  - the list is sorted newest first;
  - registration logs the user in; a session lasts 7 days;
  - duplicate titles are allowed.
- English text.
- The API version equal to `version` in `package.json`.

### Keeping the spec in step with the code

Done when:

- `CLAUDE.md` states that a change to an endpoint, its fields, limits or responses updates `docs/openapi.yaml` in the same change.
- `npm test` fails when the app has a route (method and path) that the spec lacks. Paths under `/docs` are not counted.
- `npm test` fails when the spec has a route (method and path) that the app lacks.
- `npm test` fails when `docs/openapi.yaml` is not a valid OpenAPI document.

### README

Done when `README.md` has a short section that gives `http://localhost:3000/docs` and explains how to sign in on the page as the demo user.

## Edge cases

- A protected endpoint tried from the page before login returns 401 `Unauthorized`; the spec documents that response.
- `POST /auth/logout` without a session still returns 204; the spec documents it as available without a session.
- After `POST /auth/logout` on the page, protected endpoints return 401 until the user logs in again.
- Malformed JSON in a request body returns 400 in the same `{ message, errors }` format, with the problem under `errors.body`.
- Field limits, response texts and descriptions can drift from the code without failing `npm test`; review catches that drift.
- A mismatch between the code and `PRD.md`, found while writing the spec, is reported, not fixed in this feature.

## Out of scope

- Changes to the behavior of existing endpoints.
- Generating the spec from the code or from the request schemas; the spec is written by hand.
- Automatic checks of fields, limits and response texts against the code.
- Sorting by rating and filtering by type (later roadmap items; they update the spec when they ship).
- The generic 404 `Route not found` for unknown paths.
- API versioning in paths (such as `/v1`), CORS, password protection of the docs page, separate hosting of the docs.

## Open questions

None. The product owner answered every question asked so far.
