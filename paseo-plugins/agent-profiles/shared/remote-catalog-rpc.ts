import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { AgentProfileTemplateSchema } from "./profiles.ts";

export const REMOTE_CATALOG_URL =
  "https://raw.githubusercontent.com/relzhong/agent-toolkit/main/paseo-plugins/agent-profiles/shared/agent-profiles.json";

export const fetchRemoteCatalogRpc = defineRpc({
  name: "profiles.fetch-latest",
  input: z.object({}),
  output: z.discriminatedUnion("ok", [
    z.object({
      ok: z.literal(true),
      profiles: z.array(AgentProfileTemplateSchema).min(1),
      fetchedAt: z.number(),
      sourceUrl: z.string(),
    }),
    z.object({
      ok: z.literal(false),
      error: z.string(),
    }),
  ]),
});
