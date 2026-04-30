import { vi } from 'vitest';

vi.mock('dotenv', () => ({
  default: {
    config: vi.fn(),
  },
  config: vi.fn(),
}));

vi.mock('node:path', () => ({
  default: {
    join: vi.fn((...args) => args.join('/')),
    resolve: vi.fn((...args) => args.join('/')),
    dirname: vi.fn((p) => p.replace(/[^/]+$/, '')),
    normalize: vi.fn((p) => p),
    isAbsolute: vi.fn((p) => p.startsWith('/')),
  },
  join: vi.fn((...args) => args.join('/')),
  resolve: vi.fn((...args) => args.join('/')),
  dirname: vi.fn((p) => p.replace(/[^/]+$/, '')),
  normalize: vi.fn((p) => p),
  isAbsolute: vi.fn((p) => p.startsWith('/')),
}));
