import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { type Request, type Response, Router } from "express";

const require = createRequire(import.meta.url);

const SPEC_PATH = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);

// Only the Swagger UI files the page loads. The package also ships a demo
// page, which must stay unreachable.
const ASSETS = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "favicon-16x16.png",
  "favicon-32x32.png",
] as const;

// No external URLs: the page must work without internet access.
// `validatorUrl: null` turns off the call to the public spec validator.
// The plugin hides the Authorize buttons: the browser sends the session
// cookie by itself after a login on the page.
const PAGE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>mediateka-api docs</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
    <link rel="icon" type="image/png" href="/docs/favicon-32x32.png" sizes="32x32" />
    <link rel="icon" type="image/png" href="/docs/favicon-16x16.png" sizes="16x16" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script>
      const hideAuthorize = () => ({
        wrapComponents: {
          authorizeBtn: () => () => null,
          authorizeOperationBtn: () => () => null,
        },
      });
      window.ui = SwaggerUIBundle({
        url: "/docs/openapi.yaml",
        dom_id: "#swagger-ui",
        validatorUrl: null,
        presets: [SwaggerUIBundle.presets.apis],
        plugins: [hideAuthorize],
      });
    </script>
  </body>
</html>
`;

export const docsRouter = Router();

docsRouter.get("/", (_req: Request, res: Response) => {
  res.type("html").send(PAGE);
});

docsRouter.get("/openapi.yaml", (_req: Request, res: Response) => {
  res.sendFile(SPEC_PATH);
});

for (const asset of ASSETS) {
  const assetPath = require.resolve(`swagger-ui-dist/${asset}`);
  docsRouter.get(`/${asset}`, (_req: Request, res: Response) => {
    res.sendFile(assetPath);
  });
}
