# JoinQuant Notebook API 真实URL测试记录

---

## JoinQuant Notebook - run-notebook (基础)
**时间**: 2026-04-30 13:45:02
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /tmp/test_notebook.py --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb"`

**输入**:
- 代码文件: `/tmp/test_notebook.py` (内容: `print('test')`)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134502.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_20260430_134502.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print('test')\n",
      "msg_id": "b47f2c6f78aa4f1cbb5d00496271d47d",
      "websocket_session_id": "1a039ed41002483ab84e903d882281ad",
      "execution_count": 1,
      "status": "ok",
      "text_output": "test\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "test\n"
        }
      ]
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb (基础路径)
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134502.ipynb (创建的临时 Notebook)

---

## JoinQuant Notebook - run-notebook (--mode all)
**时间**: 2026-04-30 13:45:19
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /tmp/test_notebook.py --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb" --mode all`

**输入**:
- 代码文件: `/tmp/test_notebook.py` (内容: `print('test')`)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`
- mode: `all` (全量执行所有 Cell)

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134519.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_20260430_134519.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print('test')\n",
      "msg_id": "313af531a1ed4f6da14692d5efc874ee",
      "websocket_session_id": "794332dfb82d494698006c136dc411e7",
      "execution_count": 1,
      "status": "ok",
      "text_output": "test\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "test\n"
        }
      ]
    }
  ],
  "mode": "all",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb (基础路径)
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134519.ipynb (创建的临时 Notebook)

---

## JoinQuant Notebook - run-notebook (--cell-index 0)
**时间**: 2026-04-30 13:45:32
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /tmp/test_notebook.py --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb" --cell-index 0`

**输入**:
- 代码文件: `/tmp/test_notebook.py` (内容: `print('test')`)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`
- cell-index: `0` (指定执行第 0 个 Cell)

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134532.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_20260430_134532.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print('test')\n",
      "msg_id": "d9e24be88360466295658c174940096a",
      "websocket_session_id": "e3c501433eb84249a3a1b9c040e5400d",
      "execution_count": 1,
      "status": "ok",
      "text_output": "test\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "test\n"
        }
      ]
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb (基础路径)
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134532.ipynb (创建的临时 Notebook)

---

## JoinQuant Notebook - run-notebook (--no-shutdown --no-delete)
**时间**: 2026-04-30 13:45:44
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /tmp/test_notebook.py --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb" --no-shutdown --no-delete`

**输入**:
- 代码文件: `/tmp/test_notebook.py` (内容: `print('test')`)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`
- no-shutdown: `true` (不关闭 Kernel)
- no-delete: `true` (不删除临时 Notebook)

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134544.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_20260430_134544.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print('test')\n",
      "msg_id": "5ebd41ceedf84385893b3371c5133e6f",
      "websocket_session_id": "32e7460376184509ab36c6dbfb758c1b",
      "execution_count": 1,
      "status": "ok",
      "text_output": "test\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "test\n"
        }
      ]
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": false,
  "autoDeleteNotebook": false
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb (基础路径)
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134544.ipynb (保留的 Notebook，用于后续 execute-cell 和 delete-notebook 测试)

---

## JoinQuant Notebook - run-notebook (--timeout 30000)
**时间**: 2026-04-30 13:45:58
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /tmp/test_notebook.py --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb" --timeout 30000`

**输入**:
- 代码文件: `/tmp/test_notebook.py` (内容: `print('test')`)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`
- timeout: `30000` (30秒超时)

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134558.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_20260430_134558.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print('test')\n",
      "msg_id": "98c111fd332a419490367f58239702b1",
      "websocket_session_id": "8bd728b98a1a4b0ab254db6d9e8c2edd",
      "execution_count": 1,
      "status": "ok",
      "text_output": "test\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "test\n"
        }
      ]
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb (基础路径)
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134558.ipynb (创建的临时 Notebook)

---

## JoinQuant Notebook - execute-cell
**时间**: 2026-04-30 13:46:10
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js execute-cell --notebook-id "策略测试_20260430_134544.ipynb" --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb" --cell-index 0`

**输入**:
- notebook-id: `策略测试_20260430_134544.ipynb` (之前 --no-delete 保留的 Notebook)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`
- cell-index: `0` (执行第 0 个 Cell)

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134544.ipynb",
  "cell_index": 0,
  "execution_count": 2,
  "outputs": [
    {
      "output_type": "stream",
      "name": "stdout",
      "text": "test\n"
    }
  ],
  "text_output": "test\n",
  "auto_created_notebook": false,
  "auto_deleted_notebook": null
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134544.ipynb (执行指定 Cell)

---

## JoinQuant Notebook - delete-notebook
**时间**: 2026-04-30 13:46:22
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js delete-notebook --notebook-id "策略测试_20260430_134544.ipynb" --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb"`

**输入**:
- notebook-id: `策略测试_20260430_134544.ipynb` (要删除的 Notebook)
- notebook-url: `https://www.joinquant.com/user/21333940833/notebooks/test.ipynb`

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "策略测试_20260430_134544.ipynb"
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/策略测试_20260430_134544.ipynb (DELETE 请求删除 Notebook)

---

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `run-notebook` (基础) | ✅ 成功 | 创建→执行→删除完整生命周期 |
| `run-notebook --mode all` | ✅ 成功 | 全量执行所有 Cell |
| `run-notebook --cell-index 0` | ✅ 成功 | 指定执行特定 Cell |
| `run-notebook --no-shutdown --no-delete` | ✅ 成功 | 保留 Notebook 和 Kernel 用于调试 |
| `run-notebook --timeout 30000` | ✅ 成功 | 自定义超时时间 |
| `execute-cell` | ✅ 成功 | 对已有 Notebook 执行特定 Cell |
| `delete-notebook` | ✅ 成功 | 删除指定 Notebook |

### 注意事项
1. 所有命令都需要通过 `--notebook-url` 指定基础路径
2. `run-notebook` 默认会创建临时 Notebook，执行完成后自动删除
3. 使用 `--no-shutdown --no-delete` 可以保留 Notebook 供后续操作
4. `execute-cell` 可以对已存在的 Notebook 执行指定 Cell
5. `delete-notebook` 用于手动清理不再需要的 Notebook
