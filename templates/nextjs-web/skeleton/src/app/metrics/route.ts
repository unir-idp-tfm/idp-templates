// Prometheus scrape endpoint (platform contract, section 4): the ServiceMonitor reads it
// every 30 s through the port named `http`. It is not counted as traffic.
import { getMetrics } from '@/lib/metrics';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { registry } = getMetrics();
  return new Response(await registry.metrics(), {
    headers: { 'Content-Type': registry.contentType },
  });
}
