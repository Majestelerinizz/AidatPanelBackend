import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { buildApp } from "../src/app.js";

test("GET /api/v1/health", async () => {
  const app = buildApp();
  const res = await request(app).get("/api/v1/health").expect(200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.service, "aidatpanel-api");
});
