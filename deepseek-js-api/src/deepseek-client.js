const axios = require('axios');
const { solvePoW } = require('./pow-solver');
require('dotenv').config();

const BASE = 'https://chat.deepseek.com';

const HEADERS = {
    'content-type': 'application/json',
    'origin': 'https://chat.deepseek.com',
    'referer': 'https://chat.deepseek.com/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36',
    'x-client-version': '2.0.2',
    'x-client-platform': 'web'
};

class DeepSeekClient {
    constructor(token, sessionId) {
        this.token = token || process.env.DEEPSEEK_TOKEN;
        this.sessionId = sessionId || process.env.DEEPSEEK_SESSION_ID;
        this.headers = Object.assign({}, HEADERS, { 'authorization': 'Bearer ' + this.token });
    }
    
    async createSession() {
        try {
            const res = await axios.post(BASE + '/api/v0/chat_session/create', {}, {
                headers: this.headers,
                timeout: 15000
            });
            if (res.data && res.data.data && res.data.data.biz_data && res.data.data.biz_data.chat_session) {
                this.sessionId = res.data.data.biz_data.chat_session.id;
                console.log('[Session] Created: ' + this.sessionId);
                return this.sessionId;
            }
        } catch (e) {
            console.error('[Session] Create failed:', e.message);
        }
        return this.sessionId;
    }
    
    async getPoW() {
        try {
            const res = await axios.post(BASE + '/api/v0/chat/create_pow_challenge', {
                target_path: '/api/v0/chat/completion'
            }, {
                headers: this.headers,
                timeout: 15000
            });
            if (res.data && res.data.code === 0) {
                const powResponse = await solvePoW(res.data.data.biz_data.challenge);
                console.log('[PoW] Solved');
                return powResponse;
            }
            throw new Error('PoW challenge failed: ' + JSON.stringify(res.data));
        } catch (e) {
            console.error('[PoW] Error:', e.message);
            throw e;
        }
    }
    
    async chat(prompt, options) {
        options = options || {};
        const thinking = options.thinking || false;
        const search = options.search || false;
        const stream = options.stream || false;
        
        if (!this.sessionId) {
            await this.createSession();
        }
        
        const powRes = await this.getPoW();
        const hdrs = Object.assign({}, this.headers, { 'x-ds-pow-response': powRes });
        
        const body = {
            chat_session_id: this.sessionId,
            parent_message_id: null,
            prompt: prompt,
            ref_file_ids: [],
            thinking_enabled: thinking,
            search_enabled: search,
            model_type: 'default'
        };
        
        console.log('[Chat] thinking=' + thinking + ', search=' + search + ', stream=' + stream);
        
        if (stream) {
            return axios.post(BASE + '/api/v0/chat/completion', body, {
                headers: hdrs,
                timeout: 120000,
                responseType: 'stream'
            });
        }
        
        // Non-stream: collect SSE
        const res = await axios.post(BASE + '/api/v0/chat/completion', body, {
            headers: hdrs,
            timeout: 120000,
            responseType: 'stream'
        });
        
        return new Promise(function(resolve, reject) {
            var content = '';
            var thinkingContent = '';
            res.data.on('data', function(chunk) {
                var lines = chunk.toString().split('\n');
                lines.forEach(function(line) {
                    if (!line.startsWith('data: ')) return;
                    var data = line.slice(6).trim();
                    if (data === '[DONE]') return;
                    try {
                        var obj = JSON.parse(data);
                        var v = obj.v;
                        var p = obj.p || '';
                        if (v) {
                            if (p.indexOf('thinking') !== -1 || p.indexOf('thought') !== -1) {
                                thinkingContent += v;
                            } else {
                                content += v;
                            }
                        }
                    } catch (e) {}
                });
            });
            res.data.on('end', function() {
                resolve({ content: content, thinkingContent: thinkingContent });
            });
            res.data.on('error', reject);
        });
    }
}

module.exports = DeepSeekClient;
