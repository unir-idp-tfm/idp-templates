// Next.js instrumentation hook: runs once when the server starts, before any request.
// The HTTP metrics listen to Node's own HTTP server, so they are loaded only in the
// Node.js runtime and never bundled for the Edge runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startHttpMetrics } = await import('./lib/http-metrics');
    startHttpMetrics();
  }
}
