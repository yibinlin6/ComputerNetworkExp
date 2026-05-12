/**
 * visualizer.js - 算法可视化渲染引擎
 * 使用 Canvas 绘制堆的树形结构和快速排序的数组元素。
 * 支持轻量过渡动画（颜色闪烁）。
 */

const Visualizer = (() => {
  const canvas = document.getElementById('viz-canvas');
  const ctx = canvas.getContext('2d');
  let W = canvas.width;
  let H = canvas.height;

  // 颜色常量
  const COLORS = {
    normal: '#3b86c8',
    compare: '#f39a3d',
    swap: '#8e6adf',
    pivot: '#d85d4d',
    sorted: '#30a46d',
    edge: '#95a7b9',
    text: '#ffffff',
    index: '#d8e3ef',
    ink: '#223446',
    softInk: '#5e7388',
    panelStroke: '#d2deea',
  };

  const NODE_RADIUS = 28;

  function resizeCanvasForDpi() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || canvas.width));
    const cssH = Math.max(1, Math.round(rect.height || canvas.height));
    const dpr = window.devicePixelRatio || 1;

    const realW = Math.round(cssW * dpr);
    const realH = Math.round(cssH * dpr);
    if (canvas.width !== realW || canvas.height !== realH) {
      canvas.width = realW;
      canvas.height = realH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = cssW;
    H = cssH;
  }

  function getTreeLayout(n) {
    const levelCount = Math.floor(Math.log2(n)) + 1;
    const topY = 86;
    const bottomY = H - 58;
    const levelGap = levelCount > 1 ? (bottomY - topY) / (levelCount - 1) : 0;
    const radius = Math.max(20, Math.min(27, levelGap * 0.31 || NODE_RADIUS));
    const minX = 56 + radius;
    const maxX = W - 56 - radius;
    return { topY, levelGap, radius, minX, maxX };
  }

  function clear() {
    resizeCanvasForDpi();
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f8fbff');
    bg.addColorStop(1, '#eef4fa');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawScene(title, subtitle = '') {
    clear();

    const panelX = 18;
    const panelY = 16;
    const panelW = W - 36;
    const panelH = H - 32;

    const glowA = ctx.createRadialGradient(120, 70, 10, 120, 70, 180);
    glowA.addColorStop(0, 'rgba(58, 134, 200, 0.16)');
    glowA.addColorStop(1, 'rgba(58, 134, 200, 0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, W, H);

    const glowB = ctx.createRadialGradient(W - 120, H - 80, 10, W - 120, H - 80, 180);
    glowB.addColorStop(0, 'rgba(46, 164, 122, 0.12)');
    glowB.addColorStop(1, 'rgba(46, 164, 122, 0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(160, 181, 200, 0.16)';
    ctx.lineWidth = 1;
    for (let x = panelX + 10; x < panelX + panelW; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, panelY + 44);
      ctx.lineTo(x, panelY + panelH - 10);
      ctx.stroke();
    }
    ctx.restore();

    ctx.shadowColor = 'rgba(42, 67, 93, 0.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    fillRoundRect(panelX, panelY, panelW, panelH, 14, '#ffffff');
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = COLORS.panelStroke;
    ctx.lineWidth = 1;
    strokeRoundRect(panelX, panelY, panelW, panelH, 14);

    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 16px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, panelX + 18, panelY + 22);

    if (subtitle) {
      ctx.fillStyle = COLORS.softInk;
      ctx.font = '12px "Noto Sans SC", sans-serif';
      ctx.fillText(subtitle, panelX + 170, panelY + 22);
    }

    ctx.strokeStyle = 'rgba(162, 182, 202, 0.35)';
    ctx.beginPath();
    ctx.moveTo(panelX + 16, panelY + 36);
    ctx.lineTo(panelX + panelW - 16, panelY + 36);
    ctx.stroke();
  }

  function fillRoundRect(x, y, w, h, r, fillStyle) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  function strokeRoundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.stroke();
  }

  function chip(text, x, y) {
    ctx.font = '600 10px "Noto Sans SC", sans-serif';
    const padX = 7;
    const h = 16;
    const w = ctx.measureText(text).width + padX * 2;
    fillRoundRect(x - w / 2, y - h / 2, w, h, 8, 'rgba(35, 63, 88, 0.9)');
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    strokeRoundRect(x - w / 2, y - h / 2, w, h, 8);
    ctx.fillStyle = '#eaf4ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  function nodeGradient(x, y, r, baseColor) {
    const g = ctx.createRadialGradient(x - r * 0.22, y - r * 0.26, r * 0.16, x, y, r);
    g.addColorStop(0, shade(baseColor, 16));
    g.addColorStop(0.5, baseColor);
    g.addColorStop(1, shade(baseColor, -16));
    return g;
  }

  function shade(hex, amount) {
    const num = parseInt(hex.replace('#', ''), 16);
    let r = (num >> 16) + amount;
    let g = ((num >> 8) & 0x00ff) + amount;
    let b = (num & 0x0000ff) + amount;
    r = Math.max(Math.min(255, r), 0);
    g = Math.max(Math.min(255, g), 0);
    b = Math.max(Math.min(255, b), 0);
    return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
  }

  function drawNode(x, y, radius, value, idx, baseColor) {
    ctx.shadowColor = 'rgba(30, 58, 84, 0.24)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = nodeGradient(x, y, radius, baseColor);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    chip(`[${idx}]`, x + radius - 4, y - radius + 7);

    ctx.fillStyle = COLORS.text;
    ctx.font = '700 15px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value), x, y + 0.5);
  }

  // ---- 堆可视化：树形结构 ----

  function drawHeap(arr, highlightIndices) {
    drawScene('堆创建 · 树形结构', '高亮表示比较/交换节点');
    if (!arr || arr.length === 0) return;

    const n = arr.length;
    const layout = getTreeLayout(n);
    const radius = layout.radius;
    const nodes = [];

    for (let i = 0; i < n; i++) {
      const level = Math.floor(Math.log2(i + 1));
      const firstInLevel = Math.pow(2, level) - 1;
      const posInLevel = i - firstInLevel;
      const totalSlots = Math.pow(2, level);
      const x = layout.minX + ((posInLevel + 1) / (totalSlots + 1)) * (layout.maxX - layout.minX);
      const y = layout.topY + level * layout.levelGap;
      nodes.push({ x, y, idx: i, val: arr[i] });
    }

    // 画边
    ctx.lineWidth = 2;
    for (let i = 1; i < n; i++) {
      const parentIdx = Math.floor((i - 1) / 2);
      const p = nodes[parentIdx];
      const c = nodes[i];
      const edge = ctx.createLinearGradient(p.x, p.y, c.x, c.y);
      edge.addColorStop(0, '#8fa5b9');
      edge.addColorStop(1, '#b7c6d4');
      ctx.strokeStyle = edge;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + radius - 2);
      ctx.lineTo(c.x, c.y - radius + 2);
      ctx.stroke();
    }

    // 画节点
    for (const node of nodes) {
      let color = COLORS.normal;

      if (highlightIndices && highlightIndices.includes(node.idx)) {
        color = COLORS.compare;
        if (highlightIndices.length === 2) {
          color = COLORS.swap;
        }
      }
      drawNode(node.x, node.y, radius, node.val, node.idx, color);
    }
  }

  // ---- 链表可视化 ----

  function drawLinkedList(arr, highlightIndices) {
    drawScene('链表构建 · 尾插法', '从 HEAD 开始依次连接到 null');
    if (!arr || arr.length === 0) {
      // 空链表：只画 HEAD → null
      ctx.fillStyle = COLORS.ink;
      ctx.font = '700 16px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      const cx = W / 2, cy = H / 2;
      ctx.fillText('HEAD', cx - 80, cy);
      ctx.fillText('→ null', cx + 30, cy);
      return;
    }

    const n = arr.length;
    const boxW = 76, boxH = 48, gap = 38;
    const totalW = n * (boxW + gap) + 40;
    const startX = (W - totalW) / 2 + 80;
    const y = H / 2 - boxH / 2 + 8;

    // HEAD 标签
    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 16px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEAD', startX - 65, y + boxH / 2 + 5);

    for (let i = 0; i < n; i++) {
      const x = startX + i * (boxW + gap);
      const baseColor = (highlightIndices && highlightIndices.includes(i))
        ? COLORS.compare : COLORS.normal;

      // 画箭头从上一个节点指向当前节点
      if (i > 0) {
        const prevX = startX + (i - 1) * (boxW + gap);
        drawArrow(prevX + boxW, y + boxH / 2, x, y + boxH / 2, COLORS.edge);
      } else {
        // HEAD → 第一个节点
        drawArrow(startX - 30, y + boxH / 2, x, y + boxH / 2, COLORS.edge);
      }

      const rectGrad = ctx.createLinearGradient(x, y, x, y + boxH);
      rectGrad.addColorStop(0, shade(baseColor, 16));
      rectGrad.addColorStop(1, shade(baseColor, -8));
      ctx.shadowColor = 'rgba(28, 50, 73, 0.2)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      fillRoundRect(x, y, boxW, boxH, 10, rectGrad);
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      strokeRoundRect(x, y, boxW, boxH, 10);

      // 画值
      ctx.fillStyle = COLORS.text;
      ctx.font = '700 16px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(arr[i]), x + boxW / 2, y + boxH / 2);

      // next 域小字
      ctx.font = '10px "Noto Sans SC", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText('next', x + boxW / 2, y + boxH - 8);
    }

    // 最后一个节点 → null
    if (n > 0) {
      const lastX = startX + (n - 1) * (boxW + gap);
      drawArrow(lastX + boxW, y + boxH / 2, lastX + boxW + 30, y + boxH / 2, COLORS.edge);
      ctx.fillStyle = COLORS.ink;
      ctx.font = '700 14px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('null', lastX + boxW + 35, y + boxH / 2 + 5);
    }
  }

  function drawArrow(x1, y1, x2, y2, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // 箭头尖
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - len * Math.cos(angle - 0.4), y2 - len * Math.sin(angle - 0.4));
    ctx.lineTo(x2 - len * Math.cos(angle + 0.4), y2 - len * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fill();
  }

  // ---- 二叉树遍历可视化（复用树结构，叠加访问状态）----

  function drawTreeTraversal(arr, highlightIndices, visited) {
    drawScene('二叉树遍历', '绿色表示已访问，橙色表示当前高亮');
    if (!arr || arr.length === 0) return;

    const n = arr.length;
    const layout = getTreeLayout(n);
    const radius = layout.radius;
    const nodes = [];

    for (let i = 0; i < n; i++) {
      const level = Math.floor(Math.log2(i + 1));
      const firstInLevel = Math.pow(2, level) - 1;
      const posInLevel = i - firstInLevel;
      const totalSlots = Math.pow(2, level);
      const x = layout.minX + ((posInLevel + 1) / (totalSlots + 1)) * (layout.maxX - layout.minX);
      const y = layout.topY + level * layout.levelGap;
      nodes.push({ x, y, idx: i, val: arr[i] });
    }

    // 画边
    ctx.lineWidth = 2;
    for (let i = 1; i < n; i++) {
      const parentIdx = Math.floor((i - 1) / 2);
      const p = nodes[parentIdx];
      const c = nodes[i];
      const edge = ctx.createLinearGradient(p.x, p.y, c.x, c.y);
      edge.addColorStop(0, '#8fa5b9');
      edge.addColorStop(1, '#b7c6d4');
      ctx.strokeStyle = edge;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + radius - 2);
      ctx.lineTo(c.x, c.y - radius + 2);
      ctx.stroke();
    }

    // 画节点
    for (const node of nodes) {
      let color = COLORS.normal;

      if (highlightIndices && highlightIndices.includes(node.idx)) {
        color = COLORS.compare;
      }
      if (visited && visited.includes(node.idx)) {
        color = COLORS.sorted;
        if (highlightIndices && highlightIndices.includes(node.idx)) {
          color = COLORS.swap;  // 当前正在访问 + 已访问 → 紫色强调
        }
      }

      drawNode(node.x, node.y, radius, node.val, node.idx, color);

      // 如果已访问，显示访问序号
      if (visited && visited.includes(node.idx)) {
        const order = visited.indexOf(node.idx) + 1;
        chip(`#${order}`, node.x, node.y + radius + 14);
      }
    }
  }

  function drawQuickSort(arr, highlightIndices, pivotIdx, range, iIdx, jIdx) {
    drawScene('快速排序 · 分区过程', '红色为 pivot，橙色为比较元素');
    if (!arr || arr.length === 0) return;

    const n = arr.length;
    const boxW = Math.min(58, (W - 90) / n - 6);
    const boxH = 54;
    const gap = 6;
    const totalW = n * (boxW + gap) - gap;
    const startX = (W - totalW) / 2;
    const y = H / 2 - 20;

    // 分区区间标注
    if (range) {
      const [lo, hi] = range;
      const rx = startX + lo * (boxW + gap);
      const rw = (hi - lo + 1) * (boxW + gap) - gap;
      ctx.strokeStyle = 'rgba(103, 128, 151, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(rx - 6, y - 34, rw + 12, boxH + 52);
      ctx.setLineDash([]);

      fillRoundRect(rx + rw / 2 - 45, y - 52, 90, 20, 10, '#e7f0f8');
      ctx.fillStyle = '#48627b';
      ctx.font = '12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`分区 [${lo}, ${hi}]`, rx + rw / 2, y - 41);
    }

    for (let i = 0; i < n; i++) {
      const x = startX + i * (boxW + gap);
      let baseColor = COLORS.normal;

      if (i === pivotIdx) {
        baseColor = COLORS.pivot;
      } else if (highlightIndices && highlightIndices.includes(i)) {
        baseColor = COLORS.compare;
      }

      const rectGrad = ctx.createLinearGradient(x, y, x, y + 54);
      rectGrad.addColorStop(0, shade(baseColor, 14));
      rectGrad.addColorStop(1, shade(baseColor, -10));
      ctx.shadowColor = 'rgba(29, 52, 76, 0.2)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      fillRoundRect(x, y, boxW, boxH, 8, rectGrad);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.4;
      strokeRoundRect(x, y, boxW, boxH, 8);

      if (i === pivotIdx) {
        fillRoundRect(x + boxW / 2 - 18, y - 20, 36, 16, 8, '#f3dad7');
        ctx.fillStyle = '#a5463b';
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PIVOT', x + boxW / 2, y - 9);
      }

      // 索引标签
      chip(`[${i}]`, x + boxW / 2, y - 10);

      // 值
      ctx.fillStyle = COLORS.text;
      const valueFontSize = Math.max(18, Math.min(24, Math.round(boxH * 0.42)));
      ctx.font = `700 ${valueFontSize}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(arr[i]), x + boxW / 2, y + boxH / 2 + 1);
    }

    function drawPointerTag(label, idx, color, yPos) {
      if (idx === undefined || idx === null) return;
      if (idx < 0 || idx >= n) return;
      const cx = startX + idx * (boxW + gap) + boxW / 2;
      const w = 22;
      const h = 16;
      fillRoundRect(cx - w / 2, yPos - h / 2, w, h, 8, color);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, yPos + 0.5);
    }

    const pointerY = y - 63;
    drawPointerTag('i', iIdx, '#2b95ad', pointerY);
    drawPointerTag('j', jIdx, '#8e6adf', pointerY + 20);
  }

  // ---- 统一渲染入口 ----

  function render(algorithm, step) {
    const arr = step.array || [];
    const hl = step.highlight || [];
    const pivot = step.pivot_idx !== undefined ? step.pivot_idx : -1;
    const range = step.range || null;
    const iIdx = step.i_idx;
    const jIdx = step.j_idx;
    const visited = step.visited || null;

    switch (algorithm) {
      case 'quicksort':
        drawQuickSort(arr, hl, pivot, range, iIdx, jIdx);
        break;
      case 'linked_list':
        drawLinkedList(arr, hl);
        break;
      case 'tree_traversal':
        drawTreeTraversal(arr, hl, visited);
        break;
      default:
        drawHeap(arr, hl);
    }
  }

  return { render, clear };
})();
