const express = require('express');
const DeepSeekClient = require('./deepseek-client');
require('dotenv').config();

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 8000;
const client = new DeepSeekClient();

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', configured: !!process.env.DEEPSEEK_TOKEN });
});

// Admin page
app.get('/admin', (req, res) => {
    const token = process.env.DEEPSEEK_TOKEN || '';
    const sid = process.env.DEEPSEEK_SESSION_ID || '';
    res.send(`<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>DeepSeek Proxy</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh;display:flex;justify-content:center;padding-top:40px}
.c{background:#1e293b;border-radius:16px;padding:32px;width:600px;border:1px solid #334155}
h1{font-size:22px;margin-bottom:20px}
.s{display:flex;align-items:center;gap:8px;padding:12px 16px;border-radius:10px;margin-bottom:20px}
.ok{background:#064e3b;color:#6ee7b7}.no{background:#1e293b;color:#94a3b8}
.d{width:10px;height:10px;border-radius:50%;display:inline-block}
.dg{background:#22c55e}.dy{background:#64748b}
input{padding:12px 14px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:14px;width:100%;margin-bottom:12px}
button{padding:10px 20px;border-radius:8px;border:none;background:#2563eb;color:#fff;cursor:pointer;font-size:14px;width:100%}
button:hover{background:#1d4ed8}
</style>
</head>
<body>
<div class="c">
<h1>DeepSeek Proxy</h1>
<div class="s no"><span class="d dy"></span> 请配置 Token 和 Session ID</div>
<input id="token" placeholder="DeepSeek Token" value="${token}">
<input id="sid" placeholder="Session ID (可选)" value="${sid}">
<button onclick="save()">保存配置</button>
</div>
<script>
function save(){
    var t = document.getElementById('token').value;
    var s = document.getElementById('sid').value;
    fetch('/api/config',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({token:t,sid:s})})
    .then(function(r){return r.json()})
    .then(function(d){alert(d.ok?'保存成功':'失败: '+d.error)});
}
</script>
</body>
</html>`);
});

// Config API
app.post('/api/config', (req, res) => {
    const token = req.body.token;
    const sid = req.body.sid || '';
    if (!token) return res.json({ ok: false, error: 'Token required' });
    
    const fs = require('fs');
    const path = require('path');
    const envPath = path.join(__dirname, '..', '.env');
    const envContent = 'PORT=' + (process.env.PORT || 8000) + '\nDEEPSEEK_TOKEN=' + token + '\nDEEPSEEK_SESSION_ID=' + sid + '\n';
    fs.writeFileSync(envPath, envContent);
    
    process.env.DEEPSEEK_TOKEN = token;
    process.env.DEEPSEEK_SESSION_ID = sid;
    client.token = token;
    client.sessionId = sid;
    client.headers.authorization = 'Bearer ' + token;
    
    res.json({ ok: true });
});

// Models endpoint (OpenAI compatible)
app.get('/v1/models', (req, res) => {
    res.json({
        object: 'list',
        data: [
            { id: 'deepseek-default', object: 'model', created: 1704067200, owned_by: 'deepseek' },
            { id: 'deepseek-reasoner', object: 'model', created: 1704067200, owned_by: 'deepseek' },
            { id: 'deepseek-search', object: 'model', created: 1704067200, owned_by: 'deepseek' }
        ]
    });
});

// Chat completions (OpenAI compatible)
app.post('/v1/chat/completions', async (req, res) => {
    try {
        const messages = req.body.messages || [];
        const model = req.body.model || 'deepseek-default';
        const stream = req.body.stream || false;
        const prompt = messages[messages.length - 1]?.content || '';
        const thinking = model.indexOf('reasoner') !== -1;
        const search = model.indexOf('search') !== -1;
        
        if (stream) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');
            
            const response = await client.chat(prompt, { thinking: thinking, search: search, stream: true });
            
            const chatId = 'chatcmpl-' + Date.now();
            
            response.data.on('data', (chunk) => {
                const lines = chunk.toString().split('\n');
                lines.forEach((line) => {
                    if (line.indexOf('data: ') !== 0) return;
                    const data = line.slice(6).trim();
                    if (data === '[DONE]') {
                        res.write('data: [DONE]\n\n');
                        return;
                    }
                    try {
                        const obj = JSON.parse(data);
                        const content = obj.v || '';
                        if (content) {
                            const event = {
                                id: chatId,
                                object: 'chat.completion.chunk',
                                created: Math.floor(Date.now() / 1000),
                                model: model,
                                choices: [{ index: 0, delta: { content: content } }]
                            };
                            res.write('data: ' + JSON.stringify(event) + '\n\n');
                        }
                    } catch (e) {}
                });
            });
            
            response.data.on('end', () => { res.end(); });
            response.data.on('error', (e) => { res.end(); });
            
        } else {
            const result = await client.chat(prompt, { thinking: thinking, search: search });
            const content = result.content;
            const thinkingContent = result.thinkingContent;
            
            res.json({
                id: 'chatcmpl-' + Date.now(),
                object: 'chat.completion',
                created: Math.floor(Date.now() / 1000),
                model: model,
                choices: [{
                    index: 0,
                    message: {
                        role: 'assistant',
                        content: content,
                        reasoning_content: thinkingContent || undefined
                    },
                    finish_reason: 'stop'
                }]
            });
        }
    } catch (err) {
        console.error('[Chat] Error:', err.message);
        res.status(500).json({ error: { message: err.message } });
    }
});

app.listen(PORT, () => {
    console.log('\n DeepSeek Proxy running on http://localhost:' + PORT);
    console.log(' Admin: http://localhost:' + PORT + '/admin\n');
});
