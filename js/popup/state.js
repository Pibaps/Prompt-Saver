// State and chrome.storage helpers for popup

function chromeGet(keys) {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get(keys, (result) => resolve(result || {}));
    } catch (e) {
      resolve({});
    }
  });
}

function chromeSet(obj) {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.set(obj, () => resolve());
    } catch (e) {
      resolve();
    }
  });
}

export async function getExtensionState() {
  const res = await chromeGet(['extensionState']);
  return res.extensionState || null;
}

export async function setExtensionState(state) {
  await chromeSet({ extensionState: state });
}

export async function getTheme() {
  const res = await chromeGet(['theme']);
  return res.theme || null;
}

export async function setTheme(theme) {
  await chromeSet({ theme });
}

export async function getPrompts() {
  const res = await chromeGet(['prompts']);
  return res.prompts || [];
}

export async function setPrompts(prompts) {
  await chromeSet({ prompts });
}

export async function getAddPromptFormState() {
  const res = await chromeGet(['addPromptFormState']);
  return res.addPromptFormState || null;
}

export async function setAddPromptFormState(formState) {
  await chromeSet({ addPromptFormState: formState });
}

export async function getEditPromptFormState() {
  const res = await chromeGet(['editPromptFormState']);
  return res.editPromptFormState || null;
}

export async function setEditPromptFormState(formState) {
  await chromeSet({ editPromptFormState: formState });
}

// Compression settings
export async function getCompressionSettings() {
  const res = await chromeGet(['compressionSettings']);
  return res.compressionSettings || {
    globalMode: null, // null = per-URL mode, or 'NONE', 'LIGHT', 'MEDIUM', 'AGGRESSIVE', 'AUTO'
    perUrlSettings: {} // { url: 'LIGHT', url2: 'MEDIUM', ... }
  };
}

export async function setCompressionSettings(settings) {
  await chromeSet({ compressionSettings: settings });
}

// Summarization settings
export async function getSummarizationSettings() {
  const res = await chromeGet(['summarizationSettings']);
  return res.summarizationSettings || {
    defaultPrompt: null, // Default prompt ID to use
    apiKey: '', // Google Gemini API key
    model: 'gemini-1.5-flash' // Default model
  };
}

export async function setSummarizationSettings(settings) {
  await chromeSet({ summarizationSettings: settings });
}

// History settings and management
const DEFAULT_HISTORY_SETTINGS = {
  enabled: false,
  retentionDays: 30,
  lastCleanup: Date.now()
};

export async function getHistorySettings() {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || {};
  return history.settings || DEFAULT_HISTORY_SETTINGS;
}

export async function setHistorySettings(settings) {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || { historyEntries: [] };
  history.settings = { ...DEFAULT_HISTORY_SETTINGS, ...settings };
  await chromeSet({ promptHistory: history });
}

export async function getHistoryEntries() {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || {};
  return history.historyEntries || [];
}

export async function addHistoryEntry(entry) {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || { historyEntries: [], settings: DEFAULT_HISTORY_SETTINGS };
  history.historyEntries.unshift(entry);
  await chromeSet({ promptHistory: history });
}

export async function deleteHistoryEntry(id) {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || { historyEntries: [] };
  history.historyEntries = history.historyEntries.filter(e => e.id !== id);
  await chromeSet({ promptHistory: history });
}

export async function clearHistory() {
  const res = await chromeGet(['promptHistory']);
  const history = res.promptHistory || {};
  history.historyEntries = [];
  history.settings = { ...history.settings, lastCleanup: Date.now() };
  await chromeSet({ promptHistory: history });
}

export async function cleanOldEntries() {
  const settings = await getHistorySettings();
  if (settings.retentionDays === -1) return;
  const hoursSinceCleanup = (Date.now() - settings.lastCleanup) / (1000 * 60 * 60);
  if (hoursSinceCleanup < 24) return;
  const cutoffDate = Date.now() - (settings.retentionDays * 24 * 60 * 60 * 1000);
  const allEntries = await getHistoryEntries();
  const filtered = allEntries.filter(entry => entry.timestamp >= cutoffDate);
  if (filtered.length < allEntries.length) {
    const res = await chromeGet(['promptHistory']);
    const history = res.promptHistory || {};
    history.historyEntries = filtered;
    history.settings = { ...settings, lastCleanup: Date.now() };
    await chromeSet({ promptHistory: history });
  }
}

export async function exportHistoryToJSON() {
  const entries = await getHistoryEntries();
  const settings = await getHistorySettings();
  return JSON.stringify({
    exportInfo: { feature: 'Prompt History', exportDate: new Date().toISOString(), entryCount: entries.length },
    historyEntries: entries,
    settings: settings
  }, null, 2);
}
