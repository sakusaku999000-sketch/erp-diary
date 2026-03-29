'use strict';

// ============================================================
//  SettingsView — 設定ビュー
// ============================================================

const SettingsView = (() => {

  const APP_VERSION = 'v1.0.0';

  // ----------------------------------------------------------
  // フォームに設定を反映
  // ----------------------------------------------------------
  function _loadSettings() {
    const s = ERPStorage.getSettings();
    document.getElementById('settings-username').value       = s.userName || '';
    document.getElementById('settings-weekly-goal').value   = s.weeklyGoal || 5;
    document.getElementById('settings-therapist-notes').value = s.therapistNotes || '';
  }

  // ----------------------------------------------------------
  // フォーム送信（設定保存）
  // ----------------------------------------------------------
  function _handleSubmit(e) {
    e.preventDefault();
    const settings = {
      userName:        document.getElementById('settings-username').value.trim(),
      weeklyGoal:      Number(document.getElementById('settings-weekly-goal').value) || 5,
      therapistNotes:  document.getElementById('settings-therapist-notes').value.trim(),
    };
    ERPStorage.saveSettings(settings);
    Toast.show('設定を保存しました ✓');
  }

  // ----------------------------------------------------------
  // JSONエクスポート
  // ----------------------------------------------------------
  function _handleExport() {
    try {
      ERPStorage.exportAsJSON();
      Toast.show('エクスポートしました');
    } catch (e) {
      Toast.show('エクスポートに失敗しました', 'error');
    }
  }

  // ----------------------------------------------------------
  // JSONインポート
  // ----------------------------------------------------------
  function _handleImport(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async e => {
      const ok = ERPStorage.importFromJSON(e.target.result);
      if (ok) {
        Toast.show('インポートしました ✓');
        _loadSettings();
      } else {
        Toast.show('インポートに失敗しました（ファイルを確認してください）', 'error');
      }
      // ファイル選択をリセット
      document.getElementById('btn-import-file').value = '';
    };
    reader.readAsText(file);
  }

  // ----------------------------------------------------------
  // 全データ削除
  // ----------------------------------------------------------
  async function _handleClearData() {
    const ok = await Modal.confirm(
      'すべての記録・階層表・設定を削除します。\nこの操作は元に戻せません。本当に削除しますか？',
      '全データを削除する'
    );
    if (!ok) return;

    ERPStorage.clearAllData();
    ERPStorage.initMeta(); // デモデータを再挿入
    Toast.show('全データを削除しました');
    _loadSettings();
  }

  // ----------------------------------------------------------
  // イベントバインディング（初回のみ）
  // ----------------------------------------------------------
  let _bound = false;

  function _bindEvents() {
    if (_bound) return;
    _bound = true;

    document.getElementById('settings-form').addEventListener('submit', _handleSubmit);
    document.getElementById('btn-export').addEventListener('click', _handleExport);
    document.getElementById('btn-import-file').addEventListener('change', e => {
      _handleImport(e.target.files[0]);
    });
    document.getElementById('btn-clear-data').addEventListener('click', _handleClearData);
  }

  // ----------------------------------------------------------
  // Public init
  // ----------------------------------------------------------
  function init() {
    _bindEvents();
    _loadSettings();
    document.getElementById('app-version').textContent = `ERP記録 ${APP_VERSION}`;
  }

  return { init };

})();
