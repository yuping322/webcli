import { describe, it, expect } from 'vitest';
import { PATHS } from '../paths.js';

describe('paths', () => {
  it('should define all required path keys', () => {
    expect(PATHS).toHaveProperty('root');
    expect(PATHS).toHaveProperty('data');
    expect(PATHS).toHaveProperty('sessionFile');
  });

  it('should point root to current directory', () => {
    expect(PATHS.root).toMatch(/zhipu-api$/);
  });

  it('should have data directory', () => {
    expect(PATHS.data).toMatch(/zhipu-api\/data$/);
  });
});
