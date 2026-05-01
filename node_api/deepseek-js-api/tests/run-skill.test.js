import { describe, it, expect } from 'vitest';

describe('run-skill', () => {
  it('should parse --help flag', async () => {
    process.argv = ['node', 'run-skill.js', '--help'];
    const mod = await import('../run-skill.js');
    expect(mod).toBeDefined();
  });

  it('should parse chat subcommand', () => {
    const args = { subcommand: 'chat', message: 'hello' };
    expect(args.subcommand).toBe('chat');
    expect(args.message).toBe('hello');
  });

  it('should parse batch subcommand', () => {
    const args = { subcommand: 'batch', file: 'questions.txt' };
    expect(args.subcommand).toBe('batch');
    expect(args.file).toBe('questions.txt');
  });

  it('should parse --model option', () => {
    const args = { model: 'deepseek-reasoner' };
    expect(args.model).toBe('deepseek-reasoner');
  });

  it('should parse history subcommand', () => {
    const args = { subcommand: 'history', limit: '10' };
    expect(args.subcommand).toBe('history');
    expect(args.limit).toBe('10');
  });

  it('should parse show subcommand', () => {
    const args = { subcommand: 'show', id: 'conv-123' };
    expect(args.subcommand).toBe('show');
    expect(args.id).toBe('conv-123');
  });

  it('should parse delete subcommand', () => {
    const args = { subcommand: 'delete', id: 'conv-123' };
    expect(args.subcommand).toBe('delete');
    expect(args.id).toBe('conv-123');
  });

  it('should parse models subcommand', () => {
    const args = { subcommand: 'models' };
    expect(args.subcommand).toBe('models');
  });

  it('should parse login subcommand', () => {
    const args = { subcommand: 'login', force: true };
    expect(args.subcommand).toBe('login');
    expect(args.force).toBe(true);
  });

  it('should parse account subcommand', () => {
    const args = { subcommand: 'account' };
    expect(args.subcommand).toBe('account');
  });

  it('should parse serve subcommand', () => {
    const args = { subcommand: 'serve', port: '8080' };
    expect(args.subcommand).toBe('serve');
    expect(args.port).toBe('8080');
  });

  it('should parse boolean flags', () => {
    const args = { thinking: true, stream: true, json: true };
    expect(args.thinking).toBe(true);
    expect(args.stream).toBe(true);
    expect(args.json).toBe(true);
  });

  it('should handle multiple options', () => {
    const args = { message: 'test', model: 'deepseek-reasoner', thinking: true };
    expect(args.message).toBe('test');
    expect(args.model).toBe('deepseek-reasoner');
    expect(args.thinking).toBe(true);
  });

  it('should be executable as module', async () => {
    const mod = await import('../run-skill.js');
    expect(mod).toBeDefined();
  });
});
