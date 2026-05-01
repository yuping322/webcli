
import { fileURLToPath } from 'url';
import path from 'path';
import { AuthManager } from './auth-manager.js';
import siteDeepseek from './sites/deepseek.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
process.chdir(__dirname);

async function test() {
  const manager = new AuthManager(siteDeepseek);
  const session = manager.loadSession();
  console.log('Loaded session:', session);

  const verifyResult = await siteDeepseek.verifySession(session.cookies);
  console.log('\nVerify result:', verifyResult);
}

test();
