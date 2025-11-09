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
