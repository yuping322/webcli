import { fileURLToPath } from 'url';
import path from 'path';
import siteChatgpt from './sites/chatgpt.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
process.chdir(__dirname);

async function test() {
  const fs = await import('fs');
  const sessionPath = path.join(__dirname, '../.sessions/chatgpt.json');
  const session = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
  console.log('Loaded session with', session.cookies.length, 'cookies');

  const verifyResult = await siteChatgpt.verifySession(session.cookies);
  console.log('\nVerify result:', verifyResult);
}

test();