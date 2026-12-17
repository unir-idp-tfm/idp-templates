// Records the HTTP golden signals. Next.js has no middleware that sees the final status code,
// so this listens to the diagnostics channels that node:http publishes for every request
// (Node.js >= 22): pages, route handlers, redirects and 404s alike. Loaded once by
// src/instrumentation.ts, only in the Node.js runtime.
import { subscribe } from 'node:diagnostics_channel';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';
import { isIgnoredPath, pathOf, routeLabel } from './http-route';
import { getMetrics } from './metrics';

interface HttpServerMessage {
  request: IncomingMessage;
  response: ServerResponse;
}

interface PendingRequest {
  start: number;
  method: string;
  path: string;
}

const store = globalThis as typeof globalThis & { __goldenSignalsHttp?: boolean };

export function startHttpMetrics(): void {
  // register() runs once per server, but a reload in development would subscribe twice.
  if (store.__goldenSignalsHttp) return;
  store.__goldenSignalsHttp = true;

  const { requests, duration, inFlight } = getMetrics();
  // Requests seen at start and not yet finished. Keyed by the request object, so an entry
  // never outlives its request.
  const pending = new WeakMap<IncomingMessage, PendingRequest>();

  subscribe('http.server.request.start', (message) => {
    const { request, response } = message as HttpServerMessage;
    // Read the URL now: Next.js may rewrite request.url while it handles the request.
    const path = pathOf(request.url);
    if (isIgnoredPath(path)) return;

    pending.set(request, { start: performance.now(), method: request.method ?? 'GET', path });
    inFlight.inc();
    // A client that disconnects before the response ends never reaches response.finish:
    // release it here so in-flight does not grow forever. 'close' always comes after
    // 'finish', so a completed request is already gone from the map.
    response.once('close', () => {
      if (pending.delete(request)) inFlight.dec();
    });
  });

  subscribe('http.server.response.finish', (message) => {
    const { request, response } = message as HttpServerMessage;
    const entry = pending.get(request);
    if (!entry) return;
    pending.delete(request);
    inFlight.dec();

    const labels = {
      method: entry.method,
      route: routeLabel(entry.path, response.statusCode),
      status_code: String(response.statusCode),
    };
    requests.inc(labels);
    duration.observe(labels, (performance.now() - entry.start) / 1000);
  });
}
