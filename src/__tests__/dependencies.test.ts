import { readFileSync } from 'fs';
import { join } from 'path';

// Patched floors for advisories that reached a resolved version in the
// lockfile. A regeneration or a downgrade that resolves below one of these
// fails here instead of shipping the advisory through CI and local installs.
const FLOORS = [
  // Pulled by axios, the SDK's only runtime dependency.
  { name: 'follow-redirects', min: '1.16.2', advisory: 'GHSA-mrwp-f3q8-3g9p' },
  // The runtime dependency itself: a prototype-polluted unsubscribe crashes the
  // process (high, fixed in 1.21.0); 1.22.0 also carries a medium fix.
  { name: 'axios', min: '1.22.0', advisory: 'GHSA-6746-99mh-37fc' },
  // Development only (jest, eslint), but it runs on CI and contributor machines.
  { name: 'cross-spawn', min: '7.1.0', advisory: 'GHSA-ghv9-86vm-4v8m' },
];

function compare(a: string, b: string): number {
  const pa = a.split('-')[0].split('.').map(Number);
  const pb = b.split('-')[0].split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

const lock = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package-lock.json'), 'utf8')) as {
  packages: Record<string, { version?: string }>;
};

describe('lockfile security floors', () => {
  it.each(FLOORS)('resolves every $name at or above $min ($advisory)', ({ name, min }) => {
    const versions = Object.entries(lock.packages)
      .filter(([key]) => key === `node_modules/${name}` || key.endsWith(`/node_modules/${name}`))
      .map(([key, value]) => `${key}@${value.version}`);
    expect(versions.length).toBeGreaterThan(0);
    const below = versions.filter((entry) => compare(entry.split('@').pop() as string, min) < 0);
    expect(below).toEqual([]);
  });
});
