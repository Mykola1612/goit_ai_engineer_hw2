# mediateka-api: product requirements

## Product

mediateka-api is a REST API for a personal list of books, movies, series and games. It is for one person who tracks what they plan to read, watch or play, what they are on now, and what they finished, with a rating. Each user sees only their own list. There is no frontend: clients use curl or any HTTP client. This is a learning project with fictional data.

## Main features

- Accounts: register, log in, log out, and get the current user. Login uses a session cookie.
- Media items: create, read, update and delete your own items.
- List: newest first, filter by type, filter by status, sort by rating, paginate.
- API documentation: an OpenAPI spec and a Swagger UI page to read it and try requests.

## Data

- Media type: `book`, `movie`, `series`, `game`.
- Media status: `planned`, `in_progress`, `completed`.
- Media item: title, type, status, rating, completion date (`completedAt`), created and updated dates.

## Business rules

Rules marked "confirmed" were confirmed by the product owner. The other rules describe the current code.

### Completion and rating

1. A new item without a status is `planned`.
2. Only a `completed` item can have a rating. A rating sent for any other status returns 400.
3. The rating is a whole number from 1 to 5. A completed item may have no rating.
4. When an item becomes `completed`, `completedAt` is set to the current time.
5. An item that is already `completed` keeps its `completedAt` when it is updated. A new rating replaces the old one. Without a new rating, the old one stays.
6. Confirmed: when the status changes from `completed` to another status, the rating and `completedAt` are cleared without an error. If the item is completed again, it gets a new `completedAt` and no rating.
7. Confirmed: `completedAt` is set only by the system. Clients cannot set it.
8. Confirmed: a client cannot clear the rating of a completed item. `rating: null` returns 400.

### Items

9. Confirmed: one user may have several items with the same title, of the same type or of different types.
10. The title is trimmed and must be 1 to 100 characters long.
11. An update must change at least one field. Unknown fields return 400.
12. The list is sorted by creation date, newest first. A page holds 1 to 100 items, with 20 as the default. Confirmed: on request (`sortBy=rating`), the list is sorted by rating instead, highest first by default or lowest first (`order=asc`). Items without a rating come last in both directions. Equal ratings, and items without a rating, keep the date order, newest first. Sorting works with the status filter and pagination and does not change the totals. An invalid `sortBy` or `order` value, or `order` without `sortBy`, returns 400. Confirmed: on request (`type`), the list holds only the items of one type. The filter works with the status filter, sorting and pagination; the totals count only the matching items. An unknown, empty or repeated `type` value returns 400.

### Accounts and access

13. The email is unique and case-insensitive (stored in lower case). The password has at least 8 characters.
14. Registration logs the user in.
15. A session lasts 7 days.
16. A user can see and change only their own items. Another user's item looks the same as a missing item (404).
17. Login gives the same error for an unknown email and for a wrong password.

### API documentation

The details and acceptance criteria are in `specs/api-docs.md`.

18. Confirmed: `GET /docs` serves the Swagger UI page and `GET /docs/openapi.yaml` serves the spec. `GET /docs/` serves the same page as `GET /docs`. Any other path under `/docs`, except the files the page needs, returns the usual 404 JSON `Route not found`; there is no HTML 404 page. Both work without a session, in every environment, including production. The page works without internet access.
19. Confirmed: the page can send real requests to the same server. A user signs in by calling the login or register endpoint on the page; the browser keeps the session cookie. Requests from the page change real data.
20. Confirmed: the spec documents every endpoint under `/auth` and `/media`, but not `/docs` or `/docs/openapi.yaml`, with every response the code returns, including 500 `Internal server error`, every field limit, an example for each request body and success response, and the business rules a client cannot see from the schema. It is in English, and its version equals the `package.json` version.
21. Confirmed: a change to an endpoint, its fields, limits or responses updates the spec in the same change. Tests fail when the routes of the app and the routes of the spec differ, or when the spec is not valid OpenAPI. Fields, limits and response texts are checked in review, not by tests.
22. Confirmed: the documentation does not change the behavior of any existing endpoint and does not document the generic 404 `Route not found`.

## Open questions

None. The product owner answered every question asked so far.
