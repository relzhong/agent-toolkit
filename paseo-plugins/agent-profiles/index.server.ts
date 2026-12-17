import type { PluginServerContext } from "@getpaseo/plugin/server";
import { fetchRemoteCatalog } from "./server/remote-catalog";
import { fetchRemoteCatalogRpc } from "./shared/remote-catalog-rpc";

export default function contribute(server: PluginServerContext) {
  server.handle(fetchRemoteCatalogRpc, async () => fetchRemoteCatalog());
  return () => {};
}
