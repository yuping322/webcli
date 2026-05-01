import fs from 'node:fs';
import { AuthManager } from './auth-manager.js';
import site10jqka from './sites/10jqka.js';

const manager = new AuthManager(site10jqka);
const session = manager.loadSession();
if (session && session.cookies) {
  console.log('Verifying session...');
  const v = await manager.normalizeVerify(await site10jqka.verifySession(session.cookies));
  console.log('Success:', v.success, 'User:', v.user);
} else {
  console.log('No session found');
}