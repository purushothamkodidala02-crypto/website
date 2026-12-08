import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { shouldAllowDrawerScroll } from "../lib/ui/drawer-scroll-lock.ts";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("shouldAllowDrawerScroll blocks background and boundary scroll chaining", () => {
  const scrollableBounds = { scrollTop: 40, scrollHeight: 500, clientHeight: 300 };
  const nonOverflowingBounds = { scrollTop: 0, scrollHeight: 280, clientHeight: 300 };

  // Any touch or wheel outside the drawer's scroll container (e.g. dimmed backdrop) is blocked
  assert.equal(shouldAllowDrawerScroll(false, scrollableBounds, 10), false);
  assert.equal(shouldAllowDrawerScroll(false, scrollableBounds, -10), false);

  // Inside a non-overflowing side panel list, scrolling is blocked so it cannot chain to the page behind
  assert.equal(shouldAllowDrawerScroll(true, nonOverflowingBounds, 10), false);
  assert.equal(shouldAllowDrawerScroll(true, nonOverflowingBounds, -10), false);

  // Inside an overflowing list in the middle of its scroll range, scrolling is allowed
  assert.equal(shouldAllowDrawerScroll(true, scrollableBounds, 10), true);
  assert.equal(shouldAllowDrawerScroll(true, scrollableBounds, -10), true);

  // At top boundary, scrolling further up is blocked; scrolling down is allowed
  assert.equal(
    shouldAllowDrawerScroll(true, { scrollTop: 0, scrollHeight: 500, clientHeight: 300 }, -10),
    false,
  );
  assert.equal(
    shouldAllowDrawerScroll(true, { scrollTop: 0, scrollHeight: 500, clientHeight: 300 }, 10),
    true,
  );

  // At bottom boundary, scrolling further down is blocked; scrolling up is allowed
  assert.equal(
    shouldAllowDrawerScroll(true, { scrollTop: 200, scrollHeight: 500, clientHeight: 300 }, 10),
    false,
  );
  assert.equal(
    shouldAllowDrawerScroll(true, { scrollTop: 200, scrollHeight: 500, clientHeight: 300 }, -10),
    true,
  );
});

test("public and admin side panels wire scroll locking, backdrop touch isolation, and inert closed states", async () => {
  const [publicMenu, adminNav, scrollLock] = await Promise.all([
    read("components/site/PublicNavigationMenu.tsx"),
    read("components/admin/AdminNavigation.tsx"),
    read("lib/ui/drawer-scroll-lock.ts"),
  ]);

  for (const [label, source] of [
    ["PublicNavigationMenu", publicMenu],
    ["AdminNavigation", adminNav],
  ]) {
    assert.match(source, /useDrawerScrollLock/, `${label} must lock root scrolling while open`);
    assert.match(source, /useBackdropTapGuard/, `${label} must ignore accidental drag-clicks on backdrop`);
    assert.match(source, /overscroll-none touch-none/, `${label} backdrop must disable touch panning/overscroll`);
    assert.match(source, /overscroll-contain touch-none/, `${label} panel must block default touch panning outside scrollable links`);
    assert.match(source, /overscroll-contain/, `${label} scroll area must contain vertical scrolling`);
    assert.match(source, /focus\(\{\s*preventScroll:\s*true\s*\}\)/, `${label} focus must not scroll background`);
  }

  assert.match(scrollLock, /body\.style\.position = "fixed"/);
  assert.match(scrollLock, /container\.style\.touchAction = canScroll \? "pan-y" : "none"/);
  assert.match(adminNav, /inert=\{!mobileOpen\}/);
  assert.match(publicMenu, /inert=\{!open\}/);
});
