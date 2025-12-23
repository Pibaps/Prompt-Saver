/**
 * Service de recherche Google via Custom Search JSON API
 * Utilise l'API officielle pour recuperer les resultats de recherche
 */

/**
 * Effectue une recherche Google et extrait les URLs organiques
 * @param {string} query - Requete de recherche
 * @param {number} count - Nombre de resultats a recuperer (max 10 par requete)
 * @returns {Promise<Array<string>>} Liste des URLs organiques
 */
export async function searchGoogleAndExtractUrls(query, count = 5) {
  console.log('[GOOGLE SEARCH API] Debut recherche:', query, `(${count} resultats)`);
  
  try {
    // Recuperer les credentials depuis les preferences
    const credentials = await getGoogleSearchCredentials();
    if (!credentials.apiKey || !credentials.searchEngineId) {
      throw new Error('Clé API ou Search Engine ID manquant. Configurez-les dans les préférences.');
    }
    
    // Limiter count a 10 (limite de l'API par requete)
    const numResults = Math.min(count, 10);
    
    // Construction de l'URL API
    const apiUrl = new URL('https://www.googleapis.com/customsearch/v1');
    apiUrl.searchParams.set('key', credentials.apiKey);
    apiUrl.searchParams.set('cx', credentials.searchEngineId);
    apiUrl.searchParams.set('q', query);
    apiUrl.searchParams.set('num', numResults.toString());
    
    console.log('[GOOGLE SEARCH API] Appel API...');
    
    // Effectuer la requete
    const response = await fetch(apiUrl.toString());
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || `HTTP ${response.status}`;
      throw new Error(`Erreur API Google: ${errorMsg}`);
    }
    
    const data = await response.json();
    console.log('[GOOGLE SEARCH API] Reponse recue:', data);
    
    // Extraire les URLs des resultats
    const urls = [];
    if (data.items && Array.isArray(data.items)) {
      for (const item of data.items) {
        if (item.link) {
          urls.push(item.link);
          console.log(`[GOOGLE SEARCH API] URL ajoutee: ${item.title} -> ${item.link}`);
        }
      }
    }
    
    console.log(`[GOOGLE SEARCH API] ${urls.length} URLs extraites`);
    return urls;
    
  } catch (error) {
    console.error('[GOOGLE SEARCH API] Erreur:', error);
    throw new Error(`Echec de la recherche Google: ${error.message}`);
  }
}

/**
 * Recuperer les credentials Google Search depuis les preferences
 * @returns {Promise<{apiKey: string, searchEngineId: string}>}
 */
async function getGoogleSearchCredentials() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['googleSearchApiKey', 'googleSearchEngineId'], (result) => {
      resolve({
        apiKey: result.googleSearchApiKey || '',
        searchEngineId: result.googleSearchEngineId || ''
      });
    });
  });
}

/**
 * Sauvegarder les credentials Google Search dans les preferences
 * @param {string} apiKey - Cle API Google
 * @param {string} searchEngineId - ID du moteur de recherche personnalise
 * @returns {Promise<void>}
 */
export async function saveGoogleSearchCredentials(apiKey, searchEngineId) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({
      googleSearchApiKey: apiKey,
      googleSearchEngineId: searchEngineId
    }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        console.log('[GOOGLE SEARCH API] Credentials sauvegardes');
        resolve();
      }
    });
  });
}

/**
 * Optimiser la requete de recherche avec operateurs Google (optionnel)
 * @param {string} query - Requete originale
 * @returns {string} Requete optimisee
 */
export function optimizeSearchQuery(query) {
  // Exemples d'optimisations possibles :
  // - Ajouter -site:youtube.com pour exclure YouTube
  // - Ajouter des guillemets pour recherche exacte
  // - Ajouter intitle: ou inurl: selon le contexte
  
  // Pour l'instant, retour simple de la query
  // Peut etre etendu selon les besoins
  return query.trim();
}
