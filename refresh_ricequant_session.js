import { ensureAuth } from './node_api/common_auth/auto-login.js';

async function main() {
  console.log('尝试刷新 RiceQuant session...');
  try {
    const auth = await ensureAuth('ricequant', {
      forceRefresh: true,
      method: 'all'
    });
    console.log('✓ Session 刷新成功');
    console.log('  Cookies 数量:', auth.cookies.length);
    console.log('  用户:', auth.user);
  } catch (e) {
    console.error('❌ Session 刷新失败:', e.message);
    process.exit(1);
  }
}

main();
