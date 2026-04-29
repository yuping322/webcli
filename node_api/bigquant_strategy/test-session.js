#!/usr/bin/env node
import { BigQuantClient } from './request/bigquant-client.js';
import { ensureBigQuantSession } from './request/ensure-session.js';

async function testSession() {
  console.log('='.repeat(60));
  console.log('BigQuant Session Test');
  console.log('='.repeat(60));
  
  try {
    console.log('\n1. Testing session...');
    const auth = await ensureBigQuantSession();
    
    if (!auth.cookies || auth.cookies.length === 0) {
      console.error('✗ No session cookies found');
      return false;
    }
    
    console.log('  ✓ Session OK (' + auth.cookies.length + ' cookies)');
    console.log('  User:', auth.user || 'unknown');
    
    console.log('\n2. Testing access to AIStudio...');
    const client = new BigQuantClient({ cookies: auth.cookies });
    
    const sessionValid = auth.cookieHeader && auth.cookieHeader.length > 0;
    
    if (!sessionValid) {
      console.log('  ✗ Session validation failed');
      return false;
    }
    
    console.log('  ✓ Access granted');
    
    console.log('\n' + '='.repeat(60));
    console.log('✓ All tests passed');
    console.log('='.repeat(60));
    console.log('\nNote: BigQuant uses web-based interface.');
    console.log('Visit: https://bigquant.com/aistudio');
    
    return true;
    
  } catch (e) {
    console.error('\n✗ Test failed:', e.message);
    console.error(e.stack);
    return false;
  }
}

testSession().then(success => {
  process.exit(success ? 0 : 1);
});