import { describe, it, expect, vi } from 'vitest';

describe('run-skill CLI argument parser', () => {
  // Inline parseArgs from run-skill.js
  function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i++) {
      const arg = argv[i];
      if (arg.startsWith('--')) {
        const key = arg.slice(2);
        const value = argv[i + 1];
        if (value && !value.startsWith('--')) {
          args[key] = value;
          i++;
        } else {
          args[key] = true;
        }
      }
    }
    return args;
  }

  it('should parse --login flag', () => {
    const args = parseArgs(['--login']);
    expect(args.login).toBe(true);
  });

  it('should parse --message with value', () => {
    const args = parseArgs(['--message', 'hello']);
    expect(args.message).toBe('hello');
  });

  it('should parse --model with value', () => {
    const args = parseArgs(['--model', 'doubao-1-5-pro-256225']);
    expect(args.model).toBe('doubao-1-5-pro-256225');
  });

  it('should parse --batch with file path', () => {
    const args = parseArgs(['--batch', 'questions.txt']);
    expect(args.batch).toBe('questions.txt');
  });

  it('should parse --file with path', () => {
    const args = parseArgs(['--file', 'prompt.txt']);
    expect(args.file).toBe('prompt.txt');
  });

  it('should parse --force flag', () => {
    const args = parseArgs(['--force']);
    expect(args.force).toBe(true);
  });

  it('should parse --headed flag', () => {
    const args = parseArgs(['--headed']);
    expect(args.headed).toBe(true);
  });

  it('should parse --list flag', () => {
    const args = parseArgs(['--list']);
    expect(args.list).toBe(true);
  });

  it('should parse --show with id', () => {
    const args = parseArgs(['--show', 'session-123']);
    expect(args.show).toBe('session-123');
  });

  it('should parse --delete with id', () => {
    const args = parseArgs(['--delete', 'session-123']);
    expect(args.delete).toBe('session-123');
  });

  it('should parse --models flag', () => {
    const args = parseArgs(['--models']);
    expect(args.models).toBe(true);
  });

  it('should parse --validate flag', () => {
    const args = parseArgs(['--validate']);
    expect(args.validate).toBe(true);
  });

  it('should parse --account flag', () => {
    const args = parseArgs(['--account']);
    expect(args.account).toBe(true);
  });

  it('should parse --help flag', () => {
    const args = parseArgs(['--help']);
    expect(args.help).toBe(true);
  });

  it('should parse --add-account flag', () => {
    const args = parseArgs(['--add-account']);
    expect(args['add-account']).toBe(true);
  });

  it('should parse --list-accounts flag', () => {
    const args = parseArgs(['--list-accounts']);
    expect(args['list-accounts']).toBe(true);
  });

  it('should parse combined flags', () => {
    const args = parseArgs(['--message', 'hello', '--model', 'doubao-1-5-pro-256225']);
    expect(args.message).toBe('hello');
    expect(args.model).toBe('doubao-1-5-pro-256225');
  });

  it('should handle flag without value at end', () => {
    const args = parseArgs(['--login', '--force']);
    expect(args.login).toBe(true);
    expect(args.force).toBe(true);
  });

  it('should handle empty args', () => {
    const args = parseArgs([]);
    expect(Object.keys(args)).toHaveLength(0);
  });

  it('should handle unknown flags', () => {
    const args = parseArgs(['--unknown']);
    expect(args.unknown).toBe(true);
  });
});
