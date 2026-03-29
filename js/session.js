'use strict';

// ============================================================
//  SessionView — セッション記録フォーム
// ============================================================

const SessionView = (() => {

  let _editingSessionId = null;
  let _preselectHierarchyId = null;

  // ----------------------------------------------------------
  // SUDSスライダー制御
  // ----------------------------------------------------------
  function _initSlider(sliderId, valueId) {
    const slider = document.getElementById(sliderId);
    const display = document.getElementById(valueId);
    if (!slider || !display) return;

    function update(val) {
      const hex = sudsToColorHex(val);
      display.textContent = val;
      display.style.color = hex;
      slider.style.setProperty('--fill-pct', val + '%');
      slider.style.setProperty('--track-color', hex);

      // パルスアニメーション
      display.classList.remove('suds-value-pulse');
      requestAnimationFrame(() => display.classList.add('suds-value-pulse'));
    }

    update(Number(slider.value));
    slider.addEventListener('input', () => update(Number(slider.value)));
  }

  // ----------------------------------------------------------
  // 階層表セレクトボックスを更新
  // ----------------------------------------------------------
  function _populateSituationSelect(preselectId = null) {
    const select = document.getElementById('session-situation-select');
    const hierarchy = ERPStorage.getHierarchy().sort((a, b) => a.baselineSuds - b.baselineSuds);

    // 既存オプションを除いてリセット
    select.innerHTML = `
      <option value="">— 階層表から選択 —</option>
      ${hierarchy.map(item =>
        `<option value="${item.id}"${(preselectId && item.id === preselectId) ? ' selected' : ''}>${_esc(item.title)} (SUDS: ${item.baselineSuds})</option>`
      ).join('')}
      <option value="__custom__">カスタム入力</option>
    `;

    if (preselectId) {
      _handleSituationChange(preselectId);
    }
  }

  function _handleSituationChange(val) {
    const customGroup = document.getElementById('session-custom-situation-group');
    if (val === '__custom__') {
      customGroup.classList.remove('hidden');
    } else {
      customGroup.classList.add('hidden');
    }
  }

  // ----------------------------------------------------------
  // フォームを初期化（新規セッション）
  // ----------------------------------------------------------
  function _resetForm(preselectId = null) {
    _editingSessionId = null;
    document.getElementById('btn-save-session').textContent = '記録を保存する';
    document.getElementById('btn-delete-session-wrap').classList.add('hidden');

    // 現在の日時をセット
    document.getElementById('session-date').value = todayStr();
    document.getElementById('session-time').value = nowTimeStr();

    // SUDS初期値
    const sliders = [
      { id: 'suds-initial', val: 50 },
      { id: 'suds-peak',    val: 60 },
      { id: 'suds-end',     val: 30 },
    ];
    sliders.forEach(({ id, val }) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });

    document.getElementById('session-duration').value = 30;
    document.getElementById('session-prevented').checked = true;
    document.getElementById('session-notes').value = '';
    document.getElementById('session-custom-situation').value = '';

    _populateSituationSelect(preselectId);

    // スライダーのUI更新
    ['suds-initial', 'suds-peak', 'suds-end'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.dispatchEvent(new Event('input'));
    });
  }

  // ----------------------------------------------------------
  // フォームを編集モードに設定
  // ----------------------------------------------------------
  function _fillFormWithSession(session) {
    _editingSessionId = session.id;
    document.getElementById('btn-save-session').textContent = '変更を保存する';
    document.getElementById('btn-delete-session-wrap').classList.remove('hidden');

    document.getElementById('session-date').value = session.date;
    document.getElementById('session-time').value = session.time;
    document.getElementById('session-duration').value = session.duration;
    document.getElementById('session-prevented').checked = session.responsePrevented;
    document.getElementById('session-notes').value = session.notes || '';

    _populateSituationSelect(session.hierarchyItemId);

    if (!session.hierarchyItemId) {
      document.getElementById('session-situation-select').value = '__custom__';
      document.getElementById('session-custom-situation-group').classList.remove('hidden');
      document.getElementById('session-custom-situation').value = session.situationTitle;
    }

    const sudsMap = {
      'suds-initial': session.initialSuds,
      'suds-peak':    session.peakSuds,
      'suds-end':     session.endSuds,
    };
    Object.entries(sudsMap).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input'));
      }
    });
  }

  // ----------------------------------------------------------
  // フォームの値を収集
  // ----------------------------------------------------------
  function _collectFormData() {
    const select = document.getElementById('session-situation-select');
    const selectVal = select.value;

    let hierarchyItemId = null;
    let situationTitle  = '';

    if (selectVal && selectVal !== '__custom__') {
      hierarchyItemId = selectVal;
      const item = ERPStorage.getHierarchy().find(i => i.id === selectVal);
      situationTitle = item ? item.title : '';
    } else if (selectVal === '__custom__') {
      situationTitle = document.getElementById('session-custom-situation').value.trim();
    }

    return {
      date:             document.getElementById('session-date').value,
      time:             document.getElementById('session-time').value,
      hierarchyItemId,
      situationTitle,
      initialSuds:      Number(document.getElementById('suds-initial').value),
      peakSuds:         Number(document.getElementById('suds-peak').value),
      endSuds:          Number(document.getElementById('suds-end').value),
      duration:         Number(document.getElementById('session-duration').value) || 30,
      responsePrevented: document.getElementById('session-prevented').checked,
      notes:            document.getElementById('session-notes').value.trim(),
    };
  }

  // ----------------------------------------------------------
  // バリデーション
  // ----------------------------------------------------------
  function _validate(data) {
    if (!data.date) return '日付を入力してください';
    if (!data.situationTitle && !data.hierarchyItemId) {
      const select = document.getElementById('session-situation-select');
      if (!select.value) return '状況を選択または入力してください';
    }
    if (data.peakSuds < data.initialSuds) return 'ピーク時SUDSは開始時以上にしてください';
    if (data.duration <= 0) return '所要時間を入力してください';
    return null;
  }

  // ----------------------------------------------------------
  // フォーム送信
  // ----------------------------------------------------------
  function _handleSubmit(e) {
    e.preventDefault();
    const data = _collectFormData();
    const err  = _validate(data);

    if (err) {
      Toast.show(err, 'error');
      return;
    }

    if (_editingSessionId) {
      ERPStorage.updateSession(_editingSessionId, data);
      Toast.show('記録を更新しました ✓');
    } else {
      ERPStorage.addSession(data);
      Toast.show('記録を保存しました ✓');
    }

    // 履歴ビューへ遷移
    location.hash = '#history';
  }

  // ----------------------------------------------------------
  // イベントバインディング（初回のみ）
  // ----------------------------------------------------------
  let _bound = false;

  function _bindEvents() {
    if (_bound) return;
    _bound = true;

    // SUDSスライダー
    _initSlider('suds-initial', 'suds-initial-value');
    _initSlider('suds-peak',    'suds-peak-value');
    _initSlider('suds-end',     'suds-end-value');

    // 状況セレクト変更
    document.getElementById('session-situation-select').addEventListener('change', e => {
      _handleSituationChange(e.target.value);
    });

    // 所要時間クイックボタン
    document.querySelectorAll('.quick-btn[data-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('session-duration');
        input.value = Math.min(300, (Number(input.value) || 0) + Number(btn.dataset.add));
      });
    });

    // フォーム送信
    document.getElementById('session-form').addEventListener('submit', _handleSubmit);

    // 削除ボタン
    document.getElementById('btn-delete-session').addEventListener('click', async () => {
      if (!_editingSessionId) return;
      const ok = await Modal.confirm('この記録を削除しますか？');
      if (ok) {
        ERPStorage.deleteSession(_editingSessionId);
        Toast.show('記録を削除しました');
        location.hash = '#history';
      }
    });
  }

  // ----------------------------------------------------------
  // 外部から事前選択する状況を設定
  // ----------------------------------------------------------
  function setPreselect(hierarchyItemId) {
    _preselectHierarchyId = hierarchyItemId;
  }

  // ----------------------------------------------------------
  // Public init
  // ----------------------------------------------------------
  function init(editSessionId = null) {
    _bindEvents();

    if (editSessionId) {
      const session = ERPStorage.getSessions().find(s => s.id === editSessionId);
      if (session) {
        _fillFormWithSession(session);
        _preselectHierarchyId = null;
        return;
      }
    }

    // 事前選択状況がある場合
    const preselect = _preselectHierarchyId;
    _preselectHierarchyId = null;
    _resetForm(preselect);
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

  return { init, setPreselect };

})();
