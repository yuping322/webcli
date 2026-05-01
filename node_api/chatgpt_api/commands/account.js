import { ChatGPTClient } from '../request/chatgpt-client.js';
import { MultiAccountManager } from '../browser/multi-account-manager.js';

/**
 * 显示账户信息
 * <cli> account
 */
export async function accountCommand(args) {
  const client = new ChatGPTClient();

  console.log('👤 获取账户信息...');

  try {
    const account = await client.getAccountInfo();

    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('账户信息');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (account.email) console.log(`邮箱: ${account.email}`);
    if (account.name) console.log(`名称: ${account.name}`);
    if (account.picture) console.log(`头像: ${account.picture}`);
    if (account.plan_type) console.log(`计划类型: ${account.plan_type}`);
    console.log('');

    return account;
  } catch (error) {
    console.log('');
    console.log('⚠️  无法获取账户信息，但这不影响发送消息');
    console.log('💡 可以尝试直接发送消息测试');
    console.log('');
    throw error;
  }
}

/**
 * 多账户管理子命令
 */
export async function accountListCommand(args) {
  const manager = new MultiAccountManager();
  manager.listAccounts();
}

export async function accountAddCommand(args, name) {
  const manager = new MultiAccountManager();

  await manager.addAccount({
    name,
    headless: !args.headed,
    useStealth: true
  });
}

export async function accountRemoveCommand(args, accountId) {
  if (!accountId) {
    console.error('❌ 请提供账号 ID');
    console.log('💡 用法: account remove <id>');
    process.exit(1);
  }

  const manager = new MultiAccountManager();
  manager.removeAccount(accountId);
}

export async function accountEnableCommand(args, accountId) {
  if (!accountId) {
    console.error('❌ 请提供账号 ID');
    console.log('💡 用法: account enable <id>');
    process.exit(1);
  }

  const manager = new MultiAccountManager();
  manager.setAccountEnabled(accountId, true);
}

export async function accountDisableCommand(args, accountId) {
  if (!accountId) {
    console.error('❌ 请提供账号 ID');
    console.log('💡 用法: account disable <id>');
    process.exit(1);
  }

  const manager = new MultiAccountManager();
  manager.setAccountEnabled(accountId, false);
}

export async function accountSetWeightCommand(args, accountId, weight) {
  if (!accountId || !weight) {
    console.error('❌ 请提供账号 ID 和权重');
    console.log('💡 用法: account set-weight <id> <weight>');
    process.exit(1);
  }

  const manager = new MultiAccountManager();
  manager.setAccountWeight(accountId, parseInt(weight));
}

export async function accountSetStrategyCommand(args, strategy) {
  if (!strategy) {
    console.error('❌ 请提供策略名称');
    console.log('💡 用法: account set-strategy <strategy>');
    console.log('💡 可用策略: round-robin, weighted, least-used, least-recent');
    process.exit(1);
  }

  const manager = new MultiAccountManager();
  manager.setStrategy(strategy);
}

export async function accountValidateCommand(args) {
  const manager = new MultiAccountManager();
  await manager.validateAllAccounts();
}

export async function accountStatsCommand(args) {
  const manager = new MultiAccountManager();
  const stats = manager.getStats();

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('账号统计');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`总账号数: ${stats.total}`);
  console.log(`启用账号: ${stats.enabled}`);
  console.log(`有效账号: ${stats.active}`);
  console.log(`失效账号: ${stats.expired}`);
  console.log(`总请求数: ${stats.totalRequests}`);
  console.log(`负载均衡策略: ${stats.strategy}`);
  console.log('');

  console.log('账号详情:');
  stats.accounts.forEach((acc, i) => {
    const status = acc.enabled ?
      (acc.status === 'active' ? '✅' : '❌') : '⏸️';
    console.log(`  ${i + 1}. ${status} ${acc.name}`);
    console.log(`     请求数: ${acc.requestCount}`);
    console.log(`     权重: ${acc.weight}`);
    console.log(`     最后使用: ${acc.lastUsed}`);
  });
  console.log('');

  return stats;
}
