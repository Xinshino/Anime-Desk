// Electron lacks some Chrome UI APIs. Keep the extension worker alive when
// optional browser UI features are unavailable. These fallbacks do not show
// browser menus or notifications.
(() => {
  const event = () => ({ addListener() {}, removeListener() {}, hasListener() { return false; } });
  function supply(name, value) {
    if (chrome[name]) return;
    try { Object.defineProperty(chrome, name, { value, configurable: true, writable: true }); }
    catch { try { chrome[name] = value; } catch {} }
  }
  const menus = {
    onClicked: event(),
    create: (options, callback) => { if (typeof callback === 'function') queueMicrotask(callback); return options?.id || 'desk'; },
    update: (_id, _options, callback) => { if (typeof callback === 'function') queueMicrotask(callback); },
    remove: (_id, callback) => { if (typeof callback === 'function') queueMicrotask(callback); },
    removeAll: callback => { if (typeof callback === 'function') queueMicrotask(callback); }
  };
  const notifications = {
    onClicked: event(), onButtonClicked: event(), onClosed: event(),
    create: (id, _options, callback) => {
      if (typeof callback === 'function') queueMicrotask(() => callback(id));
      return Promise.resolve(id);
    },
    clear: (_id, callback) => { if (typeof callback === 'function') queueMicrotask(() => callback(false)); return Promise.resolve(false); }
  };
  const alarms = new Map();
  const alarmApi = {
    onAlarm: event(),
    create: (name, info) => {
      if (typeof name !== 'string') { info = name; name = ''; }
      alarms.set(name, { name, scheduledTime: info?.when || Date.now() + (info?.delayInMinutes || 0) * 60000 });
    },
    get: (name, callback) => {
      const value = alarms.get(name);
      if (typeof callback === 'function') queueMicrotask(() => callback(value));
      return Promise.resolve(value);
    },
    clear: (name, callback) => { const removed = alarms.delete(name); if (callback) queueMicrotask(() => callback(removed)); return Promise.resolve(removed); },
    clearAll: callback => { alarms.clear(); if (callback) queueMicrotask(() => callback(true)); return Promise.resolve(true); }
  };
  supply('contextMenus', menus);
  supply('notifications', notifications);
  supply('alarms', alarmApi);
  supply('action', { onClicked: event(), setTitle() {}, setPopup() {}, setBadgeText() {}, setBadgeBackgroundColor() {} });
  if (chrome.tabs && !chrome.tabs.onUpdated) {
    try { chrome.tabs.onUpdated = event(); } catch {}
  }
})();
importScripts('background.js');
