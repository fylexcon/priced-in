import { test } from "node:test";
import assert from "node:assert/strict";
import { publicRepoUrl } from "./repo-url.mjs";

test("publicRepoUrl: null when unset or blank, so the GitHub link is hidden", () => {
  assert.equal(publicRepoUrl({}), null);
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "  " }), null);
});

test("publicRepoUrl: accepts https GitHub repo URLs only", () => {
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "https://github.com/fylexcon/priced-in" }), "https://github.com/fylexcon/priced-in");
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "https://github.com/fylexcon/priced-in/" }), "https://github.com/fylexcon/priced-in");
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "http://github.com/a/b" }), null);
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "https://evil.example/a/b" }), null);
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "javascript:alert(1)" }), null);
  assert.equal(publicRepoUrl({ PUBLIC_REPO_URL: "https://github.com/a/b/tree/main" }), null);
});
