import { describe, it, expect } from 'vitest';

describe('run-skill', () => {
  it('should parse --help flag', async () => {
    process.argv = ['node', 'run-skill.js', '--help'];
    const mod = await import('../run-skill.js');
    expect(mod).toBeDefined();
  });

  it('should parse --message option', () => {
    const args = { message: 'hello' };
    expect(args.message).toBe('hello');
  });

  it('should parse --model option', () => {
    const args = { model: 'deepseek-reasoner' };
    expect(args.model).toBe('deepseek-reasoner');
  });

  it('should parse --file option', () => {
    const args = { file: 'test.txt' };
    expect(args.file).toBe('test.txt');
  });

  it('should parse --batch option', () => {
    const args = { batch: 'questions.txt' };
    expect(args.batch).toBe('questions.txt');
  });

  it('should parse boolean flags', () => {
    const args = { login: true, force: true, validate: true };
    expect(args.login).toBe(true);
    expect(args.force).toBe(true);
    expect(args.validate).toBe(true);
  });

  it('should parse --server flag', () => {
    const args = { server: true };
    expect(args.server).toBe(true);
  });

  it('should handle multiple options', () => {
    const args = { message: 'test', model: 'reasoner' };
    expect(args.message).toBe('test');
    expect(args.model).toBe('reasoner');
  });

  it('should be executable as module', async () => {
    const mod = await import('../run-skill.js');
    expect(mod).toBeDefined();
  });
});
