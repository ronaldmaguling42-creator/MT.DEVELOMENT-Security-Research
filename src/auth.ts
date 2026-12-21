import type { Request, RequestHandler } from "express";
import type { Principal } from "./types.js";

export type AuthPrincipal = Principal & { token: string };

export function parseAuthTokens(raw = process.env.AUTH_TOKENS_JSON ?? "{}") {
  try {
    return JSON.parse(raw) as Record<string, Omit<AuthPrincipal, "token">>;
  } catch {
    return {};
  }
}

export function optionalAuth(): RequestHandler {
  const tokens = parseAuthTokens();
  return (req, _res, next) => {
    const header = req.header("authorization");
    if (header?.startsWith("Bearer ")) {
      const token = header.slice(7);
      const identity = tokens[token];
      if (identity) {
        (req as Request & { principal?: AuthPrincipal }).principal = {
          ...identity,
          id: token,
          token,
        };
      }
    }
    next();
  };
}

export function requireRole(...roles: Principal["role"][]): RequestHandler {
  return (req, res, next) => {
    const principal = (req as Request & { principal?: AuthPrincipal }).principal;
    if (!principal || !roles.includes(principal.role)) {
      res.status(401).json({ error: "Authentication or role insufficient" });
      return;
    }
    next();
  };
}
