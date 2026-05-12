/**
 * main.js - 前端主控制器（状态机 + 前端历史回溯）
 * 状态：idle | auto | paused | step | completed
 */

(() => {
  // DOM 元素
  const algoSelect    = document.getElementById('algorithm-select');
  const traversalSelect = document.getElementById('traversal-select');
  const dataInput    = document.getElementById('data-input');
  const btnSubmit    = document.getElementById('btn-submit');
  const btnPause     = document.getElementById('btn-pause');
  const btnResume    = document.getElementById('btn-resume');
  const btnStep      = document.getElementById('btn-step');
  const btnPrev      = document.getElementById('btn-prev');
  const btnReset     = document.getElementById('btn-reset');
  const speedSlider  = document.getElementById('speed-slider');
  const speedLabel   = document.getElementById('speed-label');
  const statusText   = document.getElementById('status-text');
  const descText     = document.getElementById('desc-text');
  const progressText = document.getElementById('progress-text');

  // ------- 状态机 -------
  const S = { IDLE:'idle', AUTO:'auto', PAUSED:'paused', STEP:'step', DONE:'completed' };
  let state = S.IDLE;

  // 历史（前端维护）
  let stepHistory   = [];   // 所有已接收步骤
  let historyCursor = -1;   // 当前渲染位置
  let totalSteps    = 0;
  let currentAlgorithm = 'heap';

  const defaultData = {
    heap: '4,1,3,2,16,9,10,14,8',
    quicksort: '5,3,8,4,2,7,1,6',
    linked_list: '5,3,8,1,9',
    tree_traversal: '1,2,3,4,5,6,7',
  };

  // ------- 初始化 -------
  function init() {
    algoSelect.addEventListener('change', () => {
      currentAlgorithm = algoSelect.value;
      dataInput.placeholder = getPlaceholder();
      traversalSelect.style.display = (currentAlgorithm === 'tree_traversal') ? '' : 'none';
      if (state === S.IDLE) dataInput.value = defaultData[currentAlgorithm];
    });

    dataInput.value = defaultData[currentAlgorithm];
    dataInput.placeholder = getPlaceholder();

    btnSubmit.addEventListener('click', onSubmit);
    btnPause.addEventListener('click', onPause);
    btnResume.addEventListener('click', onResume);
    btnStep.addEventListener('click', onStep);
    btnPrev.addEventListener('click', onPrev);
    btnReset.addEventListener('click', onReset);

    speedSlider.addEventListener('input', () => {
      speedLabel.textContent = '×' + speedSlider.value;
      if (state !== S.IDLE) Socket.setSpeed(Number(speedSlider.value));
    });

    Socket.connect();
    Socket.setOnMessage(onSocketMessage);
    syncButtons();
    setStatus('就绪 — 请输入数据并点击"提交并演示"');
  }

  function getPlaceholder() {
    switch (currentAlgorithm) {
      case 'heap': return '输入整数，用英文逗号分隔，如: 4,1,3,2,16,9,10,14,8';
      case 'quicksort': return '输入整数，用英文逗号分隔，如: 5,3,8,4,2,7,1,6';
      case 'linked_list': return '输入整数序列，用英文逗号分隔，如: 5,3,8,1,9';
      case 'tree_traversal': return '输入层序数组（完全二叉树），如: 1,2,3,4,5,6,7';
      default: return '输入整数，用英文逗号分隔';
    }
  }

  // ------- 状态 → 按钮同步 -------
  function syncButtons() {
    const isIdle   = state === S.IDLE;
    const isAuto   = state === S.AUTO;
    const isPaused = state === S.PAUSED;
    const isStep   = state === S.STEP;
    const isDone   = state === S.DONE;

    btnSubmit.disabled = !isIdle;
    btnPause.disabled = !isAuto;
    btnResume.disabled = !(isPaused || isStep || isDone);
    btnStep.disabled  = isIdle || isDone;
    btnPrev.disabled  = isIdle || isAuto || historyCursor <= 0;
    btnReset.disabled = false;

    btnStep.textContent  = (isPaused || isStep) ? '下一步 ▶' : '单步';
    btnResume.textContent = isDone ? '重新开始' : '继续 ▶';
  }

  // ------- 提交 -------
  function onSubmit() {
    if (state !== S.IDLE) { setStatus('请先点击重置'); return; }

    const raw = dataInput.value.trim();
    if (!raw) { setStatus('请输入数据'); return; }

    const parts = raw.split(',').map(s => s.trim()).filter(s => s !== '');
    const nums = [];
    for (const p of parts) {
      const n = Number(p);
      if (!Number.isInteger(n) || isNaN(n)) {
        setStatus(`"${p}" 不是有效整数`);
        return;
      }
      nums.push(n);
    }
    if (nums.length < 1) { setStatus('至少需要1个整数'); return; }
    if (currentAlgorithm === 'heap' && nums.length > 31) { setStatus('堆创建最多31个整数'); return; }
    if (currentAlgorithm === 'quicksort' && nums.length > 20) { setStatus('快速排序最多20个整数'); return; }
    if (currentAlgorithm === 'linked_list' && nums.length > 12) { setStatus('链表最多12个整数'); return; }
    if (currentAlgorithm === 'tree_traversal' && nums.length > 31) { setStatus('二叉树最多31个节点'); return; }

    fetch('http://localhost:8000/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ algorithm: currentAlgorithm, data: nums }),
    })
      .then(r => r.json())
      .then(resp => {
        if (!resp.ok) { setStatus('校验失败: ' + resp.error); return; }
        stepHistory = [];
        historyCursor = -1;
        totalSteps = 0;
        state = S.AUTO;
        syncButtons();
        setStatus('演示中...');
        const extra = currentAlgorithm === 'tree_traversal'
          ? { traversal_type: traversalSelect.value }
          : {};
        Socket.start(currentAlgorithm, nums, Number(speedSlider.value), extra);
      })
      .catch(() => setStatus('连接后端失败，请确认后端服务已启动'));
  }

  // ------- WebSocket 消息处理 -------
  function onSocketMessage(msg) {
    if (msg.type === 'error') {
      setStatus('错误: ' + msg.message);
      resetUI();
      return;
    }

    if (msg.type === 'meta') {
      totalSteps = msg.total_steps;
      return;
    }

    if (msg.type === 'control') {
      if (msg.state === 'paused')  { state = S.PAUSED; syncButtons(); setStatus('已暂停'); }
      if (msg.state === 'resumed') { state = S.AUTO;   syncButtons(); setStatus('演示中...'); }
      if (msg.state === 'reset')   { resetUI(); }
      return;
    }

    if (msg.type === 'done') {
      state = S.DONE;
      syncButtons();
      setStatus('演示完成！');
      descText.textContent = '演示结束。';
      progressText.textContent = '';
      return;
    }

    // 正常步骤 —— 存入历史
    if (msg.step_id !== undefined) {
      stepHistory.push(msg);
      historyCursor = stepHistory.length - 1;
      renderStep(msg, msg.step_id);
    }
  }

  function renderStep(step, cursor) {
    Visualizer.render(currentAlgorithm, step);

    if (step.description) {
      descText.textContent = `步骤 ${cursor + 1}: ${step.description}`;
    }
    progressText.textContent = `第 ${cursor + 1} / ${totalSteps} 步`;

    if (step.type === 'compare')  setStatus('比较元素与基准值...');
    else if (step.type === 'swap') setStatus('交换位置并更新数组...');
    else if (step.type === 'pivot') setStatus('选取基准值并开始分区...');
    else if (step.type === 'highlight') setStatus('定位子区间/元素位置...');
    else if (step.type === 'complete') setStatus('执行完成！');
    else setStatus('演示中...');

    syncButtons();
  }

  // ------- 按钮事件 -------
  function onPause() {
    if (state !== S.AUTO) return;
    Socket.pause();
  }

  function onResume() {
    if (state === S.DONE) { onReset(); return; }
    if (state !== S.PAUSED && state !== S.STEP) return;
    Socket.resume();
  }

  function onStep() {
    if (state === S.IDLE || state === S.DONE) return;

    // 如果历史游标不在末尾，说明在看历史，前进一下
    if (historyCursor < stepHistory.length - 1) {
      historyCursor++;
      renderStep(stepHistory[historyCursor], historyCursor);
      return;
    }

    // 否则向后端请求下一步
    state = S.STEP;
    syncButtons();
    Socket.stepOnce();
  }

  function onPrev() {
    if (state === S.AUTO || historyCursor <= 0) return;
    historyCursor--;
    renderStep(stepHistory[historyCursor], historyCursor);
    state = S.STEP;
    syncButtons();
    setStatus('查看历史步骤...');
  }

  function onReset() {
    Socket.reset();
  }

  function resetUI() {
    state = S.IDLE;
    stepHistory = [];
    historyCursor = -1;
    totalSteps = 0;
    dataInput.value = defaultData[currentAlgorithm];
    descText.textContent = '等待演示开始...';
    progressText.textContent = '';
    Visualizer.clear();
    syncButtons();
    setStatus('已重置 — 请输入数据并点击"提交并演示"');
  }

  function setStatus(msg) { statusText.textContent = msg; }

  init();
})();
