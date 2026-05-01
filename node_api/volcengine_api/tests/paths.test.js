import { describe, it, expect } from 'vitest';
import { PATHS } from '../paths.js';

describe('PATHS', () => {
  it('should have root property', () => {
    expect(PATHS).toHaveProperty('root');
  });

  it('should have data property', () => {
    expect(PATHS).toHaveProperty('data');
  });

  it('should have request property', () => {
    expect(PATHS).toHaveProperty('request');
  });

  it('should have examples property', () => {
    expect(PATHS).toHaveProperty('examples');
  });

  it('should have browser property', () => {
    expect(PATHS).toHaveProperty('browser');
  });

  it('should have conversationsFile property', () => {
    expect(PATHS).toHaveProperty('conversationsFile');
  });

  it('should have userDataDir property', () => {
    expect(PATHS).toHaveProperty('userDataDir');
  });

  it('should have absolute paths', () => {
    expect(PATHS.root).toBeTruthy();
    expect(PATHS.root.startsWith('/')).toBe(true);
    expect(PATHS.data.startsWith('/')).toBe(true);
  });

  it('should reference correct directories', () => {
    expect(PATHS.request).toBe(PATHS.root + '/request');
    expect(PATHS.examples).toBe(PATHS.root + '/examples');
    expect(PATHS.data).toBe(PATHS.root + '/data');
  });
});
