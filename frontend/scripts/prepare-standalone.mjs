import { accessSync, cpSync } from 'node:fs';

// Next's standalone build omits assets normally served by a CDN.
accessSync('.next/standalone/server.js');
for (const path of ['public', '.next/static']) {
  cpSync(path, `.next/standalone/${path}`, { recursive: true });
}
