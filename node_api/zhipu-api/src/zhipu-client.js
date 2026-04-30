import { ensureAuth } from '../../common_auth/auto-login.js';
import { createProxyFetch } from './proxy-fetch.js';

const BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
const proxyFetch = createProxyFetch();

const DEFAULT_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36';

const SUPPORTED_MODELS = [
    { slug: 'glm-5.1', title: 'GLM-5.1 最新旗舰' },
    { slug: 'glm-5', title: 'GLM-5 高智能基座' },
    { slug: 'glm-5-turbo', title: 'GLM-5-Turbo' },
    { slug: 'glm-4.7', title: 'GLM-4.7 高智能' },
    { slug: 'glm-4.6', title: 'GLM-4.6 超强性能' },
    { slug: 'glm-4.5-air', title: 'GLM-4.5-Air 高性价比' },
    { slug: 'glm-4.5-airx', title: 'GLM-4.5-AirX 高性价比极速' },
    { slug: 'glm-5v-turbo', title: 'GLM-5V-Turbo 多模态' },
    { slug: 'glm-4.6v', title: 'GLM-4.6V 视觉推理' },
    { slug: 'glm-4.7-flash', title: 'GLM-4.7-Flash 免费' },
    { slug: 'glm-4-flash-250414', title: 'GLM-4-Flash-250414 免费' },
    { slug: 'glm-4v-flash', title: 'GLM-4V-Flash 免费' },
];

export class ZhipuClient {
    constructor(options = {}) {
        this._auth = null;
        this.apiKey = options.apiKey || process.env.ZHIPUAI_API_KEY;
    }

    async _ensureAuth() {
        if (!this._auth) {
            // 优先使用环境变量API Key
            if (this.apiKey) {
                this._auth = { token: this.apiKey, cookieHeader: '' };
                return this._auth;
            }
            // 否则尝试从浏览器获取
            this._auth = await ensureAuth('zhipu');
        }
        return this._auth;
    }

    getApiKey() {
        if (this._auth?.token) return this._auth.token;
        return this.apiKey;
    }

    getHeaders(extraHeaders = {}) {
        const apiKey = this.getApiKey();

        const headers = {
            'Content-Type': 'application/json',
            'User-Agent': DEFAULT_USER_AGENT,
            'Accept': 'application/json',
            ...extraHeaders
        };

        if (apiKey) {
            headers['Authorization'] = `Bearer ${apiKey}`;
        }

        return headers;
    }

    async ensureAuthenticated() {
        await this._ensureAuth();
        const apiKey = this.getApiKey();
        if (!apiKey) {
            throw new Error('未配置智谱AI API Key。请设置 ZHIPUAI_API_KEY 环境变量');
        }
    }

    async sendMessage(options = {}) {
        const {
            messages,
            model = 'glm-5.1',
            stream = false,
            temperature = 1.0,
            max_tokens = 1024,
            thinking = null
        } = options;

        if (!messages || messages.length === 0) {
            throw new Error('Messages are required');
        }

        await this.ensureAuthenticated();

        console.log(`[Zhipu] Sending message to ${model} (stream=${stream})...`);

        const body = {
            model,
            messages,
            stream,
            temperature,
            max_tokens
        };

        if (thinking) {
            body.thinking = thinking;
        }

        try {
            const response = await proxyFetch(`${BASE_URL}/chat/completions`, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`[Zhipu] HTTP ${response.status}: ${errorText}`);
                throw new Error(`API error: ${response.status} - ${errorText}`);
            }

            if (stream) {
                return response;
            }

            const data = await response.json();
            return this.parseResponse(data);
        } catch (error) {
            console.error('[Zhipu] Error:', error.message);
            throw error;
        }
    }

    parseResponse(data) {
        const choice = data.choices?.[0];
        if (!choice) {
            throw new Error('Invalid response format');
        }

        return {
            id: data.id || '',
            request_id: data.request_id || '',
            model: data.model || '',
            content: choice.message?.content || '',
            reasoning_content: choice.message?.reasoning_content || '',
            finish_reason: choice.finish_reason || '',
            usage: data.usage || {},
            raw: data
        };
    }

    async getModels() {
        return SUPPORTED_MODELS;
    }
}