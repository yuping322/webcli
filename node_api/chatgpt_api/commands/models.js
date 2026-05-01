import { ChatGPTClient } from '../request/chatgpt-client.js';

/**
 * 列出可用模型
 * <cli> models
 */
export async function modelsCommand(args) {
  const client = new ChatGPTClient();

  console.log('🤖 获取可用模型列表...');
  const models = await client.getModels();

  console.log('');
  console.log(`可用模型 (${models.length} 个):`);
  console.log('');

  models.forEach((model, i) => {
    console.log(`${i + 1}. ${model.slug}`);
    if (model.title) console.log(`   名称: ${model.title}`);
    if (model.description) console.log(`   描述: ${model.description}`);
    if (model.max_tokens) console.log(`   最大 tokens: ${model.max_tokens}`);
    console.log('');
  });

  return models;
}
