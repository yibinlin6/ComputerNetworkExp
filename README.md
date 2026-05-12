# 算法可视化演示系统

基于 Web 的《数据结构与算法》可视化演示系统 —— 前后端分离架构，WebSocket 实时通信，Canvas 动态渲染。

## 项目结构

```
exp7/
├── 实验报告.md
├── README.md
├── docs/                        # 实验指导书
│   └── ...指导书.docx / .pdf / .md
├── backend/                     # 后端 (Python + FastAPI)
│   ├── main.py                  # FastAPI 主服务 (HTTP校验 + WebSocket游标式推送)
│   ├── algorithms.py            # 算法步骤拆解器 (堆创建 + 快速排序)
│   └── requirements.txt
└── frontend/                    # 前端 (原生 HTML/CSS/JS)
    ├── index.html               # 主页面
    ├── style.css                # 样式
    ├── main.js                  # 主控制器（状态机 + 前端历史回溯）
    ├── socket.js                # WebSocket 通信模块
    └── visualizer.js            # Canvas 可视化渲染引擎
```

## 环境要求

- **Python 3.8+** （推荐 3.10+）
- **现代浏览器**（Chrome / Edge / Firefox，需支持 Canvas 和 WebSocket）

## 本地运行步骤

### 1. 安装后端依赖

```bash
# 创建虚拟环境（推荐）
python3 -m venv venv
source venv/bin/activate   # Linux/Mac
# venv\Scripts\activate    # Windows

# 安装依赖
pip install -r backend/requirements.txt
```

> 如果虚拟环境中已有 `uvicorn` 和 `fastapi`，可跳过此步。

### 2. 启动后端服务

```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

启动成功后会看到：

```
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

### 3. 打开前端页面

**方式一（推荐）**：直接用浏览器打开 `frontend/index.html`

```bash
# Linux
xdg-open frontend/index.html

# Mac
open frontend/index.html

# Windows
start frontend/index.html
```

**方式二**：用 Python 内置 HTTP 服务器

```bash
cd frontend
python3 -m http.server 3000
# 浏览器访问 http://localhost:3000
```

## 功能特性

### 核心功能
 描述说明
- **堆创建（建大顶堆）**：可视化展示自下而上的堆调整过程
- **快速排序**：可视化展示分区与递归排序过程
- **链表操作**：可视化展示链表尾部插入节点过程（HEAD → 节点 → null）
- **二叉树遍历**：可视化展示前序/中序/后序遍历过程（访问节点高亮）
- **多算法切换**：下拉菜单选择算法，自动切换输入提示和可视化模式
- **实时 WebSocket 通信**：步骤数据实时推送，无需轮询

### 扩展功能（选做实现）

#### 1. 演示速度调节
- 滑块左慢右快（×1 ~ ×10），标签实时显示倍率
- 演示过程中拖动滑块可**动态调整**推送间隔
- 后端按 `interval = 2.5 / speed` 计算间隔

#### 2. 单步执行（稳定版）
- 点击 **"下一步 ▶"** 按钮，每次只前进一个算法步骤
- 后端采用**游标式控制**，每次 `step_once` 只推送一条步骤
- 查看历史后点击"下一步"可前进至下一条历史步骤

#### 3. 上一步回溯（前端历史）
- 点击 **"上一步 ◀"** 按钮，回看上一条已渲染步骤
- 前端维护完整步骤历史 `stepHistory`，无需后端重算
- 仅在**暂停/单步/完成**状态下可用

#### 4. 播放控制
- **暂停 ⏸**：暂停自动播放，与后端 `pause` 指令同步
- **继续 ▶**：恢复自动播放，与后端 `resume` 指令同步
- **重置 ✖**：清空画布和历史，恢复初始状态

#### 5. 状态机管理
前端维护五种状态，按钮可用性自动同步：
| 状态 | 提交 | 暂停 | 继续 | 下一步 | 上一步 | 重置 |
|------|------|------|------|--------|--------|------|
| idle | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| auto | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ |
| paused | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |
| step | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |
| completed | ❌ | ❌ | 重新开始 | ❌ | ✅ | ✅ |

## 测试验证

### 快速功能测试

1. 打开页面，默认选中"堆创建"，输入框预填 `4,1,3,2,16,9,10,14,8`
2. 点击 **"提交并演示"**，观察 Canvas 中树形结构的逐步变化
3. 演示中点击 **"暂停 ⏸"** 停止，点击 **"继续 ▶"** 恢复
4. 点击 **"下一步 ▶"** 手动控制每步执行
5. 点击 **"上一步 ◀"** 回看上一步（需先暂停）
6. 拖动 **速度滑块** 调节演示快慢（演示中实时生效）
7. 点击 **"重置 ✖"** 清除画布，恢复初始状态
8. 切换算法为"快速排序"，输入 `5,3,8,4,2,7,1,6` 并演示

### HTTP 接口测试

```bash
# 合法输入 - 堆创建
curl -X POST http://localhost:8000/api/submit \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"heap","data":[4,1,3,2,16,9,10,14,8]}'
# → {"ok":true,"error":""}

# 非法输入
curl -X POST http://localhost:8000/api/submit \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"heap","data":["a","b"]}'
# → {"ok":false,"error":"第1个元素'a'不是整数"}

# 快速排序
curl -X POST http://localhost:8000/api/submit \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"quicksort","data":[5,3,8,4,2,7,1,6]}'
# → {"ok":true,"error":""}
```

### WebSocket 指令测试

```bash
# 使用 wscat 或 Python websockets 库测试
# 连接后发送：
{"action":"start","algorithm":"heap","data":[4,1,3,2,16,9,10,14,8],"speed":5}
{"action":"step_once"}    # 单步执行一次
{"action":"pause"}         # 暂停
{"action":"resume"}        # 继续
{"action":"set_speed","speed":10}  # 调到最快
{"action":"reset"}          # 重置
```

## 测试用例参考

| 算法     | 输入数据                           | 预期步数 | 预期最终结果 / 访问顺序     |
| -------- | ---------------------------------- | -------- | --------------------------- |
| 堆创建   | `4,1,3,2,16,9,10,14,8`            | 32       | `[16,14,10,8,1,9,3,2,4]`   |
| 快速排序 | `5,3,8,4,2,7,1,6`                 | 42       | `[1,2,3,4,5,6,7,8]`        |
| 链表操作 | `5,3,8,1,9`                       | 7        | `[5,3,8,1,9]`              |
| 树遍历-前序 | `1,2,3,4,5,6,7`               | 9        | `[1,2,4,5,3,6,7]`         |
| 树遍历-中序 | `1,2,3,4,5,6,7`               | 9        | `[4,2,5,1,6,3,7]`         |
| 树遍历-后序 | `1,2,3,4,5,6,7`               | 9        | `[4,5,2,6,7,3,1]`         |
| 非法输入 | `a,b,c`                            | -        | 错误提示: "不是整数"        |
| 空输入   | (留空)                             | -        | 错误提示: "请输入数据"      |

## 常见问题

**Q: 点击"提交并演示"后提示"连接后端失败"？**

A: 确认后端服务已启动（`uvicorn main:app --host 0.0.0.0 --port 8000`），且端口 8000 未被占用。

**Q: 页面不显示动画？**

A: 确保使用支持 Canvas 和 WebSocket 的现代浏览器（Chrome/Edge/Firefox 均可）。

**Q: 后端启动报 `ModuleNotFoundError`？**

A: 确认在 `backend/` 目录下执行 `uvicorn main:app` 命令，或先 `cd backend`。

**Q: 如何更换端口？**

A: 修改启动命令的 `--port` 参数，同时需修改 `frontend/socket.js` 和 `frontend/main.js` 中的 `localhost:8000` 为对应端口。

**Q: "上一步"按钮为什么是灰的？**

A: "上一步"仅在**暂停/单步/完成**状态下可用。演示中需先点击"暂停"，或等演示完成后使用。

**Q: 单步执行时为什么有时会跳两步？**

A: 已修复。后端采用游标式控制，每次 `step_once` 只推送一条步骤，不再依赖 `setTimeout` 模拟。

---

*实验完成时间：2026 年 5 月*
