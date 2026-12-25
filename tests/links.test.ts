import assert from "node:assert/strict";
import { test } from "node:test";
import "./setup";
import { resolveNotificationTarget } from "../utils/notificationLink";
import { sanitizeOfflineBlogHtml } from "../utils/sanitizeOfflineBlogHtml";
import { extractSlugFromUrl, isBlogPostDetailUrl } from "../utils/blogUrl";

const site = "https://www.tinnitushelp.me";

test("a notification opens the matching tab inside the app", () => {
  assert.deepEqual(
    resolveNotificationTarget({ type: "post", url: `${site}/blog/sleep` }),
    { pathname: "/(tabs)/posts", url: `${site}/blog/sleep?isApp=true` },
  );
  assert.deepEqual(resolveNotificationTarget({ url: `${site}/zen/rain?x=1` }), {
    pathname: "/(tabs)/sounds",
    url: `${site}/zen/rain?x=1&isApp=true`,
  });
});

test("a notification can never open someone else's site", () => {
  for (const url of [
    "https://example.com/blog/sleep",
    "https://www.tinnitushelp.me.example.com/blog/sleep",
    "https://www.tinnitushelp.me@example.com/blog/sleep",
    "https://example.com/@www.tinnitushelp.me/blog",
    "http://www.tinnitushelp.me/blog/sleep",
    "javascript:alert(1)",
  ]) {
    assert.equal(resolveNotificationTarget({ type: "post", url }), null, url);
  }
  for (const payload of [null, "text", {}, { type: "post" }, { url: 5 }]) {
    assert.equal(resolveNotificationTarget(payload), null);
  }
});

test("only single articles of our own site can be saved", () => {
  assert.equal(extractSlugFromUrl(`${site}/blog/sleep/`), "sleep");
  assert.equal(extractSlugFromUrl(`${site}/blog`), null);
  assert.equal(extractSlugFromUrl("https://tinnitushelp.me.example.com/blog/sleep"), null);
  assert.equal(isBlogPostDetailUrl(`${site}/blog/sleep?isApp=true`), true);
  assert.equal(isBlogPostDetailUrl(`${site}/zen/rain`), false);
  assert.equal(isBlogPostDetailUrl("not a url"), false);
});

test("an offline article keeps its text and loses links and page chrome", () => {
  const html = [
    '<a href="/blog?page=2">All posts</a>',
    "<h1>Sleep</h1><div><p>1 June</p><p>200 views</p></div>",
    '<p>Read <a href="/blog/x">this <b>guide</b></a> first.</p>',
    '<div class="MuiGrid-grid-md-4"><p>Popular posts</p></div>',
  ].join("");
  assert.equal(
    sanitizeOfflineBlogHtml(html),
    "<h1>Sleep</h1><p>Read this <b>guide</b> first.</p>",
  );
});
