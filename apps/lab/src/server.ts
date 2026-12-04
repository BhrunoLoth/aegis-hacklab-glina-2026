import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createLab, type LabInstance, type LabOptions } from "./app.ts";

/** Hosts aceitos para bind do laboratório (invariante I10: lab somente em loopback). */
export const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1"]);

export function assertLoopbackHost(host: string): void {
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(`Bind recusado: o laboratório só escuta em loopback (recebido: ${host})`);
  }
}

export interface RunningLab extends LabInstance {
  server: Server;
  url: string;
  close: () => Promise<void>;
}

export async function startLab(
  options: LabOptions,
  net: { host?: string; port?: number } = {},
): Promise<RunningLab> {
  const host = net.host ?? "127.0.0.1";
  assertLoopbackHost(host);
  const lab = await createLab(options);
  const server = await new Promise<Server>((resolve, reject) => {
    const s = lab.app.listen(net.port ?? 0, host, (err?: Error) => (err ? reject(err) : resolve(s)));
  });
  const addr = server.address() as AddressInfo;
  const hostPart = addr.family === "IPv6" ? `[${addr.address}]` : addr.address;
  return {
    ...lab,
    server,
    url: `http://${hostPart}:${addr.port}`,
    close: () =>
      new Promise<void>((r) => {
        server.closeAllConnections?.();
        server.close(() => {
          lab.db.close();
          r();
        });
      }),
  };
}
