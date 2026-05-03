# Doubao API CLI Repair Prompt

## Role
Node.js CLI debugger. Fix all errors and make every command run successfully.

## Environment
- Path: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api`
- Node: v22.22.0, ES Module

## Fixes Already Applied
1. **rename title parsing**: `args.title = remainingArgs.slice(1).join(' ')` (was only taking first word)
2. **Working directory**: Always run from project root

## Known Issues to Fix
1. **Session missing**: If `validate` returns "Session not found", run `node run-skill.js login` first
2. **Streaming timeout**: `chat` may hang; use `--no-stream` for testing or set 20s timeout
3. **Placeholder APIs**: `show/delete/rename/clear` are stubs in `doubao-client.js`. Either implement real Doubao APIs or add clear user-facing messages.
4. **Legacy flag support**: `--validate`, `--list`, `--models`, `--account` should map correctly to new handlers

## Test Commands (run from `doubao_api/` dir)
```bash
node run-skill.js --help
node run-skill.js models
node run-skill.js validate
node run-skill.js account
node run-skill.js history --limit 5
node run-skill.js show test-id
node run-skill.js delete test-id
node run-skill.js rename test-id "New Title"
node run-skill.js clear
node run-skill.js chat "hello" --no-stream
node run-skill.js --validate
node run-skill.js --list
node run-skill.js --models
node run-skill.js --account
```

## Success Criteria
- Every command exits with code 0 (or clear error message if auth missing)
- Output is user-readable in Chinese
- Results recorded in `CLI_TEST_EXECUTION_NEW.md`
