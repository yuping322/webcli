import axios from 'axios';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { createProxyFetch } from './proxy-fetch.js';
import { solvePoW } from './pow-solver.js';

const BASE = 'https://chat.deepseek.com';
const proxyFetch = createProxyFetch();

const HEADERS = {
    'content-type': 'application/json',
    'origin': BASE,
    'referer': BASE + '/',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
    'x-client-version': '2.0.2',
    'x-client-platform': 'web'
};

export class DeepSeekClient {
    constructor(options = {}) {
        this._auth = null;
        this.token = options.token || process.env.DEEPSEEK_TOKEN || undefined;
        this.sessionId = options.sessionId || process.env.DEEPSEEK_SESSION_ID || undefined;
    }

    async _ensureAuth() {
        if (!this._auth) {
            this._auth = await ensureAuth('deepseek');
        }
        return this._auth;
    }

    getToken() {
        if (this._auth?.token) return this._auth.token;
        return this.token;
    }

    getCookieHeader() {
        if (this._auth?.cookieHeader) return this._auth.cookieHeader;
        return '';
    }

    getHeaders(extraHeaders = {}) {
        const cookieHeader = this.getCookieHeader();
        const token = this.getToken();

        const headers = {
            ...HEADERS,
            ...extraHeaders
        };

        // Always send both cookie and authorization when available (not either/or)
        if (cookieHeader) {
            headers['cookie'] = cookieHeader;
        }
        if (token) {
            headers['authorization'] = 'Bearer ' + token;
        }

        return headers;
    }

    async ensureAuthenticated() {
        await this._ensureAuth();
    }

    async createSession() {
        try {
            const res = await axios.post(BASE + '/api/v0/chat_session/create', {}, {
                headers: this.getHeaders(),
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
                headers: this.getHeaders(),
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

    async sendMessage(options = {}) {
        const {
            message,
            model = 'deepseek-default',
            thinking = false,
            search = false,
            stream = false
        } = options;

        if (!message) {
            throw new Error('Message is required');
        }

        await this.ensureAuthenticated();

        console.log(`[DeepSeek] Sending message (thinking=${thinking}, search=${search}, stream=${stream})...`);

        if (!this.sessionId) {
            await this.createSession();
        }

        const powRes = await this.getPoW();
        const hdrs = this.getHeaders({ 'x-ds-pow-response': powRes });

        const body = {
            chat_session_id: this.sessionId,
            parent_message_id: null,
            prompt: message,
            ref_file_ids: [],
            thinking_enabled: thinking,
            search_enabled: search,
            model_type: model.includes('reasoner') ? 'reasoner' : (model.includes('search') ? 'search' : 'default')
        };

        if (stream) {
            return axios.post(BASE + '/api/v0/chat/completion', body, {
                headers: hdrs,
                timeout: 120000,
                responseType: 'stream'
            });
        }

        const res = await axios.post(BASE + '/api/v0/chat/completion', body, {
            headers: hdrs,
            timeout: 120000
        });

        // Handle JSON response directly
        if (res.data && typeof res.data === 'object') {
            const data = res.data.data?.biz_data || res.data.data || res.data;
            // Try multiple response formats
            let content = '';
            let thinkingContent = '';

            if (typeof data === 'string') {
                content = data;
            } else if (data && data.completion) {
                content = data.completion;
            } else if (data && data.response) {
                content = data.response;
            } else if (data && data.content) {
                content = data.content;
            } else if (data && data.choices && data.choices[0]) {
                const choice = data.choices[0];
                if (choice.message) {
                    content = choice.message.content || '';
                    thinkingContent = choice.message.reasoning_content || '';
                } else if (choice.delta) {
                    content = choice.delta.content || '';
                } else if (choice.text) {
                    content = choice.text;
                }
            } else if (data && data.messages && data.messages.length > 0) {
                const lastMsg = data.messages[data.messages.length - 1];
                content = lastMsg.content || '';
                thinkingContent = lastMsg.reasoning_content || '';
            }

            if (!content && !thinkingContent) {
                console.warn('[DeepSeek] Warning: Could not extract content from JSON response, raw keys:', Object.keys(data || {}));
            }

            return { content, thinkingContent, messageId: 'msg-' + Date.now() };
        }

        // Fallback: handle SSE stream even for non-stream requests if server returns it
        if (res.data && typeof res.data.on === 'function') {
            return new Promise((resolve, reject) => {
                let content = '';
                let thinkingContent = '';
                let rawChunks = [];
                res.data.on('data', (chunk) => {
                    const lines = chunk.toString().split('\n');
                    lines.forEach((line) => {
                        rawChunks.push(line);
                        if (!line.startsWith('data: ')) return;
                        const data = line.slice(6).trim();
                        if (data === '[DONE]') return;
                        try {
                            const obj = JSON.parse(data);
                            const v = obj.v || '';
                            const p = obj.p || '';
                            if (v) {
                                if (p.indexOf('thinking') !== -1 || p.indexOf('thought') !== -1) {
                                    thinkingContent += v;
                                } else {
                                    content += v;
                                }
                            }
                            // Also try OpenAI-like format
                            if (!v && obj.choices && obj.choices[0]) {
                                const delta = obj.choices[0].delta || obj.choices[0].message || {};
                                if (delta.content) content += delta.content;
                                if (delta.reasoning_content) thinkingContent += delta.reasoning_content;
                            }
                        } catch (e) {}
                    });
                });
                res.data.on('end', () => {
                    if (!content && !thinkingContent) {
                        console.warn('[DeepSeek] Warning: No content extracted from SSE. Raw chunks:', rawChunks.slice(0, 5));
                    }
                    resolve({ content, thinkingContent, messageId: 'msg-' + Date.now() });
                });
                res.data.on('error', reject);
            });
        }

        // Fallback: handle string response directly (may contain SSE data)
        if (typeof res.data === 'string') {
            const text = res.data;
            // Try to parse as SSE format
            const lines = text.split('\n');
            let content = '';
            let thinkingContent = '';
            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const data = line.slice(6).trim();
                if (data === '[DONE]') continue;
                try {
                    const obj = JSON.parse(data);
                    const v = obj.v || '';
                    const p = obj.p || '';

                    // Handle DeepSeek-specific format
                    if (v) {
                        // Check for thinking content
                        if (p.indexOf('thinking') !== -1 || p.indexOf('thought') !== -1) {
                            thinkingContent += v;
                        }
                        // Check for content updates
                        else if (p.indexOf('content') !== -1 || p === 'response/fragments/-1/content') {
                            content += v;
                        }
                        // Handle plain text fragments (when p is empty or not specified)
                        else if (!p || p === '') {
                            content += v;
                        }
                    }

                    // Handle nested response structure (initial message)
                    if (obj.v && obj.v.response && obj.v.response.fragments) {
                        for (const frag of obj.v.response.fragments) {
                            if (frag.type === 'RESPONSE' && frag.content) {
                                content = frag.content; // Initial content
                            }
                        }
                    }

                    // Also try OpenAI-like format
                    if (!v && obj.choices && obj.choices[0]) {
                        const delta = obj.choices[0].delta || obj.choices[0].message || {};
                        if (delta.content) content += delta.content;
                        if (delta.reasoning_content) thinkingContent += delta.reasoning_content;
                    }
                } catch (e) {}
            }
            // If no content extracted from SSE parsing, return raw string
            if (!content && !thinkingContent) {
                return { content: text, thinkingContent: '', messageId: 'msg-' + Date.now() };
            }
            return { content, thinkingContent, messageId: 'msg-' + Date.now() };
        }

        console.warn('[DeepSeek] Warning: Unexpected response type:', typeof res.data);
        return { content: '', thinkingContent: '', messageId: 'msg-' + Date.now() };
    }

    // ==================== Conversation API (inferred endpoints - verify via browser) ====================

    async getConversations(options = {}) {
        await this.ensureAuthenticated();
        try {
            const res = await axios.get(BASE + '/api/v0/chat_session/list', {
                headers: this.getHeaders(),
                params: { limit: options.limit || 20, offset: options.offset || 0 },
                timeout: 15000
            });
            const data = res.data?.data?.biz_data || res.data?.data || res.data || {};
            return {
                items: data.sessions || data.chat_sessions || data.items || data.list || [],
                total: data.total || 0,
                limit: options.limit || 20,
                offset: options.offset || 0
            };
        } catch (e) {
            console.warn('[Conversation] List failed:', e.message);
            throw e;
        }
    }

    async getConversation(sessionId) {
        await this.ensureAuthenticated();
        try {
            const res = await axios.get(BASE + '/api/v0/chat/history', {
                headers: this.getHeaders(),
                params: { chat_session_id: sessionId },
                timeout: 15000
            });
            const data = res.data?.data?.biz_data || res.data?.data || res.data || {};
            return {
                id: sessionId,
                title: data.title || '未命名对话',
                model: data.model || 'deepseek-default',
                messages: data.messages || data.history || []
            };
        } catch (e) {
            console.warn('[Conversation] Get failed:', e.message);
            throw e;
        }
    }

    async deleteConversation(sessionId) {
        await this.ensureAuthenticated();
        try {
            await axios.post(BASE + '/api/v0/chat_session/delete', {
                chat_session_id: sessionId
            }, {
                headers: this.getHeaders(),
                timeout: 15000
            });
            return { success: true, conversationId: sessionId };
        } catch (e) {
            console.warn('[Conversation] Delete failed:', e.message);
            throw e;
        }
    }

    async getModels() {
        return [
            { slug: 'deepseek-default', title: 'DeepSeek Default' },
            { slug: 'deepseek-reasoner', title: 'DeepSeek Reasoner' },
            { slug: 'deepseek-search', title: 'DeepSeek Search' }
        ];
    }
}