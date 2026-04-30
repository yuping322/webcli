import { KimiClient } from './kimi-client.js';

export async function sendMessage(message, options = {}) {
  const client = new KimiClient({ model: options.model });
  
  const response = await client.sendMessage({
    message,
    model: options.model,
    conversationId: options.conversationId,
    stream: false
  });

  console.log('\n🤖 Kimi Response:');
  console.log('----------------------------------------');
  console.log(response.content);
  console.log('----------------------------------------');
  
  if (response.conversationId) {
    console.log(`\n📋 Conversation ID: ${response.conversationId}`);
  }

  return response;
}

export async function sendBatchMessages(messages, options = {}) {
  const client = new KimiClient({ model: options.model });
  const results = [];

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    console.log(`\n[${i + 1}/${messages.length}] Sending: ${msg.substring(0, 50)}...`);
    
    try {
      const response = await client.sendMessage({
        message: msg,
        model: options.model,
        conversationId: options.conversationId,
        stream: false
      });

      results.push({ success: true, response });
      console.log(`✅ Success`);
      
      if (i < messages.length - 1) {
        await new Promise(r => setTimeout(r, 2000));
      }
    } catch (e) {
      console.error(`❌ Failed: ${e.message}`);
      results.push({ success: false, error: e.message });
    }
  }

  return results;
}