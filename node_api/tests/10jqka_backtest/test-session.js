import { ensure10jqkaSession } from './request/ensure-session.js';

async function testSession() {
  try {
    console.log('🔍 Testing 10jqka Backtest session...\n');

    console.log('1. Verifying auth via ensure10jqkaSession...');
    const result = await ensure10jqkaSession({ forceRefresh: false });

    if (result.authenticated) {
      console.log('   ✅ Auth verification passed!');
      console.log('   User:', result.user || 'unknown');
      console.log('   Session refreshed:', result.refreshed);
    } else {
      console.log('   ❌ Auth failed: session not authenticated.');
    }

    console.log('\n🏁 Test finished.');

  } catch (e) {
    console.error('\n❌ Test execution failed:', e.message);
    process.exit(1);
  }
}

testSession();
