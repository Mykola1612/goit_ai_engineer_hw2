import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created oldest first: "Planned" is the newest item.
  async function createItems(): Promise<void> {
    const items = [
      { title: "Rated 3", status: "completed", rating: 3 },
      { title: "Old 5", status: "completed", rating: 5 },
      { title: "No rating", status: "completed" },
      { title: "Rated 1", status: "completed", rating: 1 },
      { title: "New 5", status: "completed", rating: 5 },
      { title: "In progress", status: "in_progress" },
      { title: "Planned", status: "planned" },
    ];
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  }

  function titles(res: { body: { items: { title: string }[] } }): string[] {
    return res.body.items.map((item) => item.title);
  }

  it("puts the highest rating first by default, unrated items last", async () => {
    await createItems();

    const res = await agent.get("/media?sortBy=rating");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "New 5",
      "Old 5",
      "Rated 3",
      "Rated 1",
      "Planned",
      "In progress",
      "No rating",
    ]);
  });

  it("puts the lowest rating first, unrated items still last", async () => {
    await createItems();

    const res = await agent.get("/media?sortBy=rating&order=asc");

    expect(titles(res)).toEqual([
      "Rated 1",
      "Rated 3",
      "New 5",
      "Old 5",
      "Planned",
      "In progress",
      "No rating",
    ]);
  });

  it("returns the same order for order=desc as without order", async () => {
    await createItems();

    const withOrder = await agent.get("/media?sortBy=rating&order=desc");
    const withoutOrder = await agent.get("/media?sortBy=rating");

    expect(titles(withOrder)).toEqual(titles(withoutOrder));
  });

  it("sorts together with the status filter", async () => {
    await createItems();

    const res = await agent.get("/media?sortBy=rating&status=completed");

    expect(titles(res)).toEqual([
      "New 5",
      "Old 5",
      "Rated 3",
      "Rated 1",
      "No rating",
    ]);
    expect(res.body).toMatchObject({ totalItems: 5 });
  });

  it("splits the sorted list into pages without gaps or repeats", async () => {
    await createItems();

    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        agent.get(`/media?sortBy=rating&perPage=3&page=${page}`),
      ),
    );
    const all = await agent.get("/media?sortBy=rating");

    expect(pages.flatMap(titles)).toEqual(titles(all));
    expect(pages[0]?.body).toMatchObject({ totalItems: 7, totalPages: 3 });
  });

  it("returns an empty list", async () => {
    const res = await agent.get("/media?sortBy=rating");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });

  it.each([
    ["sortBy=title", "sortBy"],
    ["sortBy=Rating", "sortBy"],
    ["sortBy=rating&order=up", "order"],
    ["sortBy=rating&order=DESC", "order"],
    ["order=asc", "order"],
  ])("rejects %s", async (query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("GET /media filtered by type", () => {
  // Created oldest first: "Hades" is the newest item.
  async function createItems(): Promise<void> {
    const items = [
      { title: "Dune", type: "book", status: "completed", rating: 3 },
      { title: "Dune", type: "movie", status: "completed", rating: 4 },
      { title: "1984", type: "book", status: "completed", rating: 5 },
      { title: "Dark", type: "series" },
      { title: "Foundation", type: "book" },
      { title: "Hades", type: "game" },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  }

  function labels(res: {
    body: { items: { title: string; type: string }[] };
  }): string[] {
    return res.body.items.map((item) => `${item.type}: ${item.title}`);
  }

  it.each([
    ["book", ["book: Foundation", "book: 1984", "book: Dune"]],
    ["movie", ["movie: Dune"]],
    ["series", ["series: Dark"]],
    ["game", ["game: Hades"]],
  ])("lists only the %s items, newest first", async (type, expected) => {
    await createItems();

    const res = await agent.get(`/media?type=${type}`);

    expect(res.status).toBe(200);
    expect(labels(res)).toEqual(expected);
    expect(res.body).toMatchObject({
      totalItems: expected.length,
      totalPages: 1,
    });
  });

  it("lists all types, newest first, without the filter", async () => {
    await createItems();

    const res = await agent.get("/media");

    expect(labels(res)).toEqual([
      "game: Hades",
      "book: Foundation",
      "series: Dark",
      "book: 1984",
      "movie: Dune",
      "book: Dune",
    ]);
  });

  it("combines with the status filter", async () => {
    await createItems();

    const res = await agent.get("/media?type=book&status=completed");

    expect(labels(res)).toEqual(["book: 1984", "book: Dune"]);
    expect(res.body).toMatchObject({ totalItems: 2 });
  });

  it.each([
    ["desc", ["book: 1984", "book: Dune", "book: Foundation"]],
    ["asc", ["book: Dune", "book: 1984", "book: Foundation"]],
  ])("keeps the rating order (%s)", async (order, expected) => {
    await createItems();

    const res = await agent.get(
      `/media?type=book&sortBy=rating&order=${order}`,
    );

    expect(labels(res)).toEqual(expected);
  });

  it("paginates the filtered list", async () => {
    await createItems();

    const res = await agent.get("/media?type=book&perPage=2&page=2");

    expect(labels(res)).toEqual(["book: Dune"]);
    expect(res.body).toMatchObject({ totalItems: 3, totalPages: 2 });
  });

  it("returns an empty page with the real totals after the last page", async () => {
    await createItems();

    const res = await agent.get("/media?type=book&perPage=2&page=3");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 3,
      totalPages: 2,
    });
  });

  it.each([
    ["the user has no items of the type", "type=game"],
    ["no item of the type has the status", "type=book&status=completed"],
  ])("returns an empty list when %s", async (_case, query) => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it.each([
    "type=podcast",
    "type=",
    "type=Book",
    "type=book&type=movie",
    "type=book&type=book",
  ])("rejects %s", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty("errors.type");
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("does not list or count another user's items of the requested type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
      totalPages: 1,
    });
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
