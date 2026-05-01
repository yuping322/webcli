import { ensureChatGPTSession } from '../request/ensure-session.js';
import { importCookies } from '../import-cookies.js';

/**
 * 登录命令
 * <cli> login [--force] [--headed]
 */
export async function loginCommand(args) {
  console.log('🔐 开始登录流程...');
  console.log('');

  const auth = await ensureChatGPTSession({
    forceRefresh: args.force || false,
    method: args.method || 'all'
  });

  console.log(`✅ 登录完成！用户: ${auth.user}`);
  return auth;
}

/**
 * 验证 session
 * <cli> validate
 */
export async function validateCommand(args) {
  const { loadChatGPTSession } = await import('../request/ensure-session.js');
  const auth = loadChatGPTSession();

  if (!auth) {
    console.log('❌ Session 不存在');
    console.log('💡 请运行: login');
    process.exit(1);
  }

  console.log(`🍪 Session 文件: ${auth.sessionFile}`);
  console.log(`👤 用户: ${auth.user}`);
  console.log(`📊 Cookies: ${auth.cookies?.length || 0} 个`);
  console.log('✅ Session 有效');

  return auth;
}

/**
 * 导入 cookies
 * <cli> import-cookies <name>
 */
export async function importCookiesCommand(args, accountName) {
  if (!accountName) {
    console.log('💡 使用默认账号名导入 cookies');
  }

  await importCookies(accountName);
  return { success: true };
}
