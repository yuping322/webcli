import site from './sites/volcengine.js';
const cookies = [{name:'vcloudWebId',value:'test12345'}];
const r = await site.verifySession(cookies);
console.log('VERIFY_RESULT:', JSON.stringify(r));
