// Value of the `route` label for a request, kept apart from the metrics so it has no
// dependencies. The contract asks for the route template, never the raw URL, so that the
// number of series stays bounded whatever the clients request.

// Probes, scrapes and Next.js internals (static assets, images, HMR) are not traffic.
export function isIgnoredPath(path: string): boolean {
  return path === '/metrics' || path === '/api/health' || path.startsWith('/_next/');
}

// Path of a request URL as Node.js receives it: no query string nor fragment.
export function pathOf(url: string | undefined): string {
  return (url ?? '').split(/[?#]/, 1)[0];
}

const NUMBER = /^\d+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `route` label: dynamic segments (numbers and UUIDs) become `:id`, and the trailing slash
// is dropped. A 404 has no route at all: any path a client invents would be a new series,
// so they all go to `unmatched`, as do URLs that are not a plain path (`*`, absolute form).
export function routeLabel(path: string, statusCode: number): string {
  if (statusCode === 404 || !path.startsWith('/')) return 'unmatched';
  const route = path
    .split('/')
    .map((segment) => (NUMBER.test(segment) || UUID.test(segment) ? ':id' : segment))
    .join('/');
  return route.replace(/(.)\/+$/, '$1');
}
