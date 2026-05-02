import { ensureAuth } from '../../common_auth/auto-login.js';
try {
  const auth = await ensureAuth('volcengine', { method: 'local' });
  console.log('AUTH_OK', auth.user, auth.cookies.length);
} catch(e) {
  console.log('AUTH_ERR', e.message);
}
