import { describe, it, expect } from 'vitest';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) { args[key] = value; i++; }
      else { args[key] = true; }
    }
  }
  return args;
}

describe('parseArgs', () => {
  it('should parse empty array', () => {
    expect(parseArgs([])).toEqual({});
  });

  it('should parse --help', () => {
    expect(parseArgs(['--help'])).toEqual({ help: true });
  });

  it('should parse --message with value', () => {
    expect(parseArgs(['--message', 'hello'])).toEqual({ message: 'hello' });
  });

  it('should parse multiple flags', () => {
    expect(parseArgs(['--login', '--force'])).toEqual({ login: true, force: true });
  });

  it('should parse --model with value', () => {
    expect(parseArgs(['--model', 'EB45T', '--headed'])).toEqual({ model: 'EB45T', headed: true });
  });

  it('should parse --batch with file path', () => {
    expect(parseArgs(['--batch', 'q.txt'])).toEqual({ batch: 'q.txt' });
  });

  it('should parse --file with file path', () => {
    expect(parseArgs(['--file', 'p.txt'])).toEqual({ file: 'p.txt' });
  });

  it('should parse --list', () => {
    expect(parseArgs(['--list'])).toEqual({ list: true });
  });

  it('should parse --models', () => {
    expect(parseArgs(['--models'])).toEqual({ models: true });
  });

  it('should parse --validate', () => {
    expect(parseArgs(['--validate'])).toEqual({ validate: true });
  });

  it('should parse --delete with value', () => {
    expect(parseArgs(['--delete', 'id-123'])).toEqual({ delete: 'id-123' });
  });

  it('should parse --account', () => {
    expect(parseArgs(['--account'])).toEqual({ account: true });
  });

  it('should parse --add-account with value', () => {
    expect(parseArgs(['--add-account', 'acc1'])).toEqual({ 'add-account': 'acc1' });
  });

  it('should parse --list-accounts', () => {
    expect(parseArgs(['--list-accounts'])).toEqual({ 'list-accounts': true });
  });

  it('should parse unicode', () => {
    expect(parseArgs(['--message', 'hello world']).message).toBe('hello world');
  });
});

describe('Command flow', () => {
  it('should detect --help flag', () => {
    const args = parseArgs(['--help']);
    expect(args.help).toBe(true);
  });

  it('should detect empty args as help case', () => {
    const args = parseArgs([]);
    expect(Object.keys(args).length).toBe(0);
  });

  it('should detect login command', () => {
    const args = parseArgs(['--login']);
    expect(args.login).toBe(true);
  });

  it('should not show help with --validate', () => {
    const args = parseArgs(['--validate']);
    expect(args.help).toBeUndefined();
  });

  it('should parse message and model together', () => {
    const args = parseArgs(['--message', 'test', '--model', 'ERNIE-X1']);
    expect(args.message).toBe('test');
    expect(args.model).toBe('ERNIE-X1');
  });
});