import express, { type Request, type Response, type NextFunction } from "express";
import helmet from "helmet";
import { z } from "zod";
import { optionalAuth, requireRole, type AuthPrincipal } from "./auth.js";
import type { Database } from "./types.js";

type AuthRequest = Request & { principal?: AuthPrincipal };

const communitySchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional(),
});

const recordSchema = z.object({
  communityId: z.uuid(),
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(20000).optional(),
  language: z.string().trim().max(100).optional(),
  culturalProtocol: z.string().trim().max(5000).optional(),
  originNote: z.string().trim().max(5000).optional(),
  sourceRecordId: z.string().trim().max(300).optional(),
  sensitivity: z.enum(["public", "community", "restricted"]).default("restricted"),
  consentStatus: z.enum(["pending", "granted", "revoked"]).default("pending"),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  stewardName: z.string().trim().max(200).optional(),
});

function audit(db: Database, principal: AuthPrincipal | undefined, action: string, metadata: object) {
  return db.query(
    `INSERT INTO audit_events (actor, action, community_id, metadata)
     VALUES ($1, $2, $3, $4)`,
    [principal?.id ?? "anonymous", action, principal?.communityId ?? null, JSON.stringify(metadata)],
  );
}

export function createApp(db: Database) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "256kb" }));
  app.use(optionalAuth());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/communities", requireRole("admin"), async (req: AuthRequest, res, next) => {
    try {
      const parsed = communitySchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid community", issues: parsed.error.issues });
      const result = await db.query(
        `INSERT INTO communities (name, description) VALUES ($1, $2)
         RETURNING id, name, description, created_at`,
        [parsed.data.name, parsed.data.description ?? null],
      );
      await audit(db, req.principal, "community.created", { communityId: result.rows[0].id });
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/communities", async (_req, res, next) => {
    try {
      const result = await db.query(
        `SELECT id, name, description, created_at FROM communities ORDER BY name`,
      );
      res.json({ communities: result.rows });
    } catch (error) {
      next(error);
    }
  });

  app.post("/records", requireRole("admin", "steward"), async (req: AuthRequest, res, next) => {
    try {
      const parsed = recordSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid record", issues: parsed.error.issues });
      const principal = req.principal!;
      if (principal.role === "steward" && principal.communityId !== parsed.data.communityId) {
        return res.status(403).json({ error: "Stewards cannot create records for another community" });
      }
      const result = await db.query(
        `INSERT INTO knowledge_records (
           community_id, title, description, language, cultural_protocol, origin_note,
           source_record_id, sensitivity, consent_status, status, steward_name
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          parsed.data.communityId, parsed.data.title, parsed.data.description ?? null,
          parsed.data.language ?? null, parsed.data.culturalProtocol ?? null,
          parsed.data.originNote ?? null, parsed.data.sourceRecordId ?? null,
          parsed.data.sensitivity, parsed.data.consentStatus, parsed.data.status,
          parsed.data.stewardName ?? null,
        ],
      );
      await audit(db, principal, "record.created", { recordId: result.rows[0].id });
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/communities/:communityId/records", async (req: AuthRequest, res, next) => {
    try {
      const principal = req.principal;
      let values: unknown[] = [req.params.communityId];
      let where: string;
      if (principal?.role === "admin") {
        where = "community_id = $1";
      } else if (principal?.role === "steward" && principal.communityId === req.params.communityId) {
        where = "community_id = $1";
      } else if (principal?.role === "member" && principal.communityId === req.params.communityId) {
        where = "community_id = $1 AND status = 'published' AND consent_status = 'granted' AND sensitivity IN ('public', 'community')";
      } else {
        where = "community_id = $1 AND status = 'published' AND consent_status = 'granted' AND sensitivity = 'public'";
      }
      const result = await db.query(
        `SELECT id, community_id, title, description, language, cultural_protocol,
                origin_note, source_record_id, sensitivity, consent_status, status,
                steward_name, created_at, updated_at
         FROM knowledge_records
         WHERE ${where}
         ORDER BY created_at DESC`,
        values,
      );
      res.json({ records: result.rows });
    } catch (error) {
      next(error);
    }
  });

  app.get("/records/:recordId", async (req: AuthRequest, res, next) => {
    try {
      const result = await db.query("SELECT * FROM knowledge_records WHERE id = $1", [req.params.recordId]);
      const record = result.rows[0];
      if (!record) return res.status(404).json({ error: "Record not found" });
      const principal = req.principal;
      const allowed = principal?.role === "admin"
        || (principal?.role === "steward" && principal.communityId === record.community_id)
        || (principal?.role === "member"
          && principal.communityId === record.community_id
          && record.status === "published"
          && record.consent_status === "granted"
          && record.sensitivity === "community");
      const publicRecord = record.status === "published"
        && record.consent_status === "granted"
        && record.sensitivity === "public";
      if (!allowed && !publicRecord) return res.status(404).json({ error: "Record not found" });
      res.json(record);
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
