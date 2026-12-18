# Load test (local, single machine) – 2026-12-17

Tool: autocannon 8.0.0. Machine: sandbox container (shared CPU). API: NestJS dev build on Node 22, PostgreSQL 16 local. Web: Next.js 15.5.31 standalone server. Data: 8 demo listings.

## SSR listing page /l/[id] (20 connections, 20 s)
- throughput: 134 req/s, total 2673
- latency p50 143 ms, p97.5 216 ms, p99 232 ms, max 267 ms
- errors 0, timeouts 0, 2xx 2673, 4xx 0, 5xx 0

## Home page / (20 connections, 10 s)
- throughput: 1168 req/s, total 12853
- latency p50 15 ms, p97.5 31 ms, p99 34 ms, max 52 ms
- errors 0, timeouts 0, 2xx 12853, 4xx 0, 5xx 0

## API /api/properties search, rate limit active (10 connections, 10 s, one client IP)
- throughput: 3746 req/s, total 37453
- latency p50 1 ms, p97.5 7 ms, p99 9 ms, max 115 ms
- errors 0, timeouts 0, 2xx 59, 4xx 37394, 5xx 0

Interpretation: one client IP is limited to ~1 request/second on the search after the burst (HTTP 429) – the rate limiter works and the API stays fast while rejecting. The SSR page sustains ~130 req/s at p97.5 ≈ 220 ms on this machine; listing pages are cached for 5 minutes per listing (ISR), so real traffic mostly hits the cache. Not tested: raw API capacity without rate limiting, multi-node, real network latency, the production server size. Repeat on the staging server before public launch (see OPERATIONS.md).

## Re-run after switching to a per-request CSP nonce (all web pages now rendered per request)

- Home `/`: 129 req/s, p50 147 ms, p97.5 241 ms, p99 253 ms, 0 errors (was ~1 170 req/s as a static page)
- SSR listing `/l/[id]`: 109 req/s, p50 177 ms, p97.5 242 ms, p99 267 ms, 0 errors

Trade-off accepted: a strict CSP without `'unsafe-inline'` scripts needs a fresh nonce per response, so pages are no longer served from the static cache. ~100+ req/s on one small machine is far above the expected launch traffic; scale out the `web` container or add a CDN later if needed.
