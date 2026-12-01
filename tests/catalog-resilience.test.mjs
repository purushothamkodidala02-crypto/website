import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("catalog loaders retry transient errors, avoid caching failures, and keep stale-while-error fallback", async () => {
  const catalogData = await read("lib/catalog-data.ts");

  assert.match(catalogData, /fetchWithTransientRetry/);
  assert.match(catalogData, /throw new Error\(`Home catalog query failed:/);
  assert.match(catalogData, /throw new Error\(`Mock-test catalog query failed:/);
  assert.match(catalogData, /throw new Error\(`Dashboard catalog query failed:/);
  assert.match(catalogData, /let lastGoodHomeCatalog/);
  assert.match(catalogData, /let lastGoodMockCatalog/);
  assert.match(catalogData, /let lastGoodDashboardCatalog/);
  assert.match(catalogData, /!memMockCatalog\.data\.hasError/);
  assert.match(catalogData, /!memHomeCatalog\.data\.hasStateError/);
});

test("public catalog routes throw on catalog errors so ISR and CDN never cache broken pages or false 404s", async () => {
  const [publicRouteData, mockTestsPage, homePage] = await Promise.all([
    read("lib/public-route-data.ts"),
    read("app/mock-tests/page.tsx"),
    read("app/page.tsx"),
  ]);

  assert.match(publicRouteData, /if \(catalog\.hasError\)[\s\S]*?throw new Error/);
  assert.match(mockTestsPage, /if \(catalog\.hasError\)[\s\S]*?throw new Error/);
  assert.match(homePage, /if \(hasStateError\)[\s\S]*?throw new Error/);
});

test("CSP frame-src permits Google AdSense quality and captcha frames", async () => {
  const proxy = await read("middleware.ts");
  const frameSrcLine = proxy
    .split(/\r?\n/)
    .find((line) => line.includes('"frame-src '));

  assert.ok(frameSrcLine, "Expected frame-src CSP directive in middleware.ts");
  assert.match(frameSrcLine, /https:\/\/\*\.adtrafficquality\.google/);
  assert.match(frameSrcLine, /https:\/\/www\.google\.com/);
});
