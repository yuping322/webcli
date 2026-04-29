import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

export function loadLocalEnv(metaUrl) {
  const dir = dirname(fileURLToPath(metaUrl));
  config({ path: join(dir, '.env') });
}
