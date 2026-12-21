import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import type { Database } from "../src/types.js";

process.env.AUTH_TOKENS_JSON = JSON.stringify({
  "admin-token": { role: "admin" },
  "steward-a": {
    role: "steward",
    communityId: "00000000-0000-4000-8000-000000000001",
  },
});

function mockDb(rows: object[] = []): Database {
  return {
    query: async (sql: string, values?: unknown[]) => ({
      rowCount: rows.length,
      rows,
      command: "",
      oid: 0,
      fields: [],
    }),
    connect: async () => {
      throw new Error("Mock pool cannot connect");
    },
  } as Database;
}

describe("Indigenous database ecosystem", () => {
  it("reports healthy", async () => {
    const app = createApp(mockDb());
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("requires a role to create a community", async () => {
    const app = createApp(mockDb());
    const response = await request(app).post("/communities").send({
      name: "Test Community",
    });
    expect(response.status).toBe(401);
  });

  it("allows an administrator to create a community", async () => {
    const app = createApp(mockDb([{
      id: "00000000-0000-4000-8000-000000000001",
      name: "Test Community",
      description: null,
      created_at: new Date(),
    }]));
    const response = await request(app)
      .post("/communities")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Test Community" });
    expect(response.status).toBe(201);
  });

  it("blocks a steward from creating records for another community", async () => {
    const app = createApp(mockDb());
    const response = await request(app)
      .post("/records")
      .set("Authorization", "Bearer steward-a")
      .send({
        communityId: "00000000-0000-4000-8000-000000000002",
        title: "Community archive",
      });
    expect(response.status).toBe(403);
  });
});
