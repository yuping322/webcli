import { sendMessage } from './request/message-sender.js';
import { writeFileSync } from 'fs';

const start = Date.now();
try {
  const result = await sendMessage('direct test', { model: 'doubao-default' });
  const elapsed = Date.now() - start;
  writeFileSync('test_direct_send_output.txt', `SUCCESS in ${elapsed}ms\n${JSON.stringify(result, null, 2)}`);
} catch (err) {
  const elapsed = Date.now() - start;
  writeFileSync('test_direct_send_output.txt', `ERROR in ${elapsed}ms\n${err.message}\n${err.stack}`);
}
