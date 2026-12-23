# Feature spec: filter the media list by type

Roadmap item: "filter the media list by type". Rules with a `PRD.md` reference come from that file. The product owner confirmed every other rule in "Behavior", "Edge cases" and "Out of scope".

## Goal

A user can see only the books, only the movies, only the series or only the games in their media list. The status filter, sorting by rating and pagination work with this filter.

## Behavior

### Filtering

Done when:

- A client can ask for the list of items of one type: `book`, `movie`, `series` or `game`.
- The filtered list holds every item of the user with that type, and only those items.
- A request without the type filter returns items of all types, in the order that `PRD.md` rule 12 defines.

### Together with the other list features

Done when:

- With the status filter, the list holds only the items that match both the type and the status, for example only completed books.
- The filter keeps the order of the items: newest first by default, or by rating when the client asks for it (`PRD.md` rule 12).
- Pagination applies to the filtered list: `totalItems` and `totalPages` count only the items that match the filters.

### Invalid input

Done when:

- An unknown type, such as `podcast`, returns 400.
- An empty type value returns 400.
- A type in another letter case, such as `Book`, returns 400.
- Several types in one request return 400.
- Each of these errors has the usual validation error format and names the `type` field.

### Tests and documentation

Done when:

- Tests cover the filter.
- `docs/openapi.yaml` documents the filter in the same change (`PRD.md` rules 20 and 21).
- `PRD.md` describes the filter in "Main features" and in "Business rules".

## Edge cases

- The user has no items of the requested type: 200 with an empty list, and `totalItems` and `totalPages` are 0.
- The user has items of the type, but none with the requested status: the same result, 200 with an empty list and zero totals.
- The requested page is after the last page: 200 with an empty list, and the totals show the real number of matching items and pages.
- Items with the same title and different types (`PRD.md` rule 9): only the items of the requested type are in the list.
- Another user has items of the requested type: they are not in the list and not in the totals (`PRD.md` rule 16).

## Out of scope

- Filtering by several types in one request.
- The number of items of each type in the response.
- Sorting by type.
- Search by title.

## Open questions

1. What is the name of the query parameter? Proposed: `type`, the same as the item field. The product owner has not confirmed it.
2. What happens when a request repeats the same type, such as `book` twice: 400, like several different types, or the same result as `book` once?
3. Does the response show which type filter was applied, or does its format stay as it is now?
4. What is the exact wording of the new `PRD.md` rule, and does it extend rule 12 or become a separate rule?
