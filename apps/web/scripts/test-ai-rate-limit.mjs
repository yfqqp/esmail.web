import assert from "node:assert/strict";
import test from "node:test";
import {
  AiRateLimitError,
  AiRateLimitStoreError,
  createAiRateLimiter,
  createInMemoryAiRateLimitStore
} from "../lib/ai/ai-rate-limiter.mjs";

const limits = Object.fromEntries(["draft-content", "translate", "summarize", "seo-metadata"].map((task) => [
  task, { limit: task === "draft-content" ? 2 : 4, windowMs: 10_000 }
]));
const clock = (() => { let now = 1_000_000; return { now: () => now, advance: (ms) => { now += ms; } }; })();

function setup({ maxKeys = 100 } = {}) {
  const store = createInMemoryAiRateLimitStore({ maxKeys });
  const limiter = createAiRateLimiter({ store, limits, clock: clock.now });
  return { store, limiter };
}

test("enforces independent sliding-window budgets per actor and task", async () => {
  const { limiter } = setup();
  assert.equal((await limiter.consume({ actorId: "owner-a", task: "draft-content" })).remaining, 1);
  assert.equal((await limiter.consume({ actorId: "owner-a", task: "draft-content" })).remaining, 0);
  await assert.rejects(() => limiter.consume({ actorId: "owner-a", task: "draft-content" }), AiRateLimitError);
  assert.equal((await limiter.consume({ actorId: "owner-b", task: "draft-content" })).remaining, 1);
  assert.equal((await limiter.consume({ actorId: "owner-a", task: "translate" })).remaining, 3);
});

test("releases capacity as requests age out of the sliding window", async () => {
  const { limiter } = setup();
  await limiter.consume({ actorId: "window-user", task: "draft-content" });
  await limiter.consume({ actorId: "window-user", task: "draft-content" });
  await assert.rejects(() => limiter.consume({ actorId: "window-user", task: "draft-content" }), AiRateLimitError);
  clock.advance(10_001);
  assert.equal((await limiter.consume({ actorId: "window-user", task: "draft-content" })).remaining, 1);
});

test("returns a bounded retry delay for a limited actor", async () => {
  const { limiter } = setup();
  await limiter.consume({ actorId: "retry-user", task: "draft-content" });
  await limiter.consume({ actorId: "retry-user", task: "draft-content" });
  await assert.rejects(() => limiter.consume({ actorId: "retry-user", task: "draft-content" }), (error) => {
    assert.ok(error instanceof AiRateLimitError);
    assert.ok(error.retryAfterSeconds >= 1 && error.retryAfterSeconds <= 10);
    return true;
  });
});

test("fails closed when the shared store fails or returns malformed decisions", async () => {
  for (const store of [
    { async consume() { throw new Error("database credentials leaked"); } },
    { async consume() { return { allowed: "yes" }; } },
    { async consume() { return { allowed: false, retryAfterSeconds: 9999 }; } }
  ]) {
    const limiter = createAiRateLimiter({ store, limits, clock: clock.now });
    await assert.rejects(() => limiter.consume({ actorId: "fail-closed", task: "translate" }), AiRateLimitStoreError);
  }
});

test("rejects malformed actors, task names, policies and store capacity", async () => {
  const { limiter } = setup();
  await assert.rejects(() => limiter.consume({ actorId: "", task: "draft-content" }), TypeError);
  await assert.rejects(() => limiter.consume({ actorId: "x", task: "unknown" }), TypeError);
  assert.throws(() => createAiRateLimiter({ store: { consume() {} }, limits: { ...limits, extra: { limit: 1, windowMs: 1000 } } }), TypeError);
  const tiny = setup({ maxKeys: 1 }).limiter;
  await tiny.consume({ actorId: "first", task: "draft-content" });
  await assert.rejects(() => tiny.consume({ actorId: "second", task: "draft-content" }), AiRateLimitStoreError);
});

test("does not share rate buckets between tasks for the same actor", async () => {
  const { limiter } = setup();
  await limiter.consume({ actorId: "multi-task", task: "draft-content" });
  await limiter.consume({ actorId: "multi-task", task: "draft-content" });
  await assert.rejects(() => limiter.consume({ actorId: "multi-task", task: "draft-content" }), AiRateLimitError);
  assert.equal((await limiter.consume({ actorId: "multi-task", task: "seo-metadata" })).remaining, 3);
});

test("keeps the production store contract atomic and provider-agnostic", async () => {
  let input;
  const limiter = createAiRateLimiter({
    store: { async consume(value) { input = value; return { allowed: true, remaining: 7 }; } },
    limits,
    clock: () => 1_234_000
  });
  const result = await limiter.consume({ actorId: "owner-1", task: "summarize" });
  assert.equal(result.remaining, 7);
  assert.deepEqual(input, {
    actorId: "owner-1", task: "summarize", limit: 4, windowMs: 10_000, now: 1_234_000
  });
});
