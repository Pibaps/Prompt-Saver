let cache = null;

/**
 * Retrieve the UTILS reference text used to describe all features of the extension.
 * Uses lazy caching to avoid multiple fetch calls once loaded.
 * @returns {Promise<string>} Reference text.
 */
export async function getUtilsReference() {
  if (cache) {
    return cache;
  }

  const url = chrome.runtime.getURL('/data/utils-reference.txt');
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Impossible de charger utils-reference.txt (status ${response.status})`);
  }

  cache = await response.text();
  return cache;
}

/**
 * Clear the cached value. Mainly exposed for tests or hot reload scenarios.
 */
export function resetUtilsReferenceCache() {
  cache = null;
}
