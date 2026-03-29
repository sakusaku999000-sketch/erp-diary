'use strict';

// ============================================================
//  HistoryView — カレンダー / 記録一覧
// ============================================================

const HistoryView = (() => {

  let _currentYear  = new Date().getFullYear();
  let _currentMonth = new Date().getMonth(); // 0-indexed
  let _selectedDate = todayStr();

  // ----------------------------------------------------------
  // カレンダー描画
  // ----------------------------------------------------------
  function renderCalendar() {
    const grid  = document.getElementById('calendar-grid');
    const label = document.getElementById('cal-month-label');

    label.textContent = `${_currentYear}年${_currentMonth + 1}月`;

    // 月の最初の日・最後の日
    const firstDay = new Date(_currentYear, _currentMonth, 1);
    const lastDay  = new Date(_currentYear, _currentMonth + 1, 0);

    // セッションがある日を集計
    const sessions = ERPStorage.getSessions();
    const sessionMap = {}; // "YYYY-MM-DD" → max endSuds

    sessions.forEach(s => {
      if (!sessionMap[s.date] || s.endSuds > sessionMap[s.date]) {
        sessionMap[s.date] = s.endSuds;
      }
    });

    const today = todayStr();

    // 最初の行の空きセルを計算（日曜始まり）
    const startPad = firstDay.getDay();

    let html = '';

    // 前月の空きセル
    for (let i = 0; i < startPad; i++) {
      html += '<div class="cal-day other-month"></div>';
    }

    // 当月のセル
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dateStr = `${_currentYear}-${String(_currentMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isToday    = dateStr === today;
      const isSelected = dateStr === _selectedDate;
      const hasSessions = !!sessionMap[dateStr];
      const dotColor   = hasSessions ? sudsToColorHex(sessionMap[dateStr]) : 'transparent';

      let cls = 'cal-day';
      if (isToday)    cls += ' today';
      if (isSelected) cls += ' selected';

      html += `
        <div class="${cls}" data-date="${dateStr}">
          ${d}
          ${hasSessions ? `<div class="cal-dot" style="background:${dotColor};"></div>` : ''}
        </div>
      `;
    }

    // 後月の空きセル（6行分になるよう）
    const totalCells = startPad + lastDay.getDate();
    const remainder  = totalCells % 7;
    if (remainder !== 0) {
      for (let i = 0; i < (7 - remainder); i++) {
        html += '<div class="cal-day other-month"></div>';
      }
    }

    grid.innerHTML = html;
  }

  // ----------------------------------------------------------
  // 選択日のセッションリスト描画
  // ----------------------------------------------------------
  function renderSessionList(dateStr) {
    const label   = document.getElementById('history-date-label');
    const list    = document.getElementById('history-session-list');
    const sessions = ERPStorage.getSessionsByDate(dateStr);

    label.textContent = formatDate(dateStr);

    if (!sessions.length) {
      list.innerHTML = `<p style="color:var(--text-muted);font-size:var(--font-size-sm);">この日の記録はありません</p>`;
      return;
    }

    const hierarchy = ERPStorage.getHierarchy();

    list.innerHTML = sessions
      .sort((a, b) => a.time.localeCompare(b.time))
      .map(s => {
        const reduction = s.initialSuds - s.endSuds;
        return `
          <div class="session-card" data-id="${s.id}">
            <div class="session-card-header">
              <div class="session-card-title">${_esc(s.situationTitle || '状況未設定')}</div>
              <div class="session-card-time">${s.time}</div>
            </div>
            <div class="session-suds-row">
              <div class="session-suds-chip">
                <span class="session-suds-chip-label">開始</span>
                <span class="session-suds-chip-value" style="color:${sudsToColorHex(s.initialSuds)}">${s.initialSuds}</span>
              </div>
              <div class="session-suds-chip">
                <span class="session-suds-chip-label">ピーク</span>
                <span class="session-suds-chip-value" style="color:${sudsToColorHex(s.peakSuds)}">${s.peakSuds}</span>
              </div>
              <div class="session-suds-chip">
                <span class="session-suds-chip-label">終了</span>
                <span class="session-suds-chip-value" style="color:${sudsToColorHex(s.endSuds)}">${s.endSuds}</span>
              </div>
              <div class="session-suds-chip" style="margin-left:auto;">
                <span class="session-suds-chip-label">低下量</span>
                <span class="session-suds-chip-value" style="color:${reduction >= 0 ? 'var(--success)' : 'var(--danger)'}">
                  ${reduction >= 0 ? '−' : '+'}${Math.abs(reduction)}
                </span>
              </div>
            </div>
            <div class="session-card-footer">
              <span class="session-badge">${s.duration}分</span>
              <span class="session-badge ${s.responsePrevented ? 'session-badge-success' : 'session-badge-danger'}">
                ${s.responsePrevented ? '✓ 反応妨害できた' : '✗ 反応妨害できなかった'}
              </span>
            </div>
          </div>
        `;
      }).join('');
  }

  // ----------------------------------------------------------
  // セッション詳細モーダル
  // ----------------------------------------------------------
  function openSessionDetailModal(sessionId) {
    const session = ERPStorage.getSessions().find(s => s.id === sessionId);
    if (!session) return;

    const reduction = session.initialSuds - session.endSuds;

    const bodyHTML = `
      <div style="margin-bottom:var(--space-5);">
        <p style="font-size:var(--font-size-lg);font-weight:700;margin-bottom:var(--space-2);">${_esc(session.situationTitle || '状況未設定')}</p>
        <p style="color:var(--text-muted);font-size:var(--font-size-sm);">${formatDate(session.date)} ${session.time}</p>
      </div>
      <div class="session-suds-row" style="margin-bottom:var(--space-5);">
        <div class="session-suds-chip">
          <span class="session-suds-chip-label">開始</span>
          <span class="session-suds-chip-value" style="color:${sudsToColorHex(session.initialSuds)}">${session.initialSuds}</span>
        </div>
        <div class="session-suds-chip">
          <span class="session-suds-chip-label">ピーク</span>
          <span class="session-suds-chip-value" style="color:${sudsToColorHex(session.peakSuds)}">${session.peakSuds}</span>
        </div>
        <div class="session-suds-chip">
          <span class="session-suds-chip-label">終了</span>
          <span class="session-suds-chip-value" style="color:${sudsToColorHex(session.endSuds)}">${session.endSuds}</span>
        </div>
        <div class="session-suds-chip" style="margin-left:auto;">
          <span class="session-suds-chip-label">低下量</span>
          <span class="session-suds-chip-value" style="color:${reduction >= 0 ? 'var(--success)' : 'var(--danger)'}">
            ${reduction >= 0 ? '−' : '+'}${Math.abs(reduction)}
          </span>
        </div>
      </div>
      <div class="session-card-footer" style="margin-bottom:var(--space-5);">
        <span class="session-badge">${session.duration}分</span>
        <span class="session-badge ${session.responsePrevented ? 'session-badge-success' : 'session-badge-danger'}">
          ${session.responsePrevented ? '✓ 反応妨害できた' : '✗ 反応妨害できなかった'}
        </span>
      </div>
      ${session.notes ? `
        <div style="background:var(--bg-elevated);border-radius:var(--radius-md);padding:var(--space-4);margin-bottom:var(--space-5);">
          <p style="font-size:var(--font-size-xs);color:var(--text-muted);margin-bottom:var(--space-1);font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">メモ</p>
          <p style="font-size:var(--font-size-sm);line-height:1.6;">${_esc(session.notes)}</p>
        </div>
      ` : ''}
      <div style="display:flex;gap:var(--space-3);">
        <button class="btn-outline" style="flex:1;" id="modal-edit-session">編集する</button>
        <button class="btn-danger" style="flex:1;" id="modal-delete-session">削除する</button>
      </div>
    `;

    Modal.open(session.situationTitle || '記録詳細', bodyHTML, {
      onOpen(body) {
        body.querySelector('#modal-edit-session').addEventListener('click', () => {
          Modal.close();
          SessionView.init(sessionId);
          location.hash = '#record';
        });

        body.querySelector('#modal-delete-session').addEventListener('click', async () => {
          Modal.close();
          const ok = await Modal.confirm('この記録を削除しますか？');
          if (ok) {
            ERPStorage.deleteSession(sessionId);
            Toast.show('記録を削除しました');
            renderSessionList(_selectedDate);
            renderCalendar();
          }
        });
      }
    });
  }

  // ----------------------------------------------------------
  // イベントバインディング（初回のみ）
  // ----------------------------------------------------------
  let _bound = false;

  function _bindEvents() {
    if (_bound) return;
    _bound = true;

    // カレンダーナビ
    document.getElementById('cal-prev').addEventListener('click', () => {
      _currentMonth--;
      if (_currentMonth < 0) { _currentMonth = 11; _currentYear--; }
      renderCalendar();
    });

    document.getElementById('cal-next').addEventListener('click', () => {
      _currentMonth++;
      if (_currentMonth > 11) { _currentMonth = 0; _currentYear++; }
      renderCalendar();
    });

    // カレンダーの日付クリック（イベント委譲）
    document.getElementById('calendar-grid').addEventListener('click', e => {
      const dayEl = e.target.closest('.cal-day[data-date]');
      if (!dayEl) return;

      _selectedDate = dayEl.dataset.date;

      // 選択状態更新
      document.querySelectorAll('.cal-day.selected').forEach(el => el.classList.remove('selected'));
      dayEl.classList.add('selected');

      renderSessionList(_selectedDate);
    });

    // セッションカードクリック（イベント委譲）
    document.getElementById('history-session-list').addEventListener('click', e => {
      const card = e.target.closest('.session-card[data-id]');
      if (!card) return;
      openSessionDetailModal(card.dataset.id);
    });
  }

  // ----------------------------------------------------------
  // Public init
  // ----------------------------------------------------------
  function init() {
    _bindEvents();
    renderCalendar();
    renderSessionList(_selectedDate);
  }

  // ----------------------------------------------------------
  // ユーティリティ
  // ----------------------------------------------------------
  function _esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return { init };

})();
