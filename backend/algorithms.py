"""
算法步骤拆解器
================

本模块将多种算法执行过程拆解为“可逐步播放”的标准化步骤（step）。
每个 step 都是 JSON-serializable 的 dict，可直接通过 WebSocket 推送到前端。

通用字段约定（不同算法会有扩展字段）：
- step_id: 步骤序号（从 0 开始，严格递增）
- type: 步骤类型（init / compare / swap / highlight / complete / ...）
- array: 当前数据快照（用于前端按帧渲染）
- highlight: 当前需要高亮的索引列表
- description: 当前步骤的人类可读说明

设计原则：
- 每一步都保存“快照”，确保前端可以无状态回放任意步骤。
- 尽量把算法关键动作拆成细粒度步骤，提升教学可读性。
"""

import copy
from typing import List, Dict, Any


def generate_heap_steps(data: List[int]) -> List[Dict[str, Any]]:
    """
    生成大顶堆构建过程的步骤序列。

    算法思路：
    - 从最后一个非叶子节点开始，自底向上执行 sift-down。
    - 每次比较/交换都记录为一步，供前端逐帧渲染。

    参数:
    - data: 原始输入数组

    返回:
    - steps: 标准化步骤列表
    """
    steps: List[Dict[str, Any]] = []
    # 深拷贝输入，避免外部数据被原地修改。
    arr = copy.deepcopy(data)
    n = len(arr)
    step_id = 0

    steps.append({
        "step_id": step_id,
        "type": "init",
        "array": copy.deepcopy(arr),
        "highlight": [],
        "description": f"初始数组: {arr}，准备从最后一个非叶子节点开始建堆"
    })
    step_id += 1

    # 大顶堆构建起点：最后一个非叶子节点。
    # 对长度 n 的数组，最后一个非叶子节点索引为 n//2 - 1。
    start = n // 2 - 1
    for i in range(start, -1, -1):
        steps.append({
            "step_id": step_id,
            "type": "highlight",
            "array": copy.deepcopy(arr),
            "highlight": [i],
            "description": f"开始调整非叶子节点索引 {i}（值 {arr[i]}）"
        })
        step_id += 1

        # 从节点 i 开始下沉，内部会持续向 steps 追加细粒度步骤。
        _sift_down_steps(arr, i, n, steps, step_id)
        step_id += len([s for s in steps[-10:] if s["step_id"] >= step_id])  # won't work well, let me track properly

    # Actually, let me just redo the step_id tracking properly after sift_down
    # Let me rewrite this more carefully

    # Final complete step
    steps.append({
        "step_id": len(steps),
        "type": "complete",
        "array": copy.deepcopy(arr),
        "highlight": [],
        "description": f"建堆完成！最终大顶堆: {arr}"
    })

    # 统一重排 step_id，确保序号连续。
    # （前面下沉阶段追加步骤较灵活，这里最终归一化最稳妥。）
    for idx, s in enumerate(steps):
        s["step_id"] = idx

    return steps


def _sift_down_steps(arr: List[int], i: int, n: int,
                     steps: List[Dict[str, Any]], step_id: int) -> int:
    """
    对索引 i 执行一次“下沉（sift-down）”，并记录过程步骤。

    规则：
    - 先与左子节点比较，再与右子节点比较。
    - 若子节点更大，则更新 largest。
    - 若 largest 发生变化，交换后递归继续下沉。

    返回:
    - 本次下沉结束后的 step_id（供调用方继续编号）。
    """
    # 假定当前节点最大，后续用左右子节点不断修正。
    largest = i
    left = 2 * i + 1
    right = 2 * i + 2

    if left < n:
        steps.append({
            "step_id": step_id,
            "type": "compare",
            "array": copy.deepcopy(arr),
            "highlight": [largest, left],
            "description": f"比较节点 {largest}（值 {arr[largest]}）与左子节点 {left}（值 {arr[left]}）"
        })
        step_id += 1

        if arr[left] > arr[largest]:
            steps.append({
                "step_id": step_id,
                "type": "highlight",
                "array": copy.deepcopy(arr),
                "highlight": [left],
                "description": f"左子节点 {left}（值 {arr[left]}）更大，标记为最大"
            })
            step_id += 1
            largest = left

    if right < n:
        steps.append({
            "step_id": step_id,
            "type": "compare",
            "array": copy.deepcopy(arr),
            "highlight": [largest, right],
            "description": f"比较当前最大节点 {largest}（值 {arr[largest]}）与右子节点 {right}（值 {arr[right]}）"
        })
        step_id += 1

        if arr[right] > arr[largest]:
            steps.append({
                "step_id": step_id,
                "type": "highlight",
                "array": copy.deepcopy(arr),
                "highlight": [right],
                "description": f"右子节点 {right}（值 {arr[right]}）更大，标记为最大"
            })
            step_id += 1
            largest = right

    # largest 发生变化，说明父节点违反了大顶堆性质，需要交换并继续下沉。
    if largest != i:
        old_i_val, old_largest_val = arr[i], arr[largest]
        arr[i], arr[largest] = arr[largest], arr[i]
        steps.append({
            "step_id": step_id,
            "type": "swap",
            "array": copy.deepcopy(arr),
            "highlight": [i, largest],
            "description": f"交换节点 {i}（值 {old_i_val}）与节点 {largest}（值 {old_largest_val}）"
        })
        step_id += 1

        # 交换后，新的子树根（largest）可能仍不满足堆性质，递归处理。
        step_id = _sift_down_steps(arr, largest, n, steps, step_id)

    return step_id


# ---- Quick Sort ----

def generate_quicksort_steps(data: List[int]) -> List[Dict[str, Any]]:
    """
    生成快速排序步骤（中点 pivot + 双指针 i/j 对撞分区）。

    可视化重点：
    - pivot_idx: 本轮分区使用的基准索引
    - i_idx / j_idx: 双指针当前位置（供前端渲染指针标签）
    """
    steps: List[Dict[str, Any]] = []
    arr = copy.deepcopy(data)
    # 用单元素列表保存计数器，便于在递归中“按引用”更新。
    step_id = [0]

    steps.append({
        "step_id": step_id[0],
        "type": "init",
        "array": copy.deepcopy(arr),
        "highlight": [],
        "description": f"初始数组: {arr}，开始快速排序"
    })
    step_id[0] += 1

    _quicksort_recursive(arr, 0, len(arr) - 1, steps, step_id)

    steps.append({
        "step_id": step_id[0],
        "type": "complete",
        "array": copy.deepcopy(arr),
        "highlight": [],
        "description": f"快速排序完成！排序结果: {arr}"
    })
    step_id[0] += 1

    return steps


def _quicksort_recursive(arr: List[int], low: int, high: int,
                         steps: List[Dict[str, Any]], step_id: List[int]):
    """递归处理区间 [low, high]，并持续向 steps 追加分区步骤。"""
    # 递归终止：区间长度 <= 1，无需继续分区。
    if low >= high:
        if low == high:
            # 单元素区间也记录一步，帮助前端展示“此分支已完成”。
            steps.append({
                "step_id": step_id[0],
                "type": "highlight",
                "array": copy.deepcopy(arr),
                "highlight": [low],
                "range": [low, high],
                "description": f"区间 [{low}, {high}] 只有一个元素，无需排序"
            })
            step_id[0] += 1
        return

    # 分区后返回：左区间结束位置、右区间开始位置，以及本轮 pivot 信息。
    left_end, right_start, pivot_idx, pivot_val = _partition_two_pointer(arr, low, high, steps, step_id)

    steps.append({
        "step_id": step_id[0],
        "type": "highlight",
        "array": copy.deepcopy(arr),
        "highlight": [left_end, right_start] if low <= left_end and right_start <= high else [],
        "pivot_idx": pivot_idx,
        "i_idx": right_start,
        "j_idx": left_end,
        "range": [low, high],
        "description": (
            f"分区完成：pivot={pivot_val}（初始中点索引 {pivot_idx}）将区间切分为"
            f"左区间 [{low}, {left_end}] 与右区间 [{right_start}, {high}]"
        )
    })
    step_id[0] += 1

    # 继续递归左右子区间。
    _quicksort_recursive(arr, low, left_end, steps, step_id)
    _quicksort_recursive(arr, right_start, high, steps, step_id)


def _partition_two_pointer(arr: List[int], low: int, high: int,
                           steps: List[Dict[str, Any]], step_id: List[int]) -> tuple:
    """
    Hoare 风格双指针分区。

    流程：
    - 选取中点元素值作为 pivot（pivot 值固定，不随交换改变）。
    - i 从左向右找 >= pivot 的元素。
    - j 从右向左找 <= pivot 的元素。
    - 若 i <= j，则交换（或相遇时记录无需交换），随后 i++, j--。

    返回:
    - (j, i, pivot_idx, pivot)
      其中 [low, j] 是左区间，[i, high] 是右区间。
    """
    pivot_idx = (low + high) // 2
    pivot = arr[pivot_idx]

    steps.append({
        "step_id": step_id[0],
        "type": "pivot",
        "array": copy.deepcopy(arr),
        "highlight": [],
        "pivot_idx": pivot_idx,
        "i_idx": low,
        "j_idx": high,
        "range": [low, high],
        "description": (
            f"选取中点 pivot = {pivot}（索引 {pivot_idx}），"
            f"设置双指针 i={low}, j={high} 开始对撞分区"
        )
    })
    step_id[0] += 1

    i, j = low, high
    while i <= j:
        # i 右移：跳过已经位于左侧正确区域的元素。
        while i <= high and arr[i] < pivot:
            steps.append({
                "step_id": step_id[0],
                "type": "compare",
                "array": copy.deepcopy(arr),
                "highlight": [i],
                "pivot_idx": pivot_idx,
                "i_idx": i,
                "j_idx": j,
                "range": [low, high],
                "description": f"i 指针右移：arr[{i}]={arr[i]} < pivot={pivot}"
            })
            step_id[0] += 1
            i += 1

        # j 左移：跳过已经位于右侧正确区域的元素。
        while j >= low and arr[j] > pivot:
            steps.append({
                "step_id": step_id[0],
                "type": "compare",
                "array": copy.deepcopy(arr),
                "highlight": [j],
                "pivot_idx": pivot_idx,
                "i_idx": i,
                "j_idx": j,
                "range": [low, high],
                "description": f"j 指针左移：arr[{j}]={arr[j]} > pivot={pivot}"
            })
            step_id[0] += 1
            j -= 1

        if i <= j:
            # i 和 j 均停在“各自不该在当前侧”的元素位置，准备交换/相遇处理。
            steps.append({
                "step_id": step_id[0],
                "type": "compare",
                "array": copy.deepcopy(arr),
                "highlight": [i, j],
                "pivot_idx": pivot_idx,
                "i_idx": i,
                "j_idx": j,
                "range": [low, high],
                "description": (
                    f"指针停下：i={i}（arr[{i}]={arr[i]}）, "
                    f"j={j}（arr[{j}]={arr[j]}）"
                )
            })
            step_id[0] += 1

            if i != j:
                old_i, old_j = arr[i], arr[j]
                arr[i], arr[j] = arr[j], arr[i]
                steps.append({
                    "step_id": step_id[0],
                    "type": "swap",
                    "array": copy.deepcopy(arr),
                    "highlight": [i, j],
                    "pivot_idx": pivot_idx,
                    "i_idx": i,
                    "j_idx": j,
                    "range": [low, high],
                    "description": (
                        f"交换越界元素：arr[{i}]={old_i} ↔ arr[{j}]={old_j}，"
                        f"把较大值放右侧、较小值放左侧"
                    )
                })
                step_id[0] += 1
            else:
                steps.append({
                    "step_id": step_id[0],
                    "type": "highlight",
                    "array": copy.deepcopy(arr),
                    "highlight": [i],
                    "pivot_idx": pivot_idx,
                    "i_idx": i,
                    "j_idx": j,
                    "range": [low, high],
                    "description": f"i 与 j 在索引 {i} 相遇，无需交换"
                })
                step_id[0] += 1

            i += 1
            j -= 1

    return j, i, pivot_idx, pivot


# ---- Linked List ----

def generate_linked_list_steps(data: List[int]) -> List[Dict[str, Any]]:
    """
    生成链表构建步骤。

    说明：
    - 这里用数组 arr 表示“链表节点顺序”，前端根据该顺序绘制节点与箭头。
    - 每次 append 一个值，对应“尾插一个新节点”。
    """
    steps: List[Dict[str, Any]] = []
    arr: List[int] = []
    step_id = 0

    steps.append({
        "step_id": step_id, "type": "init", "array": [],
        "highlight": [],
        "description": "初始空链表（HEAD → null）"
    })
    step_id += 1

    for val in data:
        arr.append(val)
        steps.append({
            "step_id": step_id, "type": "insert",
            "array": list(arr), "highlight": [len(arr) - 1],
            "description": f"在链表尾部插入节点 — 值 = {val}；新节点链接到前一个节点的 next 指针"
        })
        step_id += 1

    steps.append({
        "step_id": step_id, "type": "complete",
        "array": list(arr), "highlight": [],
        "description": f"链表构建完成，共 {len(arr)} 个节点: {' → '.join(str(v) for v in arr)}"
    })
    return steps


# ---- Tree Traversal ----

def generate_tree_traversal_steps(data: List[int], traversal_type: str) -> List[Dict[str, Any]]:
    """
    生成二叉树遍历步骤。

    输入数组按完全二叉树层序存储：
    - 左孩子: 2*i + 1
    - 右孩子: 2*i + 2

    visited 保存“已访问节点索引顺序”，用于前端标注访问次序。
    """
    steps: List[Dict[str, Any]] = []
    visited: List[int] = []
    step_id = [0]
    arr = list(data)
    n = len(arr)

    # 遍历类型到中文名映射，仅用于描述文案。
    names = {"preorder": "前序遍历", "inorder": "中序遍历", "postorder": "后序遍历"}

    steps.append({
        "step_id": step_id[0], "type": "init", "array": arr,
        "highlight": [], "visited": [], "traversal_type": traversal_type,
        "description": f"开始{names.get(traversal_type, traversal_type)}"
    })
    step_id[0] += 1

    if traversal_type == "preorder":
        _preorder(arr, 0, n, visited, steps, step_id)
    elif traversal_type == "inorder":
        _inorder(arr, 0, n, visited, steps, step_id)
    elif traversal_type == "postorder":
        _postorder(arr, 0, n, visited, steps, step_id)

    visited_vals = [arr[i] for i in visited]
    steps.append({
        "step_id": step_id[0], "type": "complete", "array": arr,
        "highlight": [], "visited": list(visited),
        "traversal_type": traversal_type,
        "description": f"遍历完成！访问顺序: {visited_vals}"
    })
    step_id[0] += 1
    return steps


def _visit_node(idx: int, arr: List[int], visited: List[int],
                steps: List[Dict[str, Any]], step_id: List[int]):
    """记录一次“访问节点”动作，并更新 visited 与步骤流。"""
    visited.append(idx)
    steps.append({
        "step_id": step_id[0], "type": "visit",
        "array": arr, "highlight": [idx], "visited": list(visited),
        "description": f"访问节点 {idx}（值 {arr[idx]}）"
    })
    step_id[0] += 1


def _preorder(arr: List[int], idx: int, n: int, visited: List[int],
              steps: List[Dict[str, Any]], step_id: List[int]):
    """前序：根 -> 左 -> 右。"""
    if idx >= n:
        return
    _visit_node(idx, arr, visited, steps, step_id)
    _preorder(arr, 2 * idx + 1, n, visited, steps, step_id)
    _preorder(arr, 2 * idx + 2, n, visited, steps, step_id)


def _inorder(arr: List[int], idx: int, n: int, visited: List[int],
             steps: List[Dict[str, Any]], step_id: List[int]):
    """中序：左 -> 根 -> 右。"""
    if idx >= n:
        return
    _inorder(arr, 2 * idx + 1, n, visited, steps, step_id)
    _visit_node(idx, arr, visited, steps, step_id)
    _inorder(arr, 2 * idx + 2, n, visited, steps, step_id)


def _postorder(arr: List[int], idx: int, n: int, visited: List[int],
               steps: List[Dict[str, Any]], step_id: List[int]):
    """后序：左 -> 右 -> 根。"""
    if idx >= n:
        return
    _postorder(arr, 2 * idx + 1, n, visited, steps, step_id)
    _postorder(arr, 2 * idx + 2, n, visited, steps, step_id)
    _visit_node(idx, arr, visited, steps, step_id)


# ---- Validation helpers ----

def validate_heap_input(raw: Any) -> tuple:
    """校验建堆输入是否合法。"""
    if not isinstance(raw, list):
        return False, "输入数据必须是数组格式"
    if len(raw) < 2:
        return False, "至少需要2个整数"
    if len(raw) > 31:
        return False, "最多支持31个整数（避免可视化溢出）"
    for i, v in enumerate(raw):
        if not isinstance(v, int):
            return False, f"第{i+1}个元素'{v}'不是整数"
    return True, ""


def validate_quicksort_input(raw: Any) -> tuple:
    """校验快速排序输入是否合法。"""
    if not isinstance(raw, list):
        return False, "输入数据必须是数组格式"
    if len(raw) < 2:
        return False, "至少需要2个整数"
    if len(raw) > 20:
        return False, "最多支持20个整数（避免可视化溢出）"
    for i, v in enumerate(raw):
        if not isinstance(v, int):
            return False, f"第{i+1}个元素'{v}'不是整数"
    return True, ""


def validate_linked_list_input(raw: Any) -> tuple:
    """校验链表构建输入是否合法。"""
    if not isinstance(raw, list):
        return False, "输入数据必须是数组格式"
    if len(raw) < 1:
        return False, "至少需要1个整数"
    if len(raw) > 12:
        return False, "最多支持12个整数（避免链表溢出画布）"
    for i, v in enumerate(raw):
        if not isinstance(v, int):
            return False, f"第{i+1}个元素'{v}'不是整数"
    return True, ""


def validate_tree_traversal_input(raw: Any) -> tuple:
    """校验树遍历输入是否合法。"""
    if not isinstance(raw, list):
        return False, "输入数据必须是数组格式"
    if len(raw) < 1:
        return False, "至少需要1个整数"
    if len(raw) > 31:
        return False, "最多支持31个节点（避免可视化溢出）"
    for i, v in enumerate(raw):
        if not isinstance(v, int):
            return False, f"第{i+1}个元素'{v}'不是整数"
    return True, ""
