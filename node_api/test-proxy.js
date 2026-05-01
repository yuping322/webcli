#!/usr/bin/env node

import { proxyFetch, hasProxy, proxyUrl } from './common/proxy-utils.js';

console.log('Proxy info:');
console.log('  hasProxy:', hasProxy);
console.log('  proxyUrl:', proxyUrl);
console.log();

if (hasProxy) {
  console.log('Testing proxy with httpbin...');
  try {
    const response = await proxyFetch('https://httpbin.org/get');
    const data = await response.json();
    console.log('Success! Response:', JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error:', error);
  }
} else {
  console.log('No proxy configured. Set HTTPS_PROXY to test.');
}
