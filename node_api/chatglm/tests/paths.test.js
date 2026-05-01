import { describe, it, expect } from 'vitest';
import { PATHS } from '../paths.js';

describe('paths', () => {
  it('should define all required path keys', () => {
    expect(PATHS).toHaveProperty('root');
    expect(PATHS).toHaveProperty('data');
    expect(PATHS).toHaveProperty('sessionFile');
    expect(PATHS).toHaveProperty('zhipuSession');
    expect(PATHS).toHaveProperty('accountsDir');
    expect(PATHS).toHaveProperty('conversationsFile');
  });

  it('should point root to current directory', () => {
    expect(PATHS.root).toMatch(/chatglm$/);
  });

  it('should have data directory', () => {
    expect(PATHS.data).toMatch(/chatglm\/data$/);
  });

  it('should have correct session file path', () => {
    expect(PATHS.zhipuSession).toMatch(/session\.json$/);
  });
});
