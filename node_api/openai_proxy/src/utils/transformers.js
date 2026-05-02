export function buildOpenAIMessage(id, model, content, finishReason = null) {
  return {
    id: `chatcmpl-${id}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{
      index: 0,
      message: { role: 'assistant', content: content || '' },
      finish_reason: finishReason
    }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }
  };
}

export function buildOpenAIStreamChunk(id, model, content, finishReason = null) {
  return {
    id: `chatcmpl-${id}`,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{
      index: 0,
      delta: finishReason ? {} : { content: content || '' },
      finish_reason: finishReason
    }]
  };
}

export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

export function buildOpenAIUsage(promptText, completionText) {
  return {
    prompt_tokens: estimateTokens(promptText),
    completion_tokens: estimateTokens(completionText),
    total_tokens: estimateTokens(promptText) + estimateTokens(completionText)
  };
}

export function buildOpenAIError(message, type = 'server_error', code = null, status = 500) {
  return { error: { message, type, code, param: null } };
}
