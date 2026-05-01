#!/usr/bin/env node

/**
 * Baidu ERNIE Bot CLI Entry Point
 * 
 * Commands:
 *   baidu-cli login                    - Login to Baidu
 *   baidu-cli chat --message "..."     - Send message
 *   baidu-cli batch <file>             - Batch send messages
 *   baidu-cli history                  - List conversation history
 *   baidu-cli models                   - List available models
 *   baidu-cli serve                    - Start OpenAI compatible server
 *   ... and more
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Import and run the main CLI
import(join(__dirname, '..', 'run-skill.js'));
