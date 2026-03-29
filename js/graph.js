'use strict';

// ============================================================
//  GraphView — 進捗グラフ（Canvas API）
// ============================================================

const GraphView = (() => {

  const PAD = { top: 24, right: 16, bottom: 40, left: 44 };

  // ----------------------------------------------------------
  // Retina対応のCanvas初期化
  // ----------------------------------------------------------
  function _initCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const wrap = canvas.parentElement;
    const dpr  = window.devicePixelRatio || 1;

    canvas.style.width  = '100%';
    canvas.style.height = '200px';

    const w = wrap.clientWidth - 32; // padding補正
    const h = 200;

    canvas.width  = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    return { ctx, w, h };
  }

  // ----------------------------------------------------------
  // 軸の描画
  // ----------------------------------------------------------
  function _drawAxes(ctx, w, h, xLabels, yMax = 100) {
    const chartW = w - PAD.left - PAD.right;
    const chartH = h - PAD.top - PAD.bottom;

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth   = 1;

    // Y軸グリッド（5本）
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + chartH - (chartH * i / 4);
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + chartW, y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.font      = '10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(yMax * i / 4), PAD.left - 6, y + 4);
    }

    // X軸ラベル
    if (xLabels && xLabels.length) {
      ctx.fillStyle = 'rgba(148,163,184,0.7)';
      ctx.font      = '10px system-ui, sans-serif';
      ctx.textAlign = 'center';

      const step = chartW / (xLabels.length - 1 || 1);
      xLabels.forEach((label, i) => {
        const x = PAD.left + (xLabels.length > 1 ? i * step : chartW / 2);
        ctx.fillText(label, x, h - 6);
      });
    }
  }

  // ----------------------------------------------------------
  // 折れ線グラフの描画
  // ----------------------------------------------------------
  function _drawLine(ctx, points, color, w, h) {
    if (points.length < 2) {
      // 1点のみの場合は丸だけ
      if (points.length === 1) {
        _drawDots(ctx, points, color, w, h);
      }
      return;
    }

    const chartW = w - PAD.left - PAD.right;
    const chartH = h - PAD.top - PAD.bottom;
    const xStep  = chartW / (points.length - 1);

    // グラデーション領域
    const gradient = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
    gradient.addColorStop(0, color + '40');
    gradient.addColorStop(1, color + '00');

    ctx.beginPath();
    points.forEach((pt, i) => {
      const x = PAD.left + i * xStep;
      const y = PAD.top + chartH - (pt / 100) * chartH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.lineTo(PAD.left + (points.length - 1) * xStep, PAD.top + chartH);
    ctx.lineTo(PAD.left, PAD.top + chartH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // ライン
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth   = 2.5;
    ctx.lineJoin    = 'round';
    ctx.lineCap     = 'round';
    points.forEach((pt, i) => {
      const x = PAD.left + i * xStep;
      const y = PAD.top + chartH - (pt / 100) * chartH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();

    _drawDots(ctx, points, color, w, h);
  }

  function _drawDots(ctx, points, color, w, h) {
    const chartW = w - PAD.left - PAD.right;
    const chartH = h - PAD.top - PAD.bottom;
    const xStep  = points.length > 1 ? chartW / (points.length - 1) : 0;

    points.forEach((pt, i) => {
      const x = PAD.left + i * xStep;
      const y = PAD.top + chartH - (pt / 100) * chartH;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#0f0f1a';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  // ----------------------------------------------------------
  // バーチャートの描画
  // ----------------------------------------------------------
  function _drawBars(ctx, values, labels, w, h, goalLine = null) {
    const chartW = w - PAD.left - PAD.right;
    const chartH = h - PAD.top - PAD.bottom;
    const maxVal = Math.max(...values, goalLine || 0, 1);

    const barCount = values.length;
    const barGap   = 8;
    const barW     = Math.max(8, (chartW / barCount) - barGap);

    // バー
    values.forEach((val, i) => {
      const x     = PAD.left + (chartW / barCount) * i + barGap / 2;
      const barH  = (val / maxVal) * chartH;
      const y     = PAD.top + chartH - barH;
      const color = val > 0 ? '#6366f1' : 'rgba(255,255,255,0.08)';

      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
      ctx.fillStyle = color;
      ctx.fill();

      // バーの上に数値
      if (val > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font      = '11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(val, x + barW / 2, y - 6);
      }
    });

    // 目標ライン
    if (goalLine && goalLine > 0) {
      const goalY = PAD.top + chartH - (goalLine / maxVal) * chartH;
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(99,102,241,0.5)';
      ctx.lineWidth   = 1.5;
      ctx.moveTo(PAD.left, goalY);
      ctx.lineTo(PAD.left + chartW, goalY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(99,102,241,0.7)';
      ctx.font      = '10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`目標: ${goalLine}`, PAD.left + 4, goalY - 4);
    }

    // X軸ラベル
    ctx.fillStyle = 'rgba(148,163,184,0.7)';
    ctx.font      = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    labels.forEach((label, i) => {
      const x = PAD.left + (chartW / barCount) * i + barGap / 2 + barW / 2;
      ctx.fillText(label, x, h - 6);
    });

    // Y軸
    _drawYAxis(ctx, maxVal, w, h);
  }

  function _drawYAxis(ctx, maxVal, w, h) {
    const chartH = h - PAD.top - PAD.bottom;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + chartH - (chartH * i / 4);
      ctx.fillStyle = 'rgba(148,163,184,0.5)';
      ctx.font      = '10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(maxVal * i / 4), PAD.left - 6, y + 4);
    }
  }

  // ----------------------------------------------------------
  // 習慣化曲線（同一状況のendSuds推移）
  // ----------------------------------------------------------
  function renderHabituation() {
    const select   = document.getElementById('graph-situation-select');
    const emptyEl  = document.getElementById('graph-habituation-empty');
    const canvasWrap = document.querySelector('#graph-habituation .canvas-wrap');

    if (!select) return;

    const hierarchyId = select.value;
    if (!hierarchyId) {
      if (canvasWrap) canvasWrap.style.display = 'none';
      emptyEl.classList.remove('hidden');
      return;
    }

    const sessions = ERPStorage.getSessionsByHierarchyId(hierarchyId)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    if (sessions.length < 1) {
      if (canvasWrap) canvasWrap.style.display = 'none';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    if (canvasWrap) canvasWrap.style.display = 'block';

    const result = _initCanvas('canvas-habituation');
    if (!result) return;
    const { ctx, w, h } = result;

    ctx.clearRect(0, 0, w, h);

    const endSudsPoints    = sessions.map(s => s.endSuds);
    const initialSudsPoints = sessions.map(s => s.initialSuds);
    const xLabels          = sessions.map((s, i) => `${i + 1}回目`);

    _drawAxes(ctx, w, h, xLabels, 100);
    _drawLine(ctx, initialSudsPoints, 'rgba(249,115,22,0.6)', w, h);
    _drawLine(ctx, endSudsPoints,     '#34d399', w, h);

    // 凡例
    ctx.fillStyle = 'rgba(249,115,22,0.8)';
    ctx.fillRect(PAD.left, 6, 14, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font      = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('開始時SUDS', PAD.left + 18, 11);

    ctx.fillStyle = '#34d399';
    ctx.fillRect(PAD.left + 90, 6, 14, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('終了時SUDS', PAD.left + 108, 11);
  }

  // ----------------------------------------------------------
  // 週次バーチャート
  // ----------------------------------------------------------
  function renderWeekly() {
    const result = _initCanvas('canvas-weekly');
    if (!result) return;
    const { ctx, w, h } = result;

    ctx.clearRect(0, 0, w, h);

    const settings   = ERPStorage.getSettings();
    const sessions   = ERPStorage.getSessions();

    // 過去8週のデータを集計
    const weekData = [];
    const now      = new Date();

    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay() - i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const startStr = _dateToStr(weekStart);
      const endStr   = _dateToStr(weekEnd);

      const count = sessions.filter(s => s.date >= startStr && s.date <= endStr).length;
      const label = i === 0 ? '今週' : `${i}週前`;

      weekData.push({ count, label });
    }

    const values = weekData.map(d => d.count);
    const labels = weekData.map(d => d.label);

    _drawBars(ctx, values, labels, w, h, settings.weeklyGoal || 5);
  }

  function _dateToStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  // ----------------------------------------------------------
  // 統計サマリーカード
  // ----------------------------------------------------------
  function renderStats() {
    const statsGrid = document.getElementById('stats-grid');
    const sessions  = ERPStorage.getSessions();

    const totalSessions = sessions.length;
    const preventedRate = totalSessions > 0
      ? Math.round(sessions.filter(s => s.responsePrevented).length / totalSessions * 100)
      : 0;

    // 状況ごとの平均SUDS低下量
    const avgReduction = totalSessions > 0
      ? Math.round(sessions.reduce((sum, s) => sum + (s.initialSuds - s.endSuds), 0) / totalSessions)
      : 0;

    statsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${totalSessions}</div>
        <div class="stat-label">総セッション数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${preventedRate}%</div>
        <div class="stat-label">反応妨害<br>成功率</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color:var(--suds-low)">−${avgReduction}</div>
        <div class="stat-label">平均SUDS<br>低下量</div>
      </div>
    `;
  }

  // ----------------------------------------------------------
  // 状況セレクトボックスを更新
  // ----------------------------------------------------------
  function _populateSituationSelect() {
    const select    = document.getElementById('graph-situation-select');
    const hierarchy = ERPStorage.getHierarchy().sort((a, b) => a.baselineSuds - b.baselineSuds);

    select.innerHTML = `
      <option value="">— 状況を選択 —</option>
      ${hierarchy.map(item => {
        const count = ERPStorage.getSessionCountForHierarchyItem(item.id);
        return `<option value="${item.id}">${_esc(item.title)} (${count}回)${count < 2 ? ' ※2回以上必要' : ''}</option>`;
      }).join('')}
    `;

    // 記録が2件以上ある最初の状況をデフォルト選択
    const first = hierarchy.find(item => ERPStorage.getSessionCountForHierarchyItem(item.id) >= 1);
    if (first) select.value = first.id;
  }

  // ----------------------------------------------------------
  // グラフタブ切替
  // ----------------------------------------------------------
  let _activeGraph = 'habituation';

  function _showGraph(type) {
    _activeGraph = type;
    document.querySelectorAll('.graph-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.graph === type);
    });
    document.getElementById('graph-habituation').classList.toggle('hidden', type !== 'habituation');
    document.getElementById('graph-weekly').classList.toggle('hidden', type !== 'weekly');

    if (type === 'habituation') renderHabituation();
    if (type === 'weekly')      renderWeekly();
  }

  // ----------------------------------------------------------
  // イベントバインディング（初回のみ）
  // ----------------------------------------------------------
  let _bound = false;

  function _bindEvents() {
    if (_bound) return;
    _bound = true;

    // グラフタブ
    document.querySelectorAll('.graph-tab').forEach(btn => {
      btn.addEventListener('click', () => _showGraph(btn.dataset.graph));
    });

    // 状況セレクト変更
    document.getElementById('graph-situation-select').addEventListener('change', () => renderHabituation());
  }

  // ----------------------------------------------------------
  // Public init
  // ----------------------------------------------------------
  function init() {
    _bindEvents();
    _populateSituationSelect();
    renderStats();
    _showGraph(_activeGraph);
  }

  // ----------------------------------------------------------
  // ユーティリティ
  // ----------------------------------------------------------
  function _esc(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  return { init };

})();
