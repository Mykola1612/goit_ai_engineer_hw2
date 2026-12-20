# mediateka-api: product requirements

## Product

mediateka-api is a REST API for a personal list of books, movies, series and games. It is for one person who tracks what they plan to read, watch or play, what they are on now, and what they finished, with a rating. Each user sees only their own list. There is no frontend: clients use curl or any HTTP client. This is a learning project with fictional data.

## Main features

- Accounts: register, log in, log out, and get the current user. Login uses a session cookie.
- Media items: create, read, update and delete your own items.
- List: newest first, filter by status, paginate.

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
12. The list is sorted by creation date, newest first. A page holds 1 to 100 items, with 20 as the default.

### Accounts and access

13. The email is unique and case-insensitive (stored in lower case). The password has at least 8 characters.
14. Registration logs the user in.
15. A session lasts 7 days.
16. A user can see and change only their own items. Another user's item looks the same as a missing item (404).
17. Login gives the same error for an unknown email and for a wrong password.

## Open questions

None. The product owner answered every question asked so far.
