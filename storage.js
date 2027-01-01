// Store each chat separately. Updating one tab must not replace another tab's history.
const HistoryStore = (() => {
  const local = chrome.storage.local;
  const chats = Object.create(null);
  const observations = Object.create(null);
  const chatPrefix = Site.storage('chat:');
  const markPrefix = Site.storage('full:');
  const settings = Site.storage('settings');
  const groups = [[chatPrefix, chats, Site.storage('chats')], [markPrefix, observations, Site.storage('observations')]];

  function update(key, value) {
    for (const [prefix, records] of groups) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (value) records[id] = value;
      else delete records[id];
    }
  }

  async function load(onChange) {
    const keys = local.getKeys ? (await local.getKeys()).filter(key =>
      key === settings || groups.some(([prefix, , old]) => key.startsWith(prefix) || key === old)) : null;
    const data = await local.get(keys);
    for (const [key, value] of Object.entries(data)) update(key, value);

    // Upgrade old aggregate records once. Keep the old copy until the write succeeds.
    for (const [prefix, records, old] of groups) {
      if (!data[old]) continue;
      const batch = {};
      for (const [id, value] of Object.entries(data[old])) {
        if (id in records) continue;
        records[id] = value;
        batch[prefix + id] = value;
      }
      if (Object.keys(batch).length) await local.set(batch);
      await local.remove(old);
    }

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const [key, change] of Object.entries(changes)) {
        update(key, change.newValue);
        if (key.startsWith(markPrefix)) onChange();
      }
    });
    return data[settings];
  }

  async function put(prefix, records, id, value) {
    const key = prefix + id;
    if (!value) {
      await local.remove(key);
      delete records[id];
      return;
    }
    value.used = Date.now();
    records[id] = value;
    const ids = Object.keys(records);
    if (ids.length > 200) {
      const expired = ids.filter(k => k !== id)
        .sort((a, b) => (records[a].used || 0) - (records[b].used || 0)).slice(0, ids.length - 200);
      for (const k of expired) delete records[k];
      await local.remove(expired.map(k => prefix + k));
    }
    await local.set({ [key]: value });
  }

  return {
    load, chats, observations,
    saveChat: (id, value) => put(chatPrefix, chats, id, value),
    mark: (id, value) => put(markPrefix, observations, id, value),
    configure: value => local.set({ [settings]: value }),
  };
})();
