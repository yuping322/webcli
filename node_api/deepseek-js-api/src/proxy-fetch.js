import { ProxyAgent, fetch as undiciFetch } from 'undici';

export function createProxyFetch() {
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';

    if (proxyUrl) {
        console.log(`🔌 使用代理: ${proxyUrl}`);
        const dispatcher = new ProxyAgent(proxyUrl);
        return (url, options = {}) => {
            return undiciFetch(url, {
                ...options,
                dispatcher
            });
        };
    }

    return fetch;
}

export const proxyFetch = createProxyFetch();