# Common Utilities Documentation

This directory contains shared utility modules for web scraping and API interaction with anti-detection features.

## Table of Contents

- [paths.js](#pathsjs---Path-Management)
- [anti-detection.js](#anti-detectionjs---Browser-Anti-Detection-Toolkit)
- [http-security.js](#http-securityjs---HTTP-Security-Client)

---

## paths.js - Path Management

Provides utilities for managing file paths in a project structure.

### Function: `createPaths(importMetaUrl, siteName, options)`

Creates a standardized path object for a project.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `importMetaUrl` | `import.meta.url` | The import.meta.url from the calling module |
| `siteName` | `string` | Name of the site (used for session file naming) |
| `options.pattern` | `'minimal'` \| `'expanded'` \| `'object'` | Path structure pattern |
| `options.extras` | `Object` | Additional custom path properties |

**Pattern Types:**

#### `'minimal'` Pattern
Returns paths focused on data output:
```javascript
{
  root: string,           // Current directory
  sessionFile: string,    // Path to session file
  outputRoot: string,     // Output directory (data/)
  data: string,           // Same as outputRoot
  contractFile: string,   // notebook-contract.json
  rawCaptureFile: string // raw-capture.json
}
```

#### `'expanded'` Pattern
Returns full project structure with separate directories:
```javascript
{
  root: string,
  sessionFile: string,
  skillRoot: string,      // Current directory
  browserRoot: string,   // browser/ subdirectory
  requestRoot: string,   // request/ subdirectory
  dataRoot: string,       // data/ subdirectory
  outputRoot: string,    // data/ subdirectory
  data: string           // Same as dataRoot
}
```

#### `'object'` Pattern (Default - Used in chatgpt_api, etc.)
Returns object-oriented project structure:
```javascript
{
  root: string,
  sessionFile: string,
  data: string,              // data/ subdirectory
  browser: string,            // browser/ subdirectory
  request: string,            // request/ subdirectory
  examples: string,           // examples/ subdirectory
  conversationsFile: string,  // data/conversations.json
  userDataDir: string         // data/browser-profile/
}
```

**Example Usage:**

```javascript
import { createPaths } from './common/paths.js';

// Create paths with 'object' pattern (default for most projects)
const paths = createPaths(import.meta.url, 'chatgpt', { pattern: 'object' });

// Access paths
console.log(paths.root);           // Current directory
console.log(paths.sessionFile);     // ../.sessions/chatgpt.json
console.log(paths.browser);         // browser/
console.log(paths.request);          // request/
```

---

## anti-detection.js - Browser Anti-Detection Toolkit

Provides browser automation with anti-detection features using Playwright.

### Class: `AntiDetection`

Static utility class for browser anti-detection.

#### `AntiDetection.setupBrowser(options)`

Launches a Chromium browser with anti-detection arguments.

**Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `options.headless` | `boolean` | `true` | Run browser in headless mode |
| `options.args` | `string[]` | `[]` | Additional browser arguments |

**Default Anti-Detection Args:**
```javascript
[
  '--disable-blink-features=AutomationControlled',
  '--disable-dev-shm-usage',
  '--disable-setuid-sandbox',
  '--no-sandbox',
  '--disable-web-security',
  '--disable-features=IsolateOrigins,site-per-process',
  '--disable-site-isolation-trials',
  '--disable-features=BlockInsecurePrivateNetworkRequests'
]
```

**Returns:** `Promise<Browser>` - Playwright Browser object

**Example:**
```javascript
import { AntiDetection } from './common/anti-detection.js';

const browser = await AntiDetection.setupBrowser({ headless: true });
const page = await browser.newPage();
```

---

#### `AntiDetection.injectAntiDetection(page)`

Injects JavaScript to hide automation markers and emulate real browser behavior.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | `Page` | Playwright Page object |

**Injected Modifications:**
- Removes `navigator.webdriver` flag
- Mocks `navigator.plugins` to include Chrome PDF Plugin, Chrome PDF Viewer, Native Client
- Mocks `window.chrome` object with runtime, loadTimes, csi, app
- Patches `navigator.permissions.query` for notifications
- Sets `navigator.languages` to `['zh-CN', 'zh', 'en-US', 'en']`
- Sets `navigator.hardwareConcurrency` to 8
- Sets `navigator.deviceMemory` to 8
- Overrides `Date.prototype.getTimezoneOffset` to return -480 (UTC+8)

**Example:**
```javascript
const browser = await AntiDetection.setupBrowser();
const page = await browser.newPage();
await AntiDetection.injectAntiDetection(page);
```

---

#### `AntiDetection.setRealisticHeaders(page, customHeaders)`

Sets realistic HTTP headers for requests.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | `Page` | Playwright Page object |
| `customHeaders` | `Object` | Custom headers to merge |

**Default Headers:**
```javascript
{
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
  'User-Agent': '<random Chrome UA>'
}
```

**Example:**
```javascript
await AntiDetection.setRealisticHeaders(page, { 'X-Custom': 'value' });
```

---

#### `AntiDetection.randomDelay(min, max)`

Adds a random delay to mimic human behavior.

**Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `min` | `number` | `1000` | Minimum delay in ms |
| `max` | `number` | `3000` | Maximum delay in ms |

**Example:**
```javascript
await AntiDetection.randomDelay(500, 1500); // Wait 500-1500ms
await AntiDetection.randomDelay(); // Wait 1000-3000ms (default)
```

---

#### `AntiDetection.getRandomUserAgent()`

Returns a random Chrome user agent string.

**Returns:** `string` - Random Chrome User-Agent

**Available User Agents:**
- `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36`
- `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36`
- `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36`
- `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36`
- `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36`

**Example:**
```javascript
const ua = AntiDetection.getRandomUserAgent();
```

---

#### `AntiDetection.simulateHumanBehavior(page)`

Simulates human-like mouse movements and scrolling.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | `Page` | Playwright Page object |

**Example:**
```javascript
await AntiDetection.simulateHumanBehavior(page);
```

---

#### `AntiDetection.fetchWithRetry(fetchFn, options)`

Performs a fetch request with automatic retry on failure.

**Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `fetchFn` | `Function` | Required | Function that returns a Promise with the fetch response |
| `options.maxRetries` | `number` | `3` | Maximum retry attempts |
| `options.retryDelay` | `number` | `1000` | Base delay between retries (ms) |
| `options.backoff` | `boolean` | `true` | Use exponential backoff |

**Behavior:**
- Retries on network errors
- Handles 429 (Rate Limited) responses with backoff
- Non-ok responses throw an error

**Example:**
```javascript
const response = await AntiDetection.fetchWithRetry(
  () => fetch('https://api.example.com/data'),
  { maxRetries: 3, retryDelay: 1000, backoff: true }
);
```

---

#### `AntiDetection.createRealisticHeaders(customHeaders)`

Creates a realistic headers object for HTTP requests (non-Playwright).

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `customHeaders` | `Object` | Custom headers to merge/override |

**Returns:** `Object` - Headers object with realistic defaults

**Example:**
```javascript
const headers = AntiDetection.createRealisticHeaders({
  'Authorization': 'Bearer token123',
  'X-Custom': 'value'
});
// Returns complete headers object with User-Agent, Accept, etc.
```

---

### Class: `SessionManager`

Manages session persistence and validation.

**Constructor:**
```javascript
new SessionManager(sessionFile, options)
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `sessionFile` | `string` | Required | Path to session JSON file |
| `options.maxAge` | `number` | `7*24*60*60*1000` (7 days) | Maximum session age in ms |
| `options.validateUrl` | `string` | `undefined` | URL to validate session cookies |

#### `SessionManager.load()`

Loads session data from file.

**Returns:** `Promise<Object|null>` - Session object or null if not found

---

#### `SessionManager.save(session)`

Saves session data to file.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `session` | `Object` | Session data to save |

**Example:**
```javascript
await sessionManager.save({
  cookies: [...],
  token: 'abc123'
});
```

---

#### `SessionManager.isValid()`

Checks if session is valid (not expired and cookies work).

**Returns:** `Promise<boolean>`

---

#### `SessionManager.validateCookies(cookies)`

Validates cookies by making a test request.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `cookies` | `Array` | Cookie array to validate |

**Returns:** `Promise<boolean>`

---

#### `SessionManager.clear()`

Deletes the session file.

**Example:**
```javascript
await sessionManager.clear();
```

---

### Class: `RateLimiter` (from anti-detection.js)

Simple rate limiter for request throttling.

**Constructor:**
```javascript
new RateLimiter(options)
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `options.minDelay` | `number` | `1000` | Minimum delay between requests (ms) |
| `options.maxDelay` | `number` | `3000` | Maximum delay between requests (ms) |

#### `RateLimiter.wait()`

Waits until the rate limit allows the next request.

**Example:**
```javascript
const limiter = new RateLimiter({ minDelay: 1000, maxDelay: 3000 });

await limiter.wait(); // Wait 1-3 seconds
// Make request
await limiter.wait(); // Wait again before next request
```

---

## http-security.js - HTTP Security Client

Provides a secure HTTP client with rate limiting and anti-detection for request-based API clients.

### Constants

#### `USER_AGENT`
Default Chrome User-Agent string:
```
Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36
```

#### `SEC_CH_UA`
Default Sec-CH-UA header value:
```
"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"
```

---

### Class: `RateLimiter` (from http-security.js)

Request rate limiter based on requests per minute.

**Constructor:**
```javascript
new RateLimiter(maxRequestsPerMinute)
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `maxRequestsPerMinute` | `number` | `10` | Maximum requests per minute |

**Properties:**

| Property | Type | Description |
|----------|------|-------------|
| `maxRequestsPerMinute` | `number` | Configured max requests per minute |
| `minInterval` | `number` | Minimum interval between requests (ms) |
| `lastRequestTime` | `number` | Timestamp of last request |
| `requestQueue` | `Array` | Queue of pending requests |

#### `RateLimiter.waitForSlot()`

Waits until a request slot is available based on rate limiting.

**Example:**
```javascript
const limiter = new RateLimiter(30); // 30 requests per minute

await limiter.waitForSlot();
// Make request
await limiter.waitForSlot();
// Make another request
```

---

### Class: `SecureHttpClient`

HTTP client with automatic rate limiting, retry logic, and session validation.

**Constructor:**
```javascript
new SecureHttpClient(options)
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `options.baseUrl` | `string` | `''` | Base URL for relative requests |
| `options.maxRequestsPerMinute` | `number` | `10` | Rate limit |
| `options.sessionValidator` | `Function` | `undefined` | Async function returning boolean for session validity |

---

#### `SecureHttpClient.rotateUserAgent()`

Rotates the User-Agent (currently a placeholder - does nothing).

---

#### `SecureHttpClient.randomDelay(min, max)`

Adds random delay between requests.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `min` | `number` | `1000` | Minimum delay (ms) |
| `max` | `number` | `3000` | Maximum delay (ms) |

---

#### `SecureHttpClient.request(url, options)`

Makes an HTTP request with automatic rate limiting and retry.

**Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `url` | `string` | Required | Request URL (relative or absolute) |
| `options.method` | `string` | `'GET'` | HTTP method |
| `options.headers` | `Object` | `{}` | Custom headers |
| `options.body` | `string` | `null` | Request body |
| `options.timeout` | `number` | `30000` | Request timeout (ms) |
| `options.maxRetries` | `number` | `3` | Maximum retry attempts |

**Automatic Behaviors:**
- Checks session validity before each request
- Applies rate limiting
- Retries on 429, 503, 5xx errors
- Handles Retry-After header on 429
- Exponential backoff on retries
- Timeout handling

**Returns:** `Promise<string>` - Response body text

**Example:**
```javascript
const client = new SecureHttpClient({
  baseUrl: 'https://api.example.com',
  maxRequestsPerMinute: 20,
  sessionValidator: async () => {
    const session = await loadSession();
    return session && !isExpired(session);
  }
});

// GET request
const data = await client.request('/api/data');

// POST request
const result = await client.request('/api/submit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ key: 'value' })
});
```

---

## Import Examples

### ES Module Import

```javascript
// Import individual exports
import { createPaths } from './common/paths.js';
import { AntiDetection, SessionManager, RateLimiter } from './common/anti-detection.js';
import { SecureHttpClient, RateLimiter, USER_AGENT, SEC_CH_UA } from './common/http-security.js';

// Import default export
import httpSecurity from './common/http-security.js';
// httpSecurity.SecureHttpClient, httpSecurity.RateLimiter, etc.
```

---

## Used By

This common module is used by multiple projects:
- `chatgpt_api` - ChatGPT API client
- `lixinger-screener` - LiXinger screener
- `bigquant_strategy` - BigQuant strategy
- `joinquant_strategy` - JoinQuant strategy
- `ricequant_strategy` - RiceQuant strategy
- `thsquant_strategy` - THSQuant strategy
- `10jqka_backtest` - 10JQKA backtest
- `gemini_api` - Gemini API
- `guorn_strategy` - Guorn strategy

---

## File Structure

```
common/
├── paths.js           # Path management utilities
├── anti-detection.js  # Browser anti-detection toolkit
└── http-security.js   # HTTP security client
```
