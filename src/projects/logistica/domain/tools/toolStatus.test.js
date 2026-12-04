import test from "node:test";
import assert from "node:assert/strict";
import { toolStatus } from "./toolStatus.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const ago = (d) => new Date(NOW - d * 864e5).toISOString();

test("toolStatus: fora, calibração e problema", () => {
  assert.equal(toolStatus({ type: "furadeira" }, NOW).problem, false);
  assert.deepEqual(toolStatus({ type: "furadeira", out: { who: "J. Silva", since: ago(2) } }, NOW).out, { who: "J. Silva", days: 2 });
  assert.equal(toolStatus({ type: "furadeira", out: { who: "J. Silva", since: ago(2) } }, NOW).problem, true);
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(170) }, NOW).calibration.status, "due");
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(170) }, NOW).problem, false);
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(200) }, NOW).calibration.status, "expired");
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(200) }, NOW).problem, true);
  assert.equal(toolStatus({ type: "furadeira", calibratedAt: ago(10), calibrationDays: 30 }, NOW).calibration.status, "ok");
  assert.equal(toolStatus({ type: "furadeira" }, NOW).calibration, null);
});
