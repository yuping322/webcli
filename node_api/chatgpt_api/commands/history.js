import { ChatGPTClient } from '../request/chatgpt-client.js';

/**
 * 列出对话历史
 * <cli> history [--limit <n>] [--all] [--search <query>] [--offset <n>]
 */
export async function historyCommand(args) {
  const client = new ChatGPTClient();

  const limit = args.all ? 100 : (args.limit ? parseInt(args.limit) : 10);
  const offset = args.offset ? parseInt(args.offset) : 0;
  const searchQuery = args.search;

  if (searchQuery) {
    // Search conversations
    console.log(`🔍 搜索对话: "${searchQuery}"...`);
    const results = await client.searchConversations(searchQuery, { limit });

    console.log('');
    console.log(`找到 ${results.length} 个匹配的对话:`);
    console.log('');

    results.forEach((conv, i) => {
      const date = new Date(conv.create_time * 1000).toLocaleString('zh-CN');
      console.log(`${i + 1}. ${conv.title || 'Untitled'}`);
      console.log(`   ID: ${conv.id}`);
      console.log(`   创建: ${date}`);
      console.log('');
    });

    return results;
  } else {
    // List conversations
    console.log(`📋 获取对话列表 (最多 ${limit} 个, 偏移 ${offset})...`);

    const result = await client.getConversations({ limit, offset });

    console.log('');
    console.log(`找到 ${result.items.length} 个对话 (总共 ${result.total} 个):`);
    console.log('');

    result.items.forEach((conv, i) => {
      const date = new Date(conv.create_time * 1000).toLocaleString('zh-CN');
      const updateDate = new Date(conv.update_time * 1000).toLocaleString('zh-CN');
      console.log(`${i + 1}. ${conv.title || 'Untitled'}`);
      console.log(`   ID: ${conv.id}`);
      console.log(`   创建: ${date}`);
      console.log(`   更新: ${updateDate}`);
      console.log('');
    });

    if (result.hasMore) {
      console.log('💡 还有更多对话，使用 --all 或 --offset 查看更多');
    }

    return result;
  }
}

/**
 * 显示对话详情
 * <cli> show <id>
 */
export async function showCommand(args, conversationId) {
  if (!conversationId) {
    console.error('❌ 请提供对话 ID');
    console.log('💡 用法: show <id>');
    process.exit(1);
  }

  const client = new ChatGPTClient();

  console.log(`📖 获取对话详情: ${conversationId}...`);
  const conv = await client.getConversation(conversationId);

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`标题: ${conv.title || 'Untitled'}`);
  console.log(`ID: ${conv.id}`);
  console.log(`创建时间: ${new Date(conv.create_time * 1000).toLocaleString('zh-CN')}`);
  console.log(`更新时间: ${new Date(conv.update_time * 1000).toLocaleString('zh-CN')}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');

  // Show messages
  if (conv.mapping) {
    const messages = Object.values(conv.mapping)
      .filter(m => m.message && m.message.content && m.message.content.parts)
      .sort((a, b) => (a.message.create_time || 0) - (b.message.create_time || 0));

    console.log(`消息数量: ${messages.length}`);
    console.log('');

    messages.forEach((m, i) => {
      const role = m.message.author.role;
      const content = m.message.content.parts.join('');
      const icon = role === 'user' ? '👤' : '🤖';

      console.log(`${icon} ${role.toUpperCase()}:`);
      console.log(content);
      console.log('');
    });
  }

  return conv;
}

/**
 * 删除对话
 * <cli> delete <id>
 */
export async function deleteCommand(args, conversationId) {
  if (!conversationId) {
    console.error('❌ 请提供对话 ID');
    console.log('💡 用法: delete <id>');
    process.exit(1);
  }

  const client = new ChatGPTClient();

  console.log(`🗑️  删除对话: ${conversationId}...`);
  await client.deleteConversation(conversationId);

  console.log('✅ 对话已删除');
  return { success: true, conversationId };
}

/**
 * 重命名对话
 * <cli> rename <id> <title>
 */
export async function renameCommand(args, conversationId, newTitle) {
  if (!conversationId || !newTitle) {
    console.error('❌ 请提供对话 ID 和新标题');
    console.log('💡 用法: rename <id> <新标题>');
    process.exit(1);
  }

  const client = new ChatGPTClient();

  console.log(`✏️  重命名对话: ${conversationId} -> "${newTitle}"...`);
  await client.renameConversation(conversationId, newTitle);

  console.log('✅ 对话已重命名');
  return { success: true, conversationId, title: newTitle };
}

/**
 * 清空所有对话
 * <cli> clear
 */
export async function clearCommand(args) {
  const client = new ChatGPTClient();

  console.log('⚠️  此操作将清空所有对话');
  console.log('🗑️  清空所有对话...');

  await client.clearConversations();

  console.log('✅ 所有对话已清空');
  return { success: true };
}
