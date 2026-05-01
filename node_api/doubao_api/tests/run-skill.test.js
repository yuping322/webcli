import { strict as assert } from 'assert';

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

describe('parseArgs', () => {
  it('should parse empty array', () => {
    const result = parseArgs([]);
    assert.deepStrictEqual(result, {});
  });

  it('should parse single flag without value', () => {
    const result = parseArgs(['--help']);
    assert.deepStrictEqual(result, { help: true });
  });

  it('should parse flag with value', () => {
    const result = parseArgs(['--message', 'hello']);
    assert.deepStrictEqual(result, { message: 'hello' });
  });

  it('should parse multiple flags', () => {
    const result = parseArgs(['--login', '--headed']);
    assert.deepStrictEqual(result, { login: true, headed: true });
  });

  it('should parse flag with value followed by another flag', () => {
    const result = parseArgs(['--model', 'doubao-pro', '--headed']);
    assert.deepStrictEqual(result, { model: 'doubao-pro', headed: true });
  });

  it('should parse flag with value containing spaces', () => {
    const result = parseArgs(['--message', 'hello world']);
    assert.deepStrictEqual(result, { message: 'hello world' });
  });

  it('should handle consecutive flags without values', () => {
    const result = parseArgs(['--login', '--force', '--headed']);
    assert.deepStrictEqual(result, { login: true, force: true, headed: true });
  });

  it('should parse complex command with multiple options', () => {
    const result = parseArgs([
      '--message', 'test message',
      '--model', 'doubao-pro',
      '--conversation', 'conv-123'
    ]);
    assert.deepStrictEqual(result, {
      message: 'test message',
      model: 'doubao-pro',
      conversation: 'conv-123'
    });
  });

  it('should not treat flag as value for previous flag', () => {
    const result = parseArgs(['--message', '--login']);
    assert.deepStrictEqual(result, { message: true, login: true });
  });

  it('should parse --batch with file path', () => {
    const result = parseArgs(['--batch', 'questions.txt']);
    assert.deepStrictEqual(result, { batch: 'questions.txt' });
  });

  it('should parse --file with file path', () => {
    const result = parseArgs(['--file', 'prompt.txt']);
    assert.deepStrictEqual(result, { file: 'prompt.txt' });
  });

  it('should parse --show with conversation id', () => {
    const result = parseArgs(['--show', 'conv-abc123']);
    assert.deepStrictEqual(result, { show: 'conv-abc123' });
  });

  it('should parse --delete with conversation id', () => {
    const result = parseArgs(['--delete', 'conv-abc123']);
    assert.deepStrictEqual(result, { delete: 'conv-abc123' });
  });

  it('should parse --add-account without name', () => {
    const result = parseArgs(['--add-account']);
    assert.deepStrictEqual(result, { 'add-account': true });
  });

  it('should parse --add-account with name', () => {
    const result = parseArgs(['--add-account', 'work-account']);
    assert.deepStrictEqual(result, { 'add-account': 'work-account' });
  });

  it('should parse --list-accounts flag', () => {
    const result = parseArgs(['--list-accounts']);
    assert.deepStrictEqual(result, { 'list-accounts': true });
  });

  it('should parse validate flag', () => {
    const result = parseArgs(['--validate']);
    assert.deepStrictEqual(result, { validate: true });
  });

  it('should parse list flag', () => {
    const result = parseArgs(['--list']);
    assert.deepStrictEqual(result, { list: true });
  });

  it('should parse models flag', () => {
    const result = parseArgs(['--models']);
    assert.deepStrictEqual(result, { models: true });
  });

  it('should parse unicode in values', () => {
    const result = parseArgs(['--message', '你好世界']);
    assert.strictEqual(result.message, '你好世界');
  });

  it('should handle path with spaces', () => {
    const result = parseArgs(['--batch', '/path/with spaces/file.txt']);
    assert.strictEqual(result.batch, '/path/with spaces/file.txt');
  });

  it('should handle special characters in values', () => {
    const result = parseArgs(['--message', 'Hello!@#$%^&*()']);
    assert.strictEqual(result.message, 'Hello!@#$%^&*()');
  });
});

describe('Command flow logic tests', () => {
  it('should identify help command correctly', () => {
    const args = parseArgs(['--help']);
    const shouldShowHelp = args.help || Object.keys(args).length === 0;
    assert.strictEqual(shouldShowHelp, true);
  });

  it('should show help when no args provided', () => {
    const args = parseArgs([]);
    const shouldShowHelp = args.help || Object.keys(args).length === 0;
    assert.strictEqual(shouldShowHelp, true);
  });

  it('should not show help when valid command provided', () => {
    const args = parseArgs(['--validate']);
    const shouldShowHelp = args.help || Object.keys(args).length === 0;
    assert.strictEqual(shouldShowHelp, false);
  });

  it('should identify login command', () => {
    const args = parseArgs(['--login']);
    const isLogin = args.login || args.force;
    assert.strictEqual(isLogin, true);
  });

  it('should identify force login command', () => {
    const args = parseArgs(['--force']);
    const isLogin = args.login || args.force;
    assert.strictEqual(isLogin, true);
  });

  it('should identify validate command', () => {
    const args = parseArgs(['--validate']);
    assert.strictEqual(args.validate, true);
  });

  it('should identify list command', () => {
    const args = parseArgs(['--list']);
    assert.strictEqual(args.list, true);
  });

  it('should identify models command', () => {
    const args = parseArgs(['--models']);
    assert.strictEqual(args.models, true);
  });

  it('should identify message sending commands', () => {
    const messageArgs = parseArgs(['--message', 'hello']);
    assert.strictEqual(messageArgs.message, 'hello');

    const fileArgs = parseArgs(['--file', 'prompt.txt']);
    assert.strictEqual(fileArgs.file, 'prompt.txt');

    const batchArgs = parseArgs(['--batch', 'questions.txt']);
    assert.strictEqual(batchArgs.batch, 'questions.txt');
  });
});

describe('Option value type checking', () => {
  it('should return string for flag with value', () => {
    const args = parseArgs(['--message', 'hello']);
    assert.strictEqual(typeof args.message, 'string');
  });

  it('should return boolean true for flag without value', () => {
    const args = parseArgs(['--login']);
    assert.strictEqual(typeof args.login, 'boolean');
    assert.strictEqual(args.login, true);
  });
});
