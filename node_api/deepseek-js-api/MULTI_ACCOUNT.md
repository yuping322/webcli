# Multi-Account Management

DeepSeek JS API supports multiple accounts via the shared `common_auth` module.

## Account Configuration

### Setting Up Accounts

Add account credentials to your `.env` file:

```bash
DEEPSEEK_USERNAME=your-email@example.com
DEEPSEEK_PASSWORD=your-password
```

Or use the CLI:

```bash
node run-skill.js --add-account
```

### Listing Accounts

```bash
node run-skill.js --list-accounts
```

## How It Works

The `common_auth/auth-manager.js` module handles:
- Session persistence
- Automatic re-login
- Multiple credential sets
- Session validation

Each account's session is stored separately in `.sessions/deepseek.json`.

## Load Balancing

When using the API server with multiple accounts:

1. Set credentials for each account in `.env`
2. The auth manager selects available sessions
3. If one session expires, it automatically tries the next

## Session Storage

Sessions are stored in the shared `.sessions/` directory at the project root level. Each session file contains cookies and authentication tokens extracted from the browser.
