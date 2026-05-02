import { ensureAuth } from '../../common_auth/auto-login.js';
import { ChatGLMBrowserClient } from '../browser/chatglm-browser-client.js';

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

export class ChatGLMClient {
    constructor(options = {}) {
        this._auth = null;
        this.browserClient = null;
        this.useBrowser = options.useBrowser !== undefined ? options.useBrowser : true;
        this.headless = options.headless !== undefined ? options.headless : false;
    }

    async _ensureAuth() {
        if (!this._auth) {
            this._auth = await ensureAuth('chatglm');
        }
        return this._auth;
    }

    async ensureAuthenticated() {
        const auth = await this._ensureAuth();

        if (!auth.cookies || auth.cookies.length === 0) {
            throw new Error('未发现 ChatGLM 浏览器会话。请先运行 node common_auth/login.js chatglm 登录');
        }

        // 检查现有 browserClient 是否仍然存活
        if (this.browserClient) {
            try {
                await this.browserClient._ensurePageOpen();
                return; // 浏览器仍然存活，无需重新创建
            } catch {
                console.log('[ChatGLM] 浏览器实例已失效，重新创建...');
                await this.browserClient.close().catch(() => {});
                this.browserClient = null;
            }
        }

        if (this.useBrowser) {
            this.browserClient = new ChatGLMBrowserClient({
                headless: this.headless,
                cookies: auth.cookies,
                model: process.env.CHATGLM_DEFAULT_MODEL || 'glm-5.1'
            });
            await this.browserClient.launch();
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

        const lastMessage = messages[messages.length - 1];
        const content = typeof lastMessage === 'string' ? lastMessage : lastMessage.content;

        console.log(`[ChatGLM] 发送消息到 ${model} (stream=${stream})...`);

        if (this.browserClient) {
            return await this.browserClient.sendMessage(content, { model });
        }

        throw new Error('浏览器客户端未初始化');
    }

    parseResponse(data) {
        return {
            id: data.id || '',
            request_id: data.request_id || '',
            model: data.model || '',
            content: data.content || '',
            reasoning_content: data.reasoning_content || '',
            finish_reason: data.finish_reason || '',
            usage: data.usage || {},
            raw: data
        };
    }

    async getModels() {
        return SUPPORTED_MODELS;
    }

    async getAccountInfo() {
        await this.ensureAuthenticated();
        return {
            provider: 'chatglm',
            mode: this.useBrowser ? 'browser' : 'unknown',
        };
    }

    async close() {
        if (this.browserClient) {
            await this.browserClient.close();
            this.browserClient = null;
        }
    }
}
