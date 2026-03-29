'use strict';

// ============================================================
//  app.js — ハッシュルーター・共通ユーティリティ
// ============================================================

// ----------------------------------------------------------
// トースト通知
// ----------------------------------------------------------
const Toast = {
  show(message, type = 'success', duration = 3000) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('toast-visible');
    });

    setTimeout(() => {
      toast.classList.remove('toast-visible');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, duration);
  },
};

// ----------------------------------------------------------
// モーダル
// ----------------------------------------------------------
const Modal = {
  _resolve: null,

  open(titleText, bodyHTML, options = {}) {
    const overlay = document.getElementById('modal-overlay');
    const title   = document.getElementById('modal-title');
    const body    = document.getElementById('modal-body');

    title.textContent = titleText;
    body.innerHTML = bodyHTML;
    overlay.classList.remove('hidden');
    overlay.classList.add('modal-open');

    if (options.onOpen) options.onOpen(body);

    // フォーカストラップ（最初の入力へ）
    requestAnimationFrame(() => {
      const first = body.querySelector('input, select, textarea, button');
      if (first) first.focus();
    });
  },

  close() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('modal-open');
    overlay.classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
  },

  async confirm(message, okLabel = '削除する') {
    return new Promise(resolve => {
      this._resolve = resolve;
      const overlay = document.getElementById('confirm-overlay');
      document.getElementById('confirm-message').textContent = message;
      document.getElementById('confirm-ok').textContent = okLabel;
      overlay.classList.remove('hidden');
    });
  },

  _closeConfirm(result) {
    document.getElementById('confirm-overlay').classList.add('hidden');
    if (this._resolve) {
      this._resolve(result);
      this._resolve = null;
    }
  },
};

// ----------------------------------------------------------
// ハッシュルーター
// ----------------------------------------------------------
const VIEWS = {
  '#hierarchy': { id: 'view-hierarchy', init: () => typeof HierarchyView !== 'undefined' && HierarchyView.init() },
  '#record':    { id: 'view-record',    init: () => typeof SessionView   !== 'undefined' && SessionView.init()   },
  '#history':   { id: 'view-history',   init: () => typeof HistoryView   !== 'undefined' && HistoryView.init()   },
  '#graph':     { id: 'view-graph',     init: () => typeof GraphView     !== 'undefined' && GraphView.init()     },
  '#settings':  { id: 'view-settings',  init: () => typeof SettingsView  !== 'undefined' && SettingsView.init()  },
};

function navigate(hash) {
  const target = VIEWS[hash] || VIEWS['#hierarchy'];
  const targetHash = Object.keys(VIEWS).find(k => VIEWS[k] === target) || '#hierarchy';

  // 全ビューを非表示
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  // 対象ビューを表示
  const el = document.getElementById(target.id);
  if (el) el.classList.add('active');

  // ナビのアクティブ状態更新
  const viewName = targetHash.replace('#', '');
  document.querySelectorAll('[data-view]').forEach(link => {
    link.classList.toggle('active', link.dataset.view === viewName);
  });

  // ビューの初期化
  target.init();
}

// ----------------------------------------------------------
// SUDSカラーユーティリティ（全ビューで共有）
// ----------------------------------------------------------
function sudsToColor(value) {
  if (value <= 20) return 'var(--suds-low)';
  if (value <= 45) return 'var(--suds-mid)';
  if (value <= 70) return 'var(--suds-high)';
  return 'var(--suds-peak)';
}

function sudsToColorHex(value) {
  if (value <= 20) return '#34d399';
  if (value <= 45) return '#f59e0b';
  if (value <= 70) return '#f97316';
  return '#ef4444';
}

function sudsLabel(value) {
  if (value <= 10) return '落ち着いている';
  if (value <= 30) return '少し不安';
  if (value <= 50) return '中程度の不安';
  if (value <= 70) return 'かなり不安';
  if (value <= 85) return '強い不安';
  return '極度の不安';
}

// ----------------------------------------------------------
// 日付フォーマットユーティリティ
// ----------------------------------------------------------
function formatDate(dateStr) {
  // "YYYY-MM-DD" → "YYYY年M月D日"
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

// ----------------------------------------------------------
// DOMContentLoaded — 起動
// ----------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // データ層の初期化
  ERPStorage.initMeta();

  // モーダル閉じるボタン
  document.getElementById('modal-close').addEventListener('click', () => Modal.close());
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) Modal.close();
  });

  // 確認ダイアログ
  document.getElementById('confirm-ok').addEventListener('click', () => Modal._closeConfirm(true));
  document.getElementById('confirm-cancel').addEventListener('click', () => Modal._closeConfirm(false));

  // ハッシュ変更をリッスン
  window.addEventListener('hashchange', () => navigate(location.hash));

  // 初期ナビゲーション
  navigate(location.hash || '#hierarchy');
});
