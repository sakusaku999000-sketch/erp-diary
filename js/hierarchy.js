'use strict';

// ============================================================
//  HierarchyView — 恐怖階層表ビュー
// ============================================================

const HierarchyView = (() => {

  // ----------------------------------------------------------
  // SUDSクラス取得
  // ----------------------------------------------------------
  function _sudsClass(v) {
    if (v <= 30) return 'suds-color-low';
    if (v <= 60) return 'suds-color-mid';
    if (v <= 80) return 'suds-color-high';
    return 'suds-color-peak';
  }

  function _sudsHex(v) {
    if (v <= 30) return '#34d399';
    if (v <= 60) return '#f59e0b';
    if (v <= 80) return '#f97316';
    return '#ef4444';
  }

  // ----------------------------------------------------------
  // レンダリング
  // ----------------------------------------------------------
  function render() {
    const items = ERPStorage.getHierarchy().sort((a, b) => a.baselineSuds - b.baselineSuds);
    const list  = document.getElementById('hierarchy-list');
    const empty = document.getElementById('hierarchy-empty');

    if (!items.length) {
      list.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');

    list.innerHTML = items.map(item => {
      const count    = ERPStorage.getSessionCountForHierarchyItem(item.id);
      const lastDate = ERPStorage.getLastSessionDateForHierarchyItem(item.id);
      const cls      = _sudsClass(item.baselineSuds);
      const hex      = _sudsHex(item.baselineSuds);

      return `
        <div class="hierarchy-card" data-id="${item.id}">
          <div class="hierarchy-card-main">
            <div class="suds-strip" style="background:${hex};"></div>
            <div class="suds-badge ${cls}">${item.baselineSuds}</div>
            <div class="hierarchy-card-info">
              <div class="hierarchy-card-title">${_esc(item.title)}</div>
              <div class="hierarchy-card-meta">
                ${item.category ? `<span class="hierarchy-card-category">${_esc(item.category)}</span>` : ''}
                <span>${count}回記録済み</span>
                ${lastDate ? `<span>最終: ${formatDate(lastDate)}</span>` : ''}
              </div>
            </div>
            <div class="hierarchy-card-chevron" style="color:var(--text-muted);font-size:18px;margin-left:auto;">›</div>
          </div>
          ${item.description ? `
          <div class="hierarchy-card-detail">${_esc(item.description)}</div>
          ` : ''}
          <div class="hierarchy-card-actions">
            <button class="quick-btn btn-edit-hierarchy" data-id="${item.id}">編集</button>
            <button class="quick-btn btn-delete-hierarchy" data-id="${item.id}" style="color:var(--danger);">削除</button>
            <a href="#record" class="quick-btn btn-record-hierarchy" data-id="${item.id}" data-title="${_esc(item.title)}" style="color:var(--primary-light);">記録する</a>
          </div>
        </div>
      `;
    }).join('');
  }

  // ----------------------------------------------------------
  // モーダル（追加/編集）
  // ----------------------------------------------------------
  function openModal(existingItem = null) {
    const isEdit = !!existingItem;
    const title  = isEdit ? '状況を編集' : '状況を追加';
    const item   = existingItem || { title: '', description: '', baselineSuds: 50, category: '' };

    const bodyHTML = `
      <div class="form-group">
        <label class="form-label" for="modal-title-input">状況のタイトル <span style="color:var(--danger)">*</span></label>
        <input type="text" id="modal-title-input" class="form-input" value="${_esc(item.title)}" placeholder="例: ドアノブを素手で触る" maxlength="80">
      </div>
      <div class="form-group">
        <label class="form-label" for="modal-desc-input">詳細説明（任意）</label>
        <textarea id="modal-desc-input" class="form-input form-textarea" rows="2" placeholder="具体的な状況や条件...">${_esc(item.description)}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="modal-category-input">カテゴリ（任意）</label>
        <input type="text" id="modal-category-input" class="form-input" value="${_esc(item.category)}" placeholder="例: 汚染、確認、対称性...">
      </div>
      <div class="form-group">
        <label class="form-label">ベラインSUDS（主観的苦痛評価）</label>
        <div class="modal-suds-display" id="modal-suds-display" style="color:${_sudsHex(item.baselineSuds)}">${item.baselineSuds}</div>
        <div class="modal-suds-hint" id="modal-suds-hint">${sudsLabel(item.baselineSuds)}</div>
        <input type="range" id="modal-suds-slider" class="suds-slider" min="0" max="100" value="${item.baselineSuds}" step="5">
        <div class="suds-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
      </div>
      <div class="form-actions">
        <button class="btn-primary btn-full" id="modal-save-btn">${isEdit ? '変更を保存' : '追加する'}</button>
      </div>
    `;

    Modal.open(title, bodyHTML, {
      onOpen(body) {
        const slider  = body.querySelector('#modal-suds-slider');
        const display = body.querySelector('#modal-suds-display');
        const hint    = body.querySelector('#modal-suds-hint');

        function updateSlider(val) {
          const hex = _sudsHex(val);
          display.textContent = val;
          display.style.color = hex;
          hint.textContent    = sudsLabel(val);
          slider.style.setProperty('--fill-pct', val + '%');
          slider.style.setProperty('--track-color', hex);
        }

        updateSlider(item.baselineSuds);

        slider.addEventListener('input', () => updateSlider(Number(slider.value)));

        body.querySelector('#modal-save-btn').addEventListener('click', () => {
          const titleVal = body.querySelector('#modal-title-input').value.trim();
          if (!titleVal) {
            Toast.show('タイトルを入力してください', 'error');
            body.querySelector('#modal-title-input').focus();
            return;
          }

          const data = {
            title:        titleVal,
            description:  body.querySelector('#modal-desc-input').value.trim(),
            category:     body.querySelector('#modal-category-input').value.trim(),
            baselineSuds: Number(slider.value),
          };

          if (isEdit) {
            ERPStorage.updateHierarchyItem(existingItem.id, data);
            Toast.show('状況を更新しました');
          } else {
            ERPStorage.addHierarchyItem(data);
            Toast.show('状況を追加しました');
          }

          Modal.close();
          render();
        });
      }
    });
  }

  // ----------------------------------------------------------
  // イベントバインディング
  // ----------------------------------------------------------
  function bindEvents() {
    // 追加ボタン（ヘッダー）
    document.getElementById('btn-add-hierarchy').addEventListener('click', () => openModal());

    // 追加ボタン（空状態）
    document.getElementById('btn-add-hierarchy-empty').addEventListener('click', () => openModal());

    // リスト内のイベント委譲
    document.getElementById('hierarchy-list').addEventListener('click', async e => {
      const card = e.target.closest('.hierarchy-card');
      if (!card) return;

      const id = card.dataset.id;

      // 編集ボタン
      if (e.target.closest('.btn-edit-hierarchy')) {
        e.stopPropagation();
        const item = ERPStorage.getHierarchy().find(i => i.id === id);
        if (item) openModal(item);
        return;
      }

      // 削除ボタン
      if (e.target.closest('.btn-delete-hierarchy')) {
        e.stopPropagation();
        const item = ERPStorage.getHierarchy().find(i => i.id === id);
        const ok   = await Modal.confirm(`「${item?.title}」を削除しますか？\nこの操作は元に戻せません。`);
        if (ok) {
          ERPStorage.deleteHierarchyItem(id);
          Toast.show('削除しました');
          render();
        }
        return;
      }

      // 記録するボタン（リンク）
      if (e.target.closest('.btn-record-hierarchy')) {
        // セッションビューへ遷移 — hierarchyItemId を URL に含める
        SessionView.setPreselect(id);
        return;
      }

      // カード本体クリック → 詳細展開
      const descEl = card.querySelector('.hierarchy-card-detail');
      if (descEl) {
        card.classList.toggle('expanded');
      }
    });
  }

  // ----------------------------------------------------------
  // 文字列エスケープ
  // ----------------------------------------------------------
  function _esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ----------------------------------------------------------
  // Public
  // ----------------------------------------------------------
  function init() {
    render();
    bindEvents();
  }

  return { init, render };

})();
