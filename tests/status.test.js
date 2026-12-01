import test from "node:test";
import assert from "node:assert/strict";
import status from "../api/status.js";

function readStatus(headers = {}) {
  return status({ method: "GET", headers }, {
    setHeader() {},
    status(code) {
      return { json: (body) => ({ code, body }) };
    },
  });
}

test("status lets the browser verify a configured access key without exposing it", (t) => {
  const previous = process.env.APP_ACCESS_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.APP_ACCESS_KEY;
    else process.env.APP_ACCESS_KEY = previous;
  });

  delete process.env.APP_ACCESS_KEY;
  assert.equal(readStatus().body.accessRequired, false);
  process.env.APP_ACCESS_KEY = "test-access-key";
  const probe = readStatus();
  assert.equal(probe.code, 200);
  assert.equal(probe.body.accessRequired, true);
  assert.equal(readStatus({ "x-access-key": "wrong" }).code, 401);
  const verified = readStatus({ "x-access-key": "test-access-key" });
  assert.deepEqual(verified, probe);
  assert.doesNotMatch(JSON.stringify(verified), /test-access-key/);
});
