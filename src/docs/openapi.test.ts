import { readFileSync } from "node:fs";
import SwaggerParser from "@apidevtools/swagger-parser";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { listMediaQuerySchema } from "../media/media.schema.ts";

const SPEC_PATH = "docs/openapi.yaml";

const HTTP_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
] as const;

type Layer = {
  rawPath?: unknown;
  route?: { path: unknown; methods: Record<string, boolean> };
  handle?: { stack?: Layer[] };
};

// Collects "METHOD /path" for every route of an Express 5 router, including
// mounted routers. Path params are written as in OpenAPI: `{id}`.
function collectRoutes(stack: Layer[], prefix: string): string[] {
  return stack.flatMap((layer) => {
    if (layer.route !== undefined) {
      const path = `${prefix}${String(layer.route.path)}`
        .replace(/\/$/, "")
        .replace(/:(\w+)/g, "{$1}");
      return Object.keys(layer.route.methods).map(
        (method) => `${method.toUpperCase()} ${path === "" ? "/" : path}`,
      );
    }
    const nested = layer.handle?.stack;
    if (nested !== undefined && typeof layer.rawPath === "string") {
      return collectRoutes(nested, `${prefix}${layer.rawPath}`);
    }
    return [];
  });
}

function appRoutes(): string[] {
  const stack = (app.router as unknown as { stack: Layer[] }).stack;
  return collectRoutes(stack, "")
    .filter((route) => !/^\w+ \/docs(\/|$)/.test(route))
    .sort();
}

async function specRoutes(): Promise<string[]> {
  const spec = await SwaggerParser.parse(SPEC_PATH);
  const paths: Record<string, object | undefined> = spec.paths ?? {};
  return Object.entries(paths)
    .flatMap(([path, item = {}]) =>
      HTTP_METHODS.filter((method) => method in item).map(
        (method) => `${method.toUpperCase()} ${path}`,
      ),
    )
    .sort();
}

describe("docs/openapi.yaml", () => {
  it("is a valid OpenAPI document", async () => {
    await expect(SwaggerParser.validate(SPEC_PATH)).resolves.toBeDefined();
  });

  it("has the version from package.json", async () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      version: string;
    };
    const spec = await SwaggerParser.parse(SPEC_PATH);

    expect(spec.info.version).toBe(pkg.version);
  });

  it("lists exactly the routes of the app", async () => {
    const routes = appRoutes();

    // Guards the route walker: an empty list would make the check pass.
    expect(routes).toContain("POST /auth/login");
    expect(routes).toContain("PATCH /media/{id}");
    const documented = await specRoutes();
    expect({
      missingInSpec: routes.filter((route) => !documented.includes(route)),
      missingInApp: documented.filter((route) => !routes.includes(route)),
    }).toEqual({ missingInSpec: [], missingInApp: [] });
  });

  // Swagger UI and generated clients send the declared defaults.
  it("declares GET /media query defaults that the API accepts", async () => {
    const spec = (await SwaggerParser.dereference(SPEC_PATH)) as unknown as {
      paths: {
        "/media": {
          get: {
            parameters: {
              name: string;
              in: string;
              schema: { default?: unknown };
            }[];
          };
        };
      };
    };
    const defaults = Object.fromEntries(
      spec.paths["/media"].get.parameters
        .filter(
          (param) => param.in === "query" && param.schema.default !== undefined,
        )
        .map((param) => [param.name, String(param.schema.default)]),
    );

    expect(defaults).toHaveProperty("page");
    expect(listMediaQuerySchema.safeParse(defaults).error).toBeUndefined();
  });
});

describe("GET /docs", () => {
  it("serves the Swagger UI page", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("/docs/openapi.yaml");
  });

  it("serves the same page with a trailing slash", async () => {
    const [plain, slash] = await Promise.all([
      request(app).get("/docs"),
      request(app).get("/docs/"),
    ]);

    expect(slash.status).toBe(200);
    expect(slash.text).toBe(plain.text);
  });

  it("loads nothing from other sites", async () => {
    const res = await request(app).get("/docs");

    expect(res.text).not.toMatch(/https?:\/\//);
  });

  it("serves the files the page needs", async () => {
    const res = await request(app).get("/docs/swagger-ui-bundle.js");

    expect(res.status).toBe(200);
  });

  it("serves the spec", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.text).toBe(readFileSync(SPEC_PATH, "utf8"));
  });

  it("returns the usual 404 for other paths under /docs", async () => {
    const res = await request(app).get("/docs/index.html");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});
