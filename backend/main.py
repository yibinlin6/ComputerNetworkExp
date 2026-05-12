"""
算法可视化演示系统 —— 后端主服务（游标式播放控制）
基于 FastAPI + WebSocket，实现 HTTP 校验接口与 WebSocket 实时步骤推送。
支持：自动播放 / 单步执行 / 动态调速 / 重置
"""

import asyncio
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from algorithms import (
    generate_heap_steps, generate_quicksort_steps,
    generate_linked_list_steps, generate_tree_traversal_steps,
    validate_heap_input, validate_quicksort_input,
    validate_linked_list_input, validate_tree_traversal_input,
)

app = FastAPI(title="算法可视化演示系统")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- HTTP：输入校验接口 ----------
# 该接口主要提供给前端在正式由 WebSocket 开始前，验证用户输入数据是否合法。
# 采用 RESTful API 的 POST 请求。如果数据非法，可直接在这里拦截并返回明确错误。

@app.post("/api/submit")
def submit(req: dict):
    """
    处理前端提交的数据校验请求。
    接收包含 "algorithm" (算法名字) 和 "data" (待执行算法的数据) 的 JSON 字典。
    """
    algorithm = req.get("algorithm", "heap")
    data = req.get("data", [])
    
    # 针对不同的算法调用对应的数据校验函数
    if algorithm == "heap":
        ok, err = validate_heap_input(data)
    elif algorithm == "quicksort":
        ok, err = validate_quicksort_input(data)
    elif algorithm == "linked_list":
        ok, err = validate_linked_list_input(data)
    elif algorithm == "tree_traversal":
        ok, err = validate_tree_traversal_input(data)
    else:
        ok, err = False, f"不支持的算法类型: {algorithm}"
        
    # 返回校验结果，ok表示验证是否通过，error包含具体的报错信息字符串
    return {"ok": ok, "error": err}


# ---------- WebSocket：游标式播放控制 ----------
# 这是整个可视化的核心通信入口。使用 WebSocket 维持一个长连接，
# 以便后端主动向前端定时推送（自动播放）步进状态，同时也接收前端发来的播放器控制指令（暂停、继续、单步等）。

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    # 接受客户端的 WebSocket 连接
    await ws.accept()

    # 连接级状态（用可变容器（如 dict、list）保存，避免在内部嵌套函数中触发 nonlocal 作用域问题）
    S = {
        "steps": [],          # 离线生成好的全部步骤列表
        "cursor": 0,          # 当前播放到哪个步骤的游标位置（指代 S["steps"] 的索引）
        "mode": "idle",       # 当前播放器模式状态：idle(空闲) | auto(自动播放) | paused(暂停) | step(单步) | completed(播放结束)
        "paused": asyncio.Event(), # 异步事件，用来阻塞或唤醒 auto_play_loop，实现暂停和继续
        "interval_ref": [0.5],     # 自动播放时的推送时间间隔（秒），使用数组是为了在闭包内也能修改它
        "auto_task": None,         # 保存正在运行的自动播放异步任务引用，用于停止或取消该任务
    }
    # 初始化事件为通过状态，允许运行
    S["paused"].set()

    async def send_current_step() -> bool:
        """
        发送并推进步骤。
        将当前游标指向的步骤数据 JSON 推送给前端浏览器，随后游标 +1。
        返回 True 表示成功发送且还有后续帧；返回 False 表示已结束。
        """
        if S["cursor"] < len(S["steps"]):
            # 向绑定的 ws 对象通过 JSON 格式发送具体的步骤信息
            await ws.send_json(S["steps"][S["cursor"]])
            S["cursor"] += 1
            
            # 如果是最后一步了，额外给客户端发一个 done 的信息，以让前端结束动画与控制状态
            if S["cursor"] >= len(S["steps"]):
                await ws.send_json({"type": "done"})
                S["mode"] = "completed"
            return True
        return False

    async def auto_play_loop():
        """
        自动播放循环：在 auto (自动播放) 模式下，间隔等待固定时长（受前端倍速调节影响），逐条推送帧步骤。
        """
        while S["cursor"] < len(S["steps"]) and S["mode"] == "auto":
            # 如果 S["paused"] 被 clear()，这句 await 就会卡住，达到暂停功能；
            # 如果前端发送 Resume，set() 这句等待就会结束，进入下一个执行点。
            await S["paused"].wait()
            
            await send_current_step()
            
            # 如果没被暂停/打断，休眠设定的时间后再进行下一个循坏推送
            if S["mode"] == "auto":
                await asyncio.sleep(S["interval_ref"][0])
                
        # 补充结束时的兜底处理
        if S["cursor"] >= len(S["steps"]):
            await ws.send_json({"type": "done"})
            S["mode"] = "completed"

    def cancel_auto():
        """取消当前正在后台定期推流的自动播放任务（如果它正在运行的话）"""
        if S["auto_task"] and not S["auto_task"].done():
            S["auto_task"].cancel()

    try:
        while True:
            raw = await ws.receive_text()
            msg = json.loads(raw)
            action = msg.get("action", "")

            # ---- start: 校验 + 生成步骤 + 进入 auto 模式 ----
            if action == "start":
                cancel_auto()

                algorithm = msg.get("algorithm", "heap")
                data = msg.get("data", [])
                speed = msg.get("speed", 5)
                traversal_type = msg.get("traversal_type", "preorder")
                S["interval_ref"][0] = 2.5 / speed

                ok, err = False, ""
                if algorithm == "heap":
                    ok, err = validate_heap_input(data)
                    if ok:
                        S["steps"] = generate_heap_steps(data)
                elif algorithm == "quicksort":
                    ok, err = validate_quicksort_input(data)
                    if ok:
                        S["steps"] = generate_quicksort_steps(data)
                elif algorithm == "linked_list":
                    ok, err = validate_linked_list_input(data)
                    if ok:
                        S["steps"] = generate_linked_list_steps(data)
                elif algorithm == "tree_traversal":
                    ok, err = validate_tree_traversal_input(data)
                    if ok:
                        S["steps"] = generate_tree_traversal_steps(data, traversal_type)
                else:
                    ok, err = False, f"不支持的算法: {algorithm}"

                if not ok:
                    await ws.send_json({"type": "error", "message": err})
                    continue

                S["cursor"] = 0
                S["mode"] = "auto"
                await ws.send_json({
                    "type": "meta",
                    "algorithm": algorithm,
                    "total_steps": len(S["steps"]),
                })

                S["paused"].set()
                S["auto_task"] = asyncio.create_task(auto_play_loop())

            # ---- step_once: 单步执行（稳定版）----
            elif action == "step_once":
                if S["mode"] in ("auto", "paused", "step"):
                    S["mode"] = "step"
                    cancel_auto()
                    await send_current_step()

            # ---- pause: 暂停自动播放 ----
            elif action == "pause":
                S["mode"] = "paused"
                S["paused"].clear()
                await ws.send_json({"type": "control", "state": "paused"})

            # ---- resume: 恢复自动播放 ----
            elif action == "resume":
                S["mode"] = "auto"
                S["paused"].set()
                if not S["auto_task"] or S["auto_task"].done():
                    S["auto_task"] = asyncio.create_task(auto_play_loop())
                await ws.send_json({"type": "control", "state": "resumed"})

            # ---- set_speed: 动态调整速度 ----
            elif action == "set_speed":
                speed = msg.get("speed", 5)
                S["interval_ref"][0] = 2.5 / speed

            # ---- reset: 重置一切 ----
            elif action == "reset":
                S["mode"] = "idle"
                cancel_auto()
                S["steps"] = []
                S["cursor"] = 0
                await ws.send_json({"type": "control", "state": "reset"})

            # ---- prev: 上一步（后端配合前端历史回放）----
            elif action == "prev":
                if S["mode"] in ("paused", "step", "completed") and S["cursor"] > 0:
                    S["cursor"] -= 1
                    await ws.send_json({
                        "type": "prev_step",
                        "step": S["steps"][S["cursor"]],
                        "cursor": S["cursor"],
                    })

    except WebSocketDisconnect:
        pass
    finally:
        cancel_auto()


# ---------- 启动入口 ----------

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
