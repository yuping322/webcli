
import { RiceQuantNotebookClient } from './node_api/ricequant_strategy/request/ricequant-notebook-client.js';

async function test() {
  const client = new RiceQuantNotebookClient({
    sessionFile: './node_api/.sessions/ricequant.json',
    notebookUrl: 'https://www.ricequant.com/research/user/user_497381/lab'
  });
  console.log('Client:', {
    origin: client.origin,
    userId: client.userId,
    baseUrl: client.baseUrl,
    notebookPath: client.notebookPath,
    directNotebookUrl: client.directNotebookUrl,
    xsrfToken: client.xsrfToken,
  });

  // Try listing contents
  try {
    const listUrl = client.buildApiUrl('contents');
    console.log('Listing contents at:', listUrl);
    const result = await client.requestJson(listUrl);
    console.log('Contents:', JSON.stringify(result, null, 2));
  } catch (e) {
    console.error('Error listing contents:', e.message);
  }
}

test();
