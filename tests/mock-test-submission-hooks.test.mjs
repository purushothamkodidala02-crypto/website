import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("StudentTestRunner declares all React hooks before any early return", async () => {
  const source = await readFile(
    new URL("../app/mock-tests/[id]/StudentTestRunner.tsx", import.meta.url),
    "utf8",
  );

  const runnerStart = source.indexOf("export function StudentTestRunner");
  const runnerEnd = source.indexOf("function QuestionNavigator");
  assert.ok(runnerStart !== -1 && runnerEnd > runnerStart, "StudentTestRunner body should be found");

  const runnerBody = source.slice(runnerStart, runnerEnd);
  const firstEarlyReturn = runnerBody.search(/\bif\s*\(\s*(?:isDisplaced|submission)\s*\)\s*\{/);
  assert.ok(firstEarlyReturn !== -1, "Expected early returns for displaced/submission states");

  const afterEarlyReturn = runnerBody.slice(firstEarlyReturn);
  assert.doesNotMatch(
    afterEarlyReturn,
    /\b(?:useState|useEffect|useLayoutEffect|useMemo|useCallback|useRef|useSyncExternalStore)\s*\(/,
    "No React hooks may be called after early returns in StudentTestRunner",
  );
});
