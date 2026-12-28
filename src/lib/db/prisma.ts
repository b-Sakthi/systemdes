import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { env } from "cloudflare:workers";

function createD1PrismaClient(): PrismaClient {
  const runtimeEnv = env as unknown as { DB?: D1Database };
  if (!runtimeEnv?.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is not configured. Check wrangler.jsonc."
    );
  }
  const adapter = new PrismaD1(runtimeEnv.DB);
  return new PrismaClient({ adapter });
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = createD1PrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
