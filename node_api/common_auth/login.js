import { AuthManager } from './auth-manager.js';
import site10jqka from './sites/10jqka.js';
import siteBaidu from './sites/baidu.js';
import siteBigQuant from './sites/bigquant.js';
import siteChatGLM from './sites/chatglm.js';
import siteChatGPT from './sites/chatgpt.js';
import siteDeepSeek from './sites/deepseek.js';
import siteDoubao from './sites/doubao.js';
import siteGemini from './sites/gemini.js';
import siteGuorn from './sites/guorn.js';
import siteJoinQuant from './sites/joinquant.js';
import siteKimi from './sites/kimi.js';
import siteLixinger from './sites/lixinger.js';
import siteRiceQuant from './sites/ricequant.js';
import siteThsQuant from './sites/thsquant.js';
import siteVolcengine from './sites/volcengine.js';
import siteZhipu from './sites/zhipu.js';
import readline from 'node:readline';

const sites = {
  '10jqka': site10jqka,
  'baidu': siteBaidu,
  'bigquant': siteBigQuant,
  'chatglm': siteChatGLM,
  'chatgpt': siteChatGPT,
  'deepseek': siteDeepSeek,
  'doubao': siteDoubao,
  'gemini': siteGemini,
  'guorn': siteGuorn,
  'joinquant': siteJoinQuant,
  'kimi': siteKimi,
  'lixinger': siteLixinger,
  'ricequant': siteRiceQuant,
  'thsquant': siteThsQuant,
  'volcengine': siteVolcengine,
  'zhipu': siteZhipu
};

async function main() {
  const args = process.argv.slice(2);
  const siteId = args[0];
  const isTest = args.includes('--test');
  const isVerify = args.includes('--verify');
  
  if (!siteId || (siteId !== 'all' && !sites[siteId])) {
    console.error('使用方法: node login.js <site_id|all> [--method=auto|manual|local|import] [--test] [--verify]');
    console.log('可用站点:', Object.keys(sites).concat('all').join(', '));
    process.exit(1);
  }

  const methodArg = args.find(arg => arg.startsWith('--method='));
  const method = methodArg ? methodArg.split('=')[1] : 'all';

  // 验证模式（非浏览器）
  if (isVerify) {
    const sitesToVerify = siteId === 'all' ? Object.keys(sites) : [siteId];
    const results = [];
    
    for (const id of sitesToVerify) {
      const manager = new AuthManager(sites[id]);
      const session = manager.loadSession();
      
      if (!session || !session.cookies) {
        results.push({ site: id, status: '无session', user: '', message: '未找到session文件或没有cookies' });
        continue;
      }
      
      try {
        const relevantCookies = manager.filterCookiesByDomain(session.cookies);
        const verifyResult = manager.normalizeVerify(await sites[id].verifySession(relevantCookies, session));
        results.push({
          site: id,
          status: verifyResult.success ? '✅ 成功' : '❌ 失败',
          user: verifyResult.user || '',
          message: verifyResult.message || ''
        });
      } catch (e) {
        results.push({ site: id, status: '⚠️ 错误', user: '', message: e.message || '验证出错' });
      }
    }
    
    // 打印结果
    console.log('\n' + '='.repeat(80));
    console.log('验证结果');
    console.log('='.repeat(80));
    for (const r of results) {
      console.log(`\n【${r.site}】 ${r.status}`);
      if (r.user) console.log(`   用户: ${r.user}`);
      if (r.message) console.log(`   消息: ${r.message}`);
    }
    
    const successCount = results.filter(r => r.status === '✅ 成功').length;
    const totalCount = results.length;
    console.log('\n' + '='.repeat(80));
    console.log(`总计: ${successCount}/${totalCount} 成功`);
    console.log('='.repeat(80));
    
    process.exit(0);
  }

  // 视觉验证模式
  if (isTest) {
    if (siteId === 'all') {
      for (const id of Object.keys(sites)) {
        await new AuthManager(sites[id]).testSessionHeaded();
      }
    } else {
      await new AuthManager(sites[siteId]).testSessionHeaded();
    }
    process.exit(0);
  }

  // 手动导入模式
  if (method === 'import') {
    if (siteId === 'all') {
      console.error('❌ "all" 暂不支持手动导入模式。');
      process.exit(1);
    }
    await handleImport(siteId);
    process.exit(0);
  }

  const sitesToLogin = siteId === 'all' ? Object.keys(sites) : [siteId];

  for (const id of sitesToLogin) {
    console.log(`\n🚀 启动 [${id}] 登录流程 (方式: ${method})...`);
    const manager = new AuthManager(sites[id]);
    try {
      const cookies = await manager.getValidSession({ method });
      console.log(`✨ [${id}] 完成！`);
    } catch (err) {
      console.error(`❌ [${id}] 失败: ${err.message}`);
    }
  }

  process.exit(0);
}

async function handleImport(siteId) {
  const manager = new AuthManager(sites[siteId]);
  console.log(`\n🍪 正在为 [${siteId}] 手动导入 Cookies...`);
  console.log('请从浏览器插件导出 JSON 并粘贴到此处（粘贴完成后按 Ctrl+D 结束）：');
  console.log('--------------------------------------------------');

  const rl = readline.createInterface({ input: process.stdin });
  let buffer = '';
  
  return new Promise((resolve) => {
    rl.on('line', line => buffer += line);
    rl.on('close', async () => {
      try {
        await manager.importCookies(buffer);
        resolve();
      } catch (e) {
        resolve();
      }
    });
  });
}

main();
