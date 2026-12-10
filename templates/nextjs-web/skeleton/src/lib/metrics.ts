// Prometheus instrumentation following the four golden signals (platform contract, section 4):
//   latency    -> http_request_duration_seconds (histogram)
//   traffic    -> http_requests_total (counter)
//   errors     -> http_requests_total{status_code=~"5.."} (same counter)
//   saturation -> http_requests_in_flight + default Node.js metrics
//                 (event loop lag, CPU, heap, open handles)
// Every series carries the `service` and `version` labels of the contract; `app` and `team`
// are added by Prometheus from the pod labels (podTargetLabels in the ServiceMonitor).
// The HTTP metrics are recorded by src/lib/http-metrics.ts and served by src/app/metrics.
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

type HttpLabel = 'method' | 'route' | 'status_code';

export interface Metrics {
  registry: Registry;
  requests: Counter<HttpLabel>;
  duration: Histogram<HttpLabel>;
  inFlight: Gauge;
}

function createMetrics(): Metrics {
  const registry = new Registry();
  registry.setDefaultLabels({
    service: '${{ values.name }}',
    version: process.env.APP_VERSION ?? 'dev',
  });
  collectDefaultMetrics({ register: registry });

  new Gauge({
    name: 'app_info',
    help: 'Build information of the running service; always 1',
    registers: [registry],
  }).set(1);

  const requests = new Counter({
    name: 'http_requests_total',
    help: 'HTTP requests handled, by method, route and status code',
    labelNames: ['method', 'route', 'status_code'] as const,
    registers: [registry],
  });

  const duration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const inFlight = new Gauge({
    name: 'http_requests_in_flight',
    help: 'HTTP requests currently being handled',
    registers: [registry],
  });

  return { registry, requests, duration, inFlight };
}

// Next.js bundles the instrumentation hook and each route handler separately, so a
// module-level registry would exist once per bundle (and again after every reload in
// development). Keeping it on globalThis gives one registry per process, shared by the
// HTTP listener and the /metrics route.
const store = globalThis as typeof globalThis & { __goldenSignalsMetrics?: Metrics };

export function getMetrics(): Metrics {
  store.__goldenSignalsMetrics ??= createMetrics();
  return store.__goldenSignalsMetrics;
}
