import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { isIP } from 'net';
import { safeEqual } from './crypto';

/**
 * Rate limits per visitor. Server-side requests from the web server (server-rendered listing and search
 * pages) all come from one address; with the shared INTERNAL_API_KEY they may name the visitor's IP
 * (`x-m24-client-ip`), so one busy web server does not exhaust a single bucket and visitors keep their
 * own limits. Without a valid key the header is ignored – it cannot be used to dodge limits.
 */
@Injectable()
export class VisitorThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: { ip?: string; headers?: Record<string, string | string[] | undefined> }): Promise<string> {
    const key = process.env.INTERNAL_API_KEY;
    const sent = req.headers?.['x-m24-internal-key'];
    const client = req.headers?.['x-m24-client-ip'];
    if (key && typeof sent === 'string' && safeEqual(sent, key) && typeof client === 'string' && isIP(client.trim())) {
      return `visitor:${client.trim()}`;
    }
    return req.ip ?? 'unknown';
  }
}
