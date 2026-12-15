import assert from "node:assert/strict";
import test from "node:test";
import { advancePlane, hasPlaneReply, normalizePlane, planeFlight } from "../src/plane.js";

const blank = normalizePlane();
const throwPlane = (prev, day, power = 64) => advancePlane(prev, {
  type: "send", day, weather: "clear", previous: prev.sent?.id ?? 0,
  angle: 36, power, note: 1,
}, day, "clear");
const read = (prev, day, id) => advancePlane(prev, { type: "read", id }, day, "clear");

test("daily wind and weather affect the paper plane, and all windows stay in reach", () => {
  for (let day = 1; day <= 10; day++) {
    for (const weather of ["clear", "rain", "storm", "snow"]) {
      const rooms = new Set();
      for (const power of [10, 64, 100]) {
        const { recipient, at } = planeFlight({ day, weather, angle: 36, power });
        rooms.add(recipient.room);
        assert.deepEqual(at(0), { x: 16, y: 60 });
        assert.equal(at(1).y, 86);
        assert.ok(at(1).x >= 28 && at(1).x < 240);
      }
      assert.equal(rooms.size, 3, `${day}, ${weather}`);
    }
  }
  const flight = { angle: 30, power: 72, day: 20, weather: "clear" };
  const distance = patch => planeFlight({ ...flight, ...patch }).at(1).x;
  assert.ok(distance({}) > distance({ day: 21 }));
  assert.ok(distance({}) > distance({ weather: "rain" }));
  assert.ok(distance({}) > distance({ angle: 5 }));
});

test("only today's last flight earns a reply, preserved when sending another day", () => {
  const first = throwPlane(blank, 3);
  const retry = throwPlane(first, 3, 10);
  assert.equal(retry.prior, null);
  assert.equal(hasPlaneReply(retry, 3), false);
  assert.equal(read(retry, 3, retry.sent.id), retry);
  assert.equal(hasPlaneReply(retry, 4), true);
  const next = throwPlane(retry, 4);
  assert.deepEqual(next.prior, retry.sent);
  assert.equal(hasPlaneReply(next, 4), true);
  assert.equal(read(next, 4, first.sent.id), next);
  const opened = read(next, 4, retry.sent.id);
  assert.equal(hasPlaneReply(opened, 4), false);
  assert.equal(opened.prior.read, true);
  assert.deepEqual(normalizePlane(JSON.parse(JSON.stringify(opened))), opened);
  assert.equal(hasPlaneReply(opened, 20), true);
  assert.equal(hasPlaneReply(read(opened, 20, next.sent.id), 20), false);
});

test("a stale send or read cannot overwrite a newer flight", () => {
  const flight = throwPlane(blank, 7);
  const stale = { ...flight.sent, type: "send", previous: 0 };
  assert.equal(advancePlane(flight, stale, 7, "clear"), flight);
  assert.equal(advancePlane(blank, stale, 8, "clear"), blank);
  assert.equal(advancePlane(blank, stale, 7, "storm"), blank);
  const opened = read(flight, 8, flight.sent.id);
  assert.equal(opened.sent.read, true);
  assert.equal(read(opened, 8, flight.sent.id), opened);
  assert.equal(throwPlane(opened, 6), opened);
});

test("import validation drops untrusted weather, control values and arbitrary text", () => {
  const { sent } = throwPlane(blank, 6);
  for (const patch of [{ power: -1 }, { angle: 80 }, { day: null }, { weather: "constructor" }, { note: [] }]) {
    assert.deepEqual(normalizePlane({ sent: { ...sent, ...patch } }), blank);
  }
  assert.deepEqual(normalizePlane({ sent: { ...sent, text: "hide this" }, prior: sent }), { sent, prior: null });
});
