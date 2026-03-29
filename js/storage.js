'use strict';

// ============================================================
//  ERPStorage — localStorage 抽象化レイヤー
//  全ビューが依存するデータ層
// ============================================================

const ERPStorage = (() => {

  const KEYS = {
    HIERARCHY: 'erp_hierarchy',
    SESSIONS:  'erp_sessions',
    SETTINGS:  'erp_settings',
    META:      'erp_meta',
  };

  const VERSION = '1.0.0';

  // ----------------------------------------------------------
  // 汎用
  // ----------------------------------------------------------
  function _get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('ERPStorage._get error', key, e);
      return null;
    }
  }

  function _set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('ERPStorage._set error', key, e);
    }
  }

  function _uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // ----------------------------------------------------------
  // メタ情報の初期化 / マイグレーション
  // ----------------------------------------------------------
  function initMeta() {
    const now = new Date().toISOString();
    let meta = _get(KEYS.META);

    if (!meta) {
      // 初回起動 → デモデータも挿入
      meta = { version: VERSION, firstLaunch: now, lastLaunch: now };
      _set(KEYS.META, meta);
      _insertDemoData();
    } else {
      meta.lastLaunch = now;
      _set(KEYS.META, meta);
    }

    // バージョンアップ時のマイグレーション枠
    // if (meta.version !== VERSION) { _migrate(meta.version); }
  }

  function _insertDemoData() {
    const items = [
      { id: _uuid(), title: 'ドアノブを素手で触る',          description: '玄関や公共のドアのノブを手袋なしで触る', baselineSuds: 30, category: '汚染', order: 0, createdAt: new Date().toISOString() },
      { id: _uuid(), title: 'トイレ後に手を1回だけ洗う',      description: '洗うのは1回だけ。何度も洗い直さない', baselineSuds: 55, category: '汚染', order: 1, createdAt: new Date().toISOString() },
      { id: _uuid(), title: '鍵を確認せずに外出する',          description: '鍵をかけた後、引き返して確認しない', baselineSuds: 70, category: '確認', order: 2, createdAt: new Date().toISOString() },
      { id: _uuid(), title: 'ゴミ箱を素手で触れて手を洗わない', description: 'キッチンのゴミ箱を触った後、手洗いを我慢する', baselineSuds: 85, category: '汚染', order: 3, createdAt: new Date().toISOString() },
    ];
    _set(KEYS.HIERARCHY, items);
  }

  // ----------------------------------------------------------
  // 恐怖階層表
  // ----------------------------------------------------------
  function getHierarchy() {
    return _get(KEYS.HIERARCHY) || [];
  }

  function saveHierarchy(items) {
    _set(KEYS.HIERARCHY, items);
  }

  function addHierarchyItem(item) {
    const items = getHierarchy();
    const newItem = {
      id: _uuid(),
      title: item.title || '',
      description: item.description || '',
      baselineSuds: item.baselineSuds ?? 50,
      category: item.category || '',
      order: items.length,
      createdAt: new Date().toISOString(),
    };
    items.push(newItem);
    saveHierarchy(items);
    return newItem;
  }

  function updateHierarchyItem(id, patch) {
    const items = getHierarchy();
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...patch };
    saveHierarchy(items);
    return items[idx];
  }

  function deleteHierarchyItem(id) {
    const items = getHierarchy().filter(i => i.id !== id);
    saveHierarchy(items);
  }

  // ----------------------------------------------------------
  // セッション記録
  // ----------------------------------------------------------
  function getSessions() {
    return _get(KEYS.SESSIONS) || [];
  }

  function saveSessions(sessions) {
    _set(KEYS.SESSIONS, sessions);
  }

  function getSessionsByDate(dateStr) {
    return getSessions().filter(s => s.date === dateStr);
  }

  function getSessionsByHierarchyId(hId) {
    return getSessions().filter(s => s.hierarchyItemId === hId);
  }

  function addSession(session) {
    const sessions = getSessions();
    const newSession = {
      id: _uuid(),
      date: session.date || _todayStr(),
      time: session.time || '00:00',
      hierarchyItemId: session.hierarchyItemId || null,
      situationTitle: session.situationTitle || '',
      initialSuds: session.initialSuds ?? 50,
      peakSuds: session.peakSuds ?? 50,
      endSuds: session.endSuds ?? 30,
      duration: session.duration ?? 30,
      responsePrevented: session.responsePrevented ?? true,
      notes: session.notes || '',
      createdAt: new Date().toISOString(),
    };
    sessions.push(newSession);
    saveSessions(sessions);
    return newSession;
  }

  function updateSession(id, patch) {
    const sessions = getSessions();
    const idx = sessions.findIndex(s => s.id === id);
    if (idx === -1) return null;
    sessions[idx] = { ...sessions[idx], ...patch };
    saveSessions(sessions);
    return sessions[idx];
  }

  function deleteSession(id) {
    const sessions = getSessions().filter(s => s.id !== id);
    saveSessions(sessions);
  }

  // ----------------------------------------------------------
  // 設定
  // ----------------------------------------------------------
  function getSettings() {
    return _get(KEYS.SETTINGS) || {
      therapistNotes: '',
      weeklyGoal: 5,
      userName: '',
    };
  }

  function saveSettings(settings) {
    _set(KEYS.SETTINGS, settings);
  }

  // ----------------------------------------------------------
  // エクスポート / インポート
  // ----------------------------------------------------------
  function exportAsJSON() {
    const data = {
      version: VERSION,
      exportedAt: new Date().toISOString(),
      hierarchy: getHierarchy(),
      sessions: getSessions(),
      settings: getSettings(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `erp-record-${_todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importFromJSON(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.hierarchy) saveHierarchy(data.hierarchy);
      if (data.sessions)  saveSessions(data.sessions);
      if (data.settings)  saveSettings(data.settings);
      return true;
    } catch (e) {
      console.error('Import error', e);
      return false;
    }
  }

  function clearAllData() {
    localStorage.removeItem(KEYS.HIERARCHY);
    localStorage.removeItem(KEYS.SESSIONS);
    localStorage.removeItem(KEYS.SETTINGS);
    localStorage.removeItem(KEYS.META);
  }

  // ----------------------------------------------------------
  // ユーティリティ
  // ----------------------------------------------------------
  function _todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getSessionCountForHierarchyItem(hId) {
    return getSessionsByHierarchyId(hId).length;
  }

  function getLastSessionDateForHierarchyItem(hId) {
    const sessions = getSessionsByHierarchyId(hId);
    if (!sessions.length) return null;
    return sessions.sort((a, b) => b.date.localeCompare(a.date))[0].date;
  }

  // ----------------------------------------------------------
  // Public API
  // ----------------------------------------------------------
  return {
    initMeta,
    getHierarchy, saveHierarchy, addHierarchyItem, updateHierarchyItem, deleteHierarchyItem,
    getSessions, getSessionsByDate, getSessionsByHierarchyId,
    addSession, updateSession, deleteSession,
    getSettings, saveSettings,
    exportAsJSON, importFromJSON, clearAllData,
    getSessionCountForHierarchyItem, getLastSessionDateForHierarchyItem,
  };

})();
