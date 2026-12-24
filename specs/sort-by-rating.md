# Feature spec: sort the media list by rating

Roadmap item: "sort the media list by rating". The product owner confirmed every rule in "Behavior", "Edge cases" and "Out of scope". The rules about rating itself (who can have one, its range) come from `PRD.md` rules 2, 3 and 6. This spec does not change them.

## Goal

A user can see their media list ordered by rating, from the highest or from the lowest, so the best or the worst items come first. The list keeps every other feature it has now: the status filter and pagination.

## Behavior

### Turning sorting on

Done when:

- `GET /media` sorts by rating only when the client asks for it.
- A request without a sort request returns the list in the current order: by creation date, newest first (`PRD.md` rule 12).
- The client can choose the direction: highest rating first or lowest rating first.
- A sort-by-rating request without a direction returns the highest rating first.

### Order of the items

Done when:

- Items with a rating come first, ordered by rating in the chosen direction.
- Items without a rating stay in the list and come last, in both directions.
- Items with the same rating are ordered by creation date, newest first.
- Items without a rating are also ordered by creation date, newest first.
- The date order is the same in both directions; the direction changes only the order of the ratings.
- The order is stable: a page request repeated with the same data returns the same items in the same order, and no item appears on two pages or on none.

### Together with the other list features

Done when:

- Sorting by rating works together with the status filter: the list holds only the items with that status, in rating order.
- Sorting by rating works together with pagination: `page` and `perPage` keep their limits and defaults, and `totalItems` and `totalPages` count the same items as without sorting.

### Invalid input

Done when:

- An invalid sort value or an invalid direction value returns 400 in the usual format `{ message, errors: { field: [...] } }`.
- An invalid value never falls back to the default order without an error.

### Documentation

Done when:

- `docs/openapi.yaml` documents the new query parameters of `GET /media`: their allowed values, the default direction, the position of items without a rating, the date order within equal ratings, and the 400 response for invalid values (`PRD.md` rules 20 and 21).
- The description of `GET /media` no longer says that the list is always sorted newest first.
- `PRD.md` describes sorting by rating as a main feature and as a business rule next to rule 12.

## Edge cases

- Items with status `planned` or `in_progress` never have a rating, so they always come last when sorting by rating.
- A `completed` item without a rating comes last together with the items of other statuses.
- With the status filter `planned` or `in_progress`, no item has a rating: the list sorted by rating has the same order as the default list, newest first.
- A list where no item has a rating is returned in date order, newest first, without an error.
- An empty list returns 200 with no items, the same as without sorting.
- A rating change, or a status change away from `completed` that clears the rating (`PRD.md` rule 6), moves the item to its new place in the rating order on the next request.
- Duplicate titles (`PRD.md` rule 9) need no special handling: items with the same title and rating are ordered by creation date.
- Another user's items never appear in the list, sorted or not (`PRD.md` rule 16).

## Out of scope

- Sorting by any other field: title, type, status, `completedAt`, `updatedAt`.
- A change to the default order of the list.
- Filtering by rating, such as "only 4 and 5". The product owner decided not to build it.
- Filtering by type. It is a separate roadmap item.
- Changes to the rating rules in `PRD.md` rules 2, 3, 6 and 8.

## Decisions

The product owner answered the open questions:

1. The query parameters are `sortBy`, with the only value `rating`, and `order`, with the values `asc` (lowest rating first) and `desc` (highest rating first, the default).
2. `order` without `sortBy` returns 400 with the error on the `order` field.
3. The values are case-sensitive: `sortBy=Rating` and `order=DESC` return 400.
4. The response format does not change: it does not show which sort order was applied.
5. The new rule extends `PRD.md` rule 12; the wording is there.

## Open questions

None.
