// OpenAI SDK 兼容使用示例

// 首先启动服务器: node server/openai-compatible-server.js

import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-zhipu',
  baseURL: 'http://localhost:8001/v1',
});

async function nonStreamExample() {
  console.log('=== 非流式请求 ===');

  const completion = await openai.chat.completions.create({
    model: 'glm-5.1',
    messages: [{ role: 'user', content: '你好，请介绍一下你自己' }],
  });

  console.log('响应:', completion.choices[0].message.content);
  console.log('模型:', completion.model);
  console.log('Token 用量:', completion.usage);
}

async function streamExample() {
  console.log('=== 流式请求 ===');

  const stream = await openai.chat.completions.create({
    model: 'glm-5.1',
    messages: [{ role: 'user', content: '请写一首关于编程的诗' }],
    stream: true,
  });

  process.stdout.write('响应: ');
  for await (const chunk of stream) {
    process.stdout.write(chunk.choices[0]?.delta?.content || '');
  }
  console.log('');
}

async function multiTurnExample() {
  console.log('=== 多轮对话示例 ===');

  const completion = await openai.chat.completions.create({
    model: 'glm-5.1',
    messages: [
      { role: 'system', content: '你是一个编程助手，请用中文回答问题。' },
      { role: 'user', content: '什么是闭包？' },
      { role: 'assistant', content: '闭包是函数和其词法环境的组合...' },
      { role: 'user', content: '请给出一个 JavaScript 闭包的例子' },
    ],
  });

  console.log('响应:', completion.choices[0].message.content);
}

async function modelsExample() {
  console.log('=== 获取模型列表 ===');

  const models = await openai.models.list();
  for await (const model of models) {
    console.log(`- ${model.id}`);
  }
}

console.log('OpenAI SDK 兼容示例');
console.log('请确保服务器已启动: node server/openai-compatible-server.js');
console.log('');

// nonStreamExample();
// streamExample();
// multiTurnExample();
// modelsExample();