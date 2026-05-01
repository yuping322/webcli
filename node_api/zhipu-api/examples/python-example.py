"""
Python OpenAI SDK 兼容使用示例

首先启动服务器: node server/openai-compatible-server.js
"""

from openai import OpenAI

client = OpenAI(
    api_key="sk-zhipu",
    base_url="http://localhost:8001/v1"
)

def non_stream_example():
    print("=== 非流式请求 ===")
    
    response = client.chat.completions.create(
        model="glm-5.1",
        messages=[{"role": "user", "content": "你好，请介绍一下你自己"}]
    )
    
    print(f"响应: {response.choices[0].message.content}")
    print(f"模型: {response.model}")
    print(f"Token 用量: {response.usage}")

def stream_example():
    print("=== 流式请求 ===")
    
    stream = client.chat.completions.create(
        model="glm-5.1",
        messages=[{"role": "user", "content": "请写一首关于编程的诗"}],
        stream=True
    )
    
    print("响应: ", end="")
    for chunk in stream:
        if chunk.choices[0].delta.content:
            print(chunk.choices[0].delta.content, end="")
    print()

def multi_turn_example():
    print("=== 多轮对话示例 ===")
    
    response = client.chat.completions.create(
        model="glm-5.1",
        messages=[
            {"role": "system", "content": "你是一个编程助手，请用中文回答问题。"},
            {"role": "user", "content": "什么是闭包？"},
            {"role": "assistant", "content": "闭包是函数和其词法环境的组合..."},
            {"role": "user", "content": "请给出一个 JavaScript 闭包的例子"},
        ]
    )
    
    print(f"响应: {response.choices[0].message.content}")

if __name__ == "__main__":
    print("ZhipuAI Python OpenAI SDK 示例")
    print("请确保服务器已启动: node server/openai-compatible-server.js")
    print()
    
    non_stream_example()
    stream_example()
    multi_turn_example()