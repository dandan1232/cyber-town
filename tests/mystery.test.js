import test from "node:test";
import assert from "node:assert/strict";
import { advanceMystery, normalizeMystery } from "../src/mystery.js";

const inspect = { type: "inspect" };
const paw = { type: "paw" };
const replay = { type: "replay" };
const end = id => ({ type: "end", id });
const ask = id => ({ type: "ask", id });
const questionAll = state => ["product", "designer", "engineer"]
  .reduce((current, id) => advanceMystery(current, ask(id)), state);

test("old saves start fresh and unsupported choices or incomplete endings are discarded", () => {
  const initial = normalizeMystery();
  assert.deepEqual(initial, { inspected: false, paw: false, asked: [], ending: null, endings: [] });
  assert.deepEqual(normalizeMystery({
    inspected: "yes", asked: ["designer"], paw: 1, ending: "stairs", endings: ["constructor"],
  }), initial);
  const partial = normalizeMystery({
    inspected: true, asked: ["nobody", "engineer", "engineer"], ending: "cat", endings: ["lift", "lift"],
  });
  assert.deepEqual(partial, { ...initial, inspected: true, asked: ["engineer"], endings: ["lift"] });
  const complete = questionAll(advanceMystery(initial, inspect));
  assert.equal(normalizeMystery({ ...complete, ending: "cat" }).ending, null);
});

test("inspect first, collect all three witnesses in any order and choose an ending only once", () => {
  const initial = normalizeMystery();
  assert.equal(advanceMystery(initial, ask("product")), initial);
  const examined = advanceMystery(initial, inspect);
  assert.equal(advanceMystery(examined, inspect), examined);
  assert.equal(advanceMystery(examined, ask("constructor")), examined);
  const partial = advanceMystery(examined, ask("designer"));
  assert.equal(advanceMystery(partial, ask("designer")), partial);
  assert.equal(advanceMystery(partial, end("stairs")), partial);
  const ready = questionAll(partial);
  assert.deepEqual(ready.asked, ["engineer", "product", "designer"]);
  for (const id of ["cat", "toString", "unknown"]) assert.equal(advanceMystery(ready, end(id)), ready);
  for (const id of ["stairs", "lift"]) {
    const outcome = advanceMystery(ready, end(id));
    assert.equal(outcome.ending, id);
    assert.deepEqual(outcome.endings, [id]);
    assert.equal(advanceMystery(outcome, end("lift")), outcome);
    assert.equal(advanceMystery(outcome, paw), outcome);
    assert.deepEqual(normalizeMystery(outcome), outcome);
  }
});

test("finding the second page as the cat works before or after questioning colleagues", () => {
  const first = advanceMystery(normalizeMystery(), paw);
  assert.ok(first.paw && first.inspected);
  assert.equal(advanceMystery(first, paw), first);
  const ready = questionAll(advanceMystery(normalizeMystery(), inspect));
  const withCat = advanceMystery(ready, paw);
  assert.deepEqual(questionAll(first), withCat);
  const finished = advanceMystery(withCat, end("cat"));
  assert.equal(finished.ending, "cat");
  const reset = advanceMystery(finished, replay);
  assert.deepEqual(reset, { ...normalizeMystery(), endings: ["cat"] });
  assert.equal(advanceMystery(reset, replay), reset);
  const second = advanceMystery(questionAll(advanceMystery(reset, inspect)), end("stairs"));
  assert.deepEqual(new Set(second.endings), new Set(["cat", "stairs"]));
  assert.equal(second.ending, "stairs");
});
