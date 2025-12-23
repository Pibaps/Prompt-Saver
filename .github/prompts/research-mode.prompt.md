Analysant l'existant et créant un prompt détaillé pour l'implémentation du mode recherche avec scraping automatisé. 

Searched codebase for "scraping background message chrome tabs query selector google search results", 21 results

Read [](file:///e%3A/Documents/Programming/Extensions/Prompt-Saver/js/services/scraper/core.js)

Voici le prompt détaillé pour implémenter le mode recherche automatisé :

```markdown
# PROMPT: Implémentation Mode Recherche Automatisé pour Extension Chrome Prompt Saver

## CONTEXTE
Extension Chrome 100% statique (pas de backend) qui scrappe des URLs et enrichit des prompts IA.
Architecture existante :
- `js/services/scraper/core.js` : classe PageScraper avec `scrapeUrl()` et `scrapeUrls()`
- `js/popup/index.js` : gestion UI principale, états (urls, scrapedData), progression
- `js/popup/ui.js` : renderers UI, compteur caractères
- `js/popup/events.js` : événements DOM
- `manifest.json` : permissions `tabs`, `scripting`, `storage`, host_permissions pour `http://*/*` et `https://*/*`
- Système de placeholders [URL1], [URL2]... déjà opérationnel
- Compression/résumé déjà implémentés par source

## OBJECTIF
Ajouter un **Mode Recherche** permettant :
1. User saisit une requête de recherche (texte court)
2. Configuration : nombre de résultats à récupérer (X premiers liens organiques, défaut 5, max 10)
3. Extension ouvre Google Search avec la requête
4. Récupère automatiquement les X premiers résultats organiques (pas les sponsorisés/ads)
5. Scrappe chaque URL récupérée (fonction existante)
6. Affiche progression et résultats dans l'UI existante
7. User peut ensuite utiliser [URL1]...[URLX] dans ses prompts avec compression/résumé

## SPÉCIFICATIONS TECHNIQUES

### 1. NOUVELLE UI - Mode Recherche
**Fichier cible** : `html/usage.html`
**Emplacement** : Nouvelle section après `url-scraping-container`, avant les fichiers locaux

```html
<!-- Section Mode Recherche -->
<div class="form-group" id="research-mode-container">
  <label for="research-query">Mode Recherche :</label><br>
  <div class="research-input-container">
    <input type="text" id="research-query" placeholder="Ex: meilleurs frameworks JavaScript 2025" class="research-query-field">
    <div class="research-config">
      <label for="research-count">Résultats:</label>
      <select id="research-count" class="research-count-select">
        <option value="3">3</option>
        <option value="5" selected>5</option>
        <option value="7">7</option>
        <option value="10">10</option>
      </select>
      <button id="start-research-btn" class="research-btn" title="Lancer la recherche automatique">
        <i class="fas fa-search"></i> Rechercher & Scraper
      </button>
    </div>
  </div>
  <div class="research-help">
    <small><i class="fas fa-lightbulb"></i> L'extension lancera une recherche Google, récupérera automatiquement les X premiers résultats organiques, puis les scrappera. Les URLs seront ajoutées et utilisables via [URL1], [URL2], etc.</small>
  </div>
  <div id="research-progress" class="research-progress" style="display: none;">
    <div class="progress-info">
      <span id="research-progress-text">Préparation...</span>
    </div>
    <div class="progress-bar">
      <div id="research-progress-fill" class="progress-fill"></div>
    </div>
    <div id="research-progress-details" class="progress-details"></div>
  </div>
</div>
```

### 2. SERVICE RECHERCHE GOOGLE
**Nouveau fichier** : `js/services/googleSearch.js`

```javascript
/**
 * Service de recherche Google et extraction de résultats organiques
 * Utilise l'API Chrome Tabs + Scripting pour récupérer les liens
 */

/**
 * Effectue une recherche Google et extrait les URLs organiques
 * @param {string} query - Requête de recherche
 * @param {number} count - Nombre de résultats à récupérer
 * @returns {Promise<Array<string>>} Liste des URLs organiques
 */
export async function searchGoogleAndExtractUrls(query, count = 5) {
  console.log('[GOOGLE SEARCH] Début recherche:', query, `(${count} résultats)`);
  
  // Construction de l'URL Google Search optimisée
  // Utilisation de paramètres pour filtrer et optimiser les résultats
  const encodedQuery = encodeURIComponent(query);
  const searchUrl = `https://www.google.com/search?q=${encodedQuery}&num=${Math.min(count + 5, 20)}&filter=0`;
  
  let searchTab;
  try {
    // Ouvrir la page de recherche en arrière-plan
    searchTab = await chrome.tabs.create({ url: searchUrl, active: false });
    console.log('[GOOGLE SEARCH] Tab recherche créé, ID:', searchTab.id);
    
    // Attendre le chargement complet
    await waitForTabLoad(searchTab.id);
    console.log('[GOOGLE SEARCH] Page chargée');
    
    // Attendre que le contenu soit bien rendu
    await new Promise(r => setTimeout(r, 2000));
    
    // Extraire les liens organiques via content script
    const result = await chrome.scripting.executeScript({
      target: { tabId: searchTab.id },
      function: extractOrganicLinks,
      args: [count]
    });
    
    const urls = result[0].result;
    console.log('[GOOGLE SEARCH] URLs extraites:', urls.length);
    
    return urls;
    
  } catch (error) {
    console.error('[GOOGLE SEARCH] Erreur:', error);
    throw new Error(`Échec de la recherche Google: ${error.message}`);
  } finally {
    // Fermer l'onglet de recherche
    if (searchTab?.id) {
      try {
        await chrome.tabs.remove(searchTab.id);
        console.log('[GOOGLE SEARCH] Tab fermé');
      } catch (e) {
        console.log('[GOOGLE SEARCH] Erreur fermeture tab:', e);
      }
    }
  }
}

/**
 * Fonction injectée pour extraire les liens organiques de Google
 * Évite les liens sponsorisés, ads, Google features, etc.
 * @param {number} maxCount - Nombre max de résultats
 * @returns {Array<string>} Liste URLs
 */
function extractOrganicLinks(maxCount) {
  console.log('[EXTRACTOR] Extraction des liens organiques, max:', maxCount);
  
  const urls = [];
  const seenDomains = new Set();
  
  // Sélecteurs pour les résultats organiques Google (mis à jour 2025)
  // Google change régulièrement ses classes, donc on utilise plusieurs stratégies
  const selectors = [
    'div.g a[href^="http"]:not([href*="google.com"])',  // Résultats principaux
    'div[data-sokoban-container] a[href^="http"]:not([href*="google.com"])',
    'div.yuRUbf a[href^="http"]',  // Ancien sélecteur mais peut encore fonctionner
    'a[jsname][href^="http"]:not([href*="google.com"])'  // Sélecteur plus générique
  ];
  
  // Patterns à exclure (ads, features Google, domaines internes)
  const excludePatterns = [
    /google\.com/i,
    /youtube\.com/i,  // Peut être inclus si souhaité
    /googleusercontent\.com/i,
    /accounts\.google/i,
    /shopping\.google/i,
    /maps\.google/i
  ];
  
  // Essayer chaque sélecteur
  for (const selector of selectors) {
    if (urls.length >= maxCount) break;
    
    const links = document.querySelectorAll(selector);
    console.log(`[EXTRACTOR] Sélecteur "${selector}" -> ${links.length} liens trouvés`);
    
    for (const link of links) {
      if (urls.length >= maxCount) break;
      
      const href = link.href;
      if (!href || href.startsWith('javascript:')) continue;
      
      // Vérifier si c'est un lien sponsorisé (parent contient des classes d'ads)
      const isAd = link.closest('[data-text-ad], .商ads, [aria-label*="Annonce"], [data-commercial-unit]');
      if (isAd) {
        console.log('[EXTRACTOR] Lien ignoré (ad):', href);
        continue;
      }
      
      // Vérifier patterns d'exclusion
      const shouldExclude = excludePatterns.some(pattern => pattern.test(href));
      if (shouldExclude) {
        console.log('[EXTRACTOR] Lien ignoré (pattern exclus):', href);
        continue;
      }
      
      // Nettoyer l'URL (enlever les tracking params Google)
      let cleanUrl = href;
      try {
        const urlObj = new URL(href);
        // Enlever les paramètres de tracking Google
        ['ved', 'usg', 'sa', 'opi'].forEach(param => urlObj.searchParams.delete(param));
        cleanUrl = urlObj.toString();
      } catch (e) {
        console.log('[EXTRACTOR] Erreur nettoyage URL:', e);
      }
      
      // Éviter les doublons de domaine (optionnel, peut être désactivé)
      const domain = new URL(cleanUrl).hostname;
      if (seenDomains.has(domain)) {
        console.log('[EXTRACTOR] Domaine déjà présent:', domain);
        continue;
      }
      
      seenDomains.add(domain);
      urls.push(cleanUrl);
      console.log('[EXTRACTOR] URL ajoutée:', cleanUrl);
    }
  }
  
  console.log('[EXTRACTOR] Total URLs extraites:', urls.length);
  return urls.slice(0, maxCount);
}

/**
 * Attendre le chargement complet d'un tab
 * @param {number} tabId - ID du tab
 * @returns {Promise<void>}
 */
async function waitForTabLoad(tabId) {
  const maxAttempts = 60;
  let attempts = 0;
  
  while (attempts < maxAttempts) {
    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId },
        function: () => ({
          readyState: document.readyState,
          hasBody: !!document.body,
          title: document.title
        })
      });
      
      const status = result[0].result;
      if (status.readyState === 'complete' && status.hasBody) {
        return;
      }
    } catch (e) {
      // Tab pas encore prêt
    }
    
    await new Promise(r => setTimeout(r, 500));
    attempts++;
  }
  
  throw new Error('Timeout: la page de recherche n\'a pas pu être chargée');
}

/**
 * Optimiser la requête de recherche avec opérateurs Google (optionnel)
 * @param {string} query - Requête originale
 * @returns {string} Requête optimisée
 */
export function optimizeSearchQuery(query) {
  // Exemples d'optimisations possibles :
  // - Ajouter -site:youtube.com pour exclure YouTube
  // - Ajouter des guillemets pour recherche exacte
  // - Ajouter intitle: ou inurl: selon le contexte
  
  // Pour l'instant, retour simple de la query
  // Peut être étendu selon les besoins
  return query.trim();
}
```

### 3. INTÉGRATION DANS L'UI POPUP
**Fichier** : index.js

**Ajouter les imports** :
```javascript
import { searchGoogleAndExtractUrls, optimizeSearchQuery } from '../services/googleSearch.js';
```

**Ajouter les éléments DOM** (dans `document.addEventListener('DOMContentLoaded')`) :
```javascript
const researchQuery = document.getElementById('research-query');
const researchCount = document.getElementById('research-count');
const startResearchBtn = document.getElementById('start-research-btn');
const researchProgress = document.getElementById('research-progress');
const researchProgressText = document.getElementById('research-progress-text');
const researchProgressFill = document.getElementById('research-progress-fill');
const researchProgressDetails = document.getElementById('research-progress-details');
```

**Ajouter au pack `elements`** :
```javascript
const elements = {
  // ... existant
  researchQuery, researchCount, startResearchBtn, researchProgress,
  researchProgressText, researchProgressFill, researchProgressDetails
};
```

**Nouvelle fonction de recherche automatique** :
```javascript
async function startResearchMode() {
  const query = researchQuery?.value.trim();
  if (!query) {
    alert('Veuillez saisir une requête de recherche.');
    return;
  }
  
  const count = parseInt(researchCount?.value || '5');
  
  console.log(`[RESEARCH MODE] Démarrage: "${query}", ${count} résultats`);
  
  // Désactiver le bouton
  startResearchBtn.disabled = true;
  startResearchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Recherche...';
  
  // Afficher la barre de progression
  researchProgress.style.display = 'block';
  updateResearchProgress(0, 'Recherche Google en cours...', '');
  
  try {
    // Étape 1 : Recherche Google
    updateResearchProgress(10, 'Ouverture de Google...', 'Préparation');
    
    const optimizedQuery = optimizeSearchQuery(query);
    const extractedUrls = await searchGoogleAndExtractUrls(optimizedQuery, count);
    
    if (!extractedUrls || extractedUrls.length === 0) {
      throw new Error('Aucun résultat trouvé pour cette recherche');
    }
    
    updateResearchProgress(30, `${extractedUrls.length} URLs trouvées`, 'Préparation du scraping');
    console.log('[RESEARCH MODE] URLs extraites:', extractedUrls);
    
    // Étape 2 : Ajouter les URLs à la liste existante
    // Effacer les URLs existantes si souhaité, ou les ajouter
    // Pour simplicité, on remplace
    urls = [...extractedUrls];
    scrapedData = []; // Reset des données scrapées
    updateUrlList();
    updateUrlMappings();
    updateScrapedContentPreview();
    saveState();
    
    updateResearchProgress(40, 'URLs ajoutées', `${urls.length} URLs à scraper`);
    
    // Étape 3 : Scraper automatiquement toutes les URLs
    updateResearchProgress(50, 'Scraping en cours...', `0/${urls.length} URLs`);
    
    isScrapingInProgress = true;
    scrapingCancelled = false;
    
    scrapedData = await pageScraper.scrapeUrls(urls, (progress, currentUrl, index) => {
      if (scrapingCancelled) {
        throw new Error('SCRAPING_CANCELLED');
      }
      
      // Progression : 50-90% pour le scraping
      const overallProgress = 50 + ((index + 1) / urls.length) * 40;
      const status = progress < 100 
        ? `Scraping: ${currentUrl.substring(0, 40)}...` 
        : `URL ${index + 1}/${urls.length} terminée`;
      
      updateResearchProgress(overallProgress, status, `${index + 1}/${urls.length} URLs`);
    });
    
    // Étape 4 : Finalisation
    updateResearchProgress(95, 'Finalisation...', 'Mise à jour des données');
    updateUrlMappings();
    updateScrapedContentPreview();
    updateCharCounter();
    updateUrlList();
    saveState();
    
    updateResearchProgress(100, 'Recherche terminée !', `${urls.length} URLs scrapées`);
    
    // Masquer la barre après 2 secondes
    setTimeout(() => {
      researchProgress.style.display = 'none';
    }, 2000);
    
    // Réinitialiser le champ de recherche
    if (researchQuery) researchQuery.value = '';
    
  } catch (error) {
    console.error('[RESEARCH MODE] Erreur:', error);
    updateResearchProgress(100, 'Erreur', error.message);
    setTimeout(() => researchProgress.style.display = 'none', 3000);
    alert(`Erreur lors de la recherche: ${error.message}`);
  } finally {
    startResearchBtn.disabled = false;
    startResearchBtn.innerHTML = '<i class="fas fa-search"></i> Rechercher & Scraper';
    isScrapingInProgress = false;
  }
}

function updateResearchProgress(percent, text, details) {
  if (researchProgressFill) {
    researchProgressFill.style.width = `${percent}%`;
  }
  if (researchProgressText) {
    researchProgressText.textContent = text;
  }
  if (researchProgressDetails) {
    researchProgressDetails.textContent = details;
  }
}
```

**Ajouter le listener du bouton** (dans `wireEvents` ou directement après) :
```javascript
if (startResearchBtn) {
  startResearchBtn.addEventListener('click', startResearchMode);
}
```

**Ajouter aux fonctions exposées** :
```javascript
const fns = {
  // ... existant
  startResearchMode
};
```

### 4. STYLES CSS
**Fichier** : styles.css

```css
/* Research Mode Styles */
.research-input-container {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.research-query-field {
    width: 100%;
    padding: 10px 12px;
    border: 1px solid var(--border-color);
    border-radius: var(--border-radius);
    background-color: var(--bg-tertiary);
    color: var(--text-color);
    font-size: 14px;
}

.research-config {
    display: flex;
    align-items: center;
    gap: 10px;
}

.research-config label {
    font-size: 13px;
    color: var(--text-secondary);
    white-space: nowrap;
}

.research-count-select {
    padding: 6px 10px;
    border: 1px solid var(--border-color);
    border-radius: var(--border-radius);
    background-color: var(--bg-tertiary);
    color: var(--text-color);
    font-size: 13px;
    cursor: pointer;
}

.research-btn {
    flex: 1;
    background-color: var(--accent-color);
    color: white;
    border: none;
    padding: 10px 16px;
    border-radius: var(--border-radius);
    cursor: pointer;
    font-size: 14px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all var(--transition-duration);
}

.research-btn:hover {
    background-color: var(--accent-hover);
    transform: translateY(-1px);
}

.research-btn:disabled {
    background-color: var(--text-secondary);
    cursor: not-allowed;
    transform: none;
}

.research-help {
    margin-top: 8px;
    font-size: 12px;
    color: var(--text-secondary);
}

.research-progress {
    margin-top: 15px;
    padding: 12px;
    background-color: rgba(74, 144, 226, 0.1);
    border: 1px solid rgba(74, 144, 226, 0.3);
    border-radius: var(--border-radius);
}

.research-progress .progress-info {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.research-progress .progress-bar {
    width: 100%;
    height: 8px;
    background-color: rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    overflow: hidden;
}

.research-progress .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--accent-color), var(--primary-color));
    transition: width 0.3s ease;
}

.research-progress .progress-details {
    margin-top: 6px;
    font-size: 11px;
    color: var(--text-secondary);
}
```

### 5. GESTION DES ÉTATS ET PERSISTANCE
**Dans** state.js, s'assurer que la fonction `setExtensionState` sauvegarde bien `researchQuery` si on veut le persister :

```javascript
// Optionnel : persister la dernière requête de recherche
export async function setResearchQuery(query) {
  await chrome.storage.local.set({ lastResearchQuery: query });
}

export async function getResearchQuery() {
  const result = await chrome.storage.local.get(['lastResearchQuery']);
  return result.lastResearchQuery || '';
}
```

### 6. DOCUMENTATION UTILISATEUR
**Fichier** : tutorial.html

Ajouter une nouvelle section dans le sommaire et le contenu :

```html
<li><a href="#" class="toggle-section" data-section="research-mode">Mode Recherche</a></li>

<!-- ... -->

<div id="research-mode" class="tutorial-section">
  <h4>Mode Recherche</h4>
  <p>Le mode recherche permet d'automatiser la récupération et le scraping de sources pertinentes depuis Google.</p>
  <ol>
    <li>Saisissez votre requête de recherche (ex: "meilleurs frameworks JavaScript 2025")</li>
    <li>Choisissez le nombre de résultats à récupérer (3 à 10)</li>
    <li>Cliquez sur "Rechercher & Scraper"</li>
    <li>L'extension effectue automatiquement :
      <ul>
        <li>Recherche Google avec votre requête</li>
        <li>Extraction des X premiers résultats organiques (pas les ads)</li>
        <li>Scraping de chaque URL récupérée</li>
      </ul>
    </li>
    <li>Les URLs sont ajoutées et utilisables via [URL1], [URL2], etc.</li>
  </ol>
  <p><strong>Conseils :</strong></p>
  <ul>
    <li>Utilisez des requêtes précises pour obtenir de meilleurs résultats</li>
    <li>Limitez à 5-7 résultats pour un traitement rapide</li>
    <li>Combinez avec compression/résumé pour optimiser vos prompts</li>
    <li>Idéal pour fact-checking, recherche documentaire, veille</li>
  </ul>
</div>
```

**Fichier** : utils-reference.txt

Ajouter une section sur le Mode Recherche :

```
15. Mode Recherche automatique
- Recherchez automatiquement sur Google et scrappez les meilleurs resultats en un clic.
- Saisissez une requete, choisissez le nombre de resultats (3-10), cliquez sur "Rechercher & Scraper".
- L'extension extrait les URLs organiques (pas les ads), les scrappe automatiquement.
- Les contenus sont disponibles via [URL1], [URL2]... avec compression/resume possibles.
- Ideal pour : fact-checking multi-sources, recherche documentaire, veille rapide.
```

### 7. TESTS ET VALIDATION

**Tests manuels à effectuer** :
1. Recharger l'extension après implémentation
2. Aller sur page Utilisation
3. Saisir une requête simple (ex: "what is TypeScript")
4. Choisir 3 résultats
5. Cliquer sur "Rechercher & Scraper"
6. Vérifier :
   - Barre de progression s'affiche et avance
   - URLs sont ajoutées à la liste
   - Scraping se lance automatiquement
   - [URL1], [URL2], [URL3] sont disponibles dans le prompt
   - Compression/résumé fonctionnent sur les sources
7. Tester avec requête plus complexe et 5 résultats
8. Vérifier que les ads Google ne sont pas incluses
9. Tester avec AI différentes (ChatGPT, Gemini)

**Cas d'erreur à gérer** :
- Aucun résultat trouvé (Google bloqué ou requête sans réponse)
- Timeout sur recherche Google
- Erreur de scraping sur certaines URLs (déjà géré)
- Annulation en cours de traitement (bouton optionnel)

### 8. AMÉLIORATIONS FUTURES (OPTIONNELLES)

**Filtres avancés** :
- Checkbox "Exclure YouTube" (déjà dans extractOrganicLinks)
- Checkbox "Recherche exacte" (ajouter guillemets à la query)
- Sélecteur période (dernière semaine, mois, année via `&tbs=qdr:`)

**Opérateurs Google** :
- Bouton "Mode avancé" avec textarea pour opérateurs personnalisés
- Templates de requêtes (site:, inurl:, intitle:, etc.)

**Historique** :
- Sauvegarder les dernières recherches
- Bouton "Recharger dernière recherche"

**Déduplication intelligente** :
- Éviter plusieurs URLs du même domaine (déjà partiellement fait)
- Analyser similarité de contenu

## POINTS D'ATTENTION

1. **Sélecteurs Google** : Google change régulièrement ses classes CSS. Le code utilise plusieurs stratégies de sélection et logs détaillés pour faciliter le debug.

2. **Rate limiting** : Pas de problème côté extension (locale), mais Google peut détecter l'automatisation. Solution : délais entre actions (déjà dans scraping).

3. **CAPTCHA** : Si Google détecte trop de requêtes automatisées, il peut afficher un CAPTCHA. Dans ce cas, l'extraction échouera. User doit manuellement résoudre ou attendre.

4. **Permissions** : Les permissions actuelles (`tabs`, `scripting`, `http://*/*`, `https://*/*`) sont suffisantes.

5. **Performance** : Scraper 10 URLs peut prendre 20-30 secondes. La barre de progression est essentielle pour UX.

6. **Persistance** : Les URLs et contenus scrapés sont déjà persistés dans `extensionState`. Le mode recherche s'intègre naturellement.

## RÉSUMÉ DES FICHIERS À CRÉER/MODIFIER

**Nouveaux fichiers** :
- `js/services/googleSearch.js` (service extraction Google)

**Fichiers à modifier** :
- usage.html (nouvelle section UI)
- index.js (import service, fonction startResearchMode, listener)
- ui.js (si rendu spécifique nécessaire)
- styles.css (styles mode recherche)
- tutorial.html (documentation)
- utils-reference.txt (référence [UTILS])

**Pas de modification nécessaire** :
- manifest.json (permissions déjà suffisantes)
- core.js (utilisé tel quel)
- background.js (pas d'interaction)

## STRATÉGIE D'IMPLÉMENTATION SUGGÉRÉE

1. **Phase 1** : Créer `googleSearch.js` avec extraction de base (5 min)
2. **Phase 2** : Ajouter UI dans usage.html + styles CSS (10 min)
3. **Phase 3** : Intégrer dans index.js (fonction + listener) (10 min)
4. **Phase 4** : Tests manuels et ajustements sélecteurs (15 min)
5. **Phase 5** : Documentation (tutorial + utils-reference) (5 min)

**Total estimé** : 45 minutes pour implémentation complète et testée.

## EXEMPLE D'UTILISATION

```
User ouvre l'extension
→ Section "Mode Recherche"
→ Saisit "meilleurs VPN 2025"
→ Sélectionne "5 résultats"
→ Clique "Rechercher & Scraper"

Extension :
1. Ouvre Google en background avec requête
2. Extrait 5 URLs organiques (ex: techcrunch.com/vpn, wired.com/best-vpn...)
3. Ferme Google
4. Ajoute 5 URLs à la liste
5. Scrappe chaque URL avec barre progression
6. Affiche contenus scrapés

User :
→ Choisit prompt template ou crée nouveau
→ Ajoute [URL1] [URL2] [URL3] [URL4] [URL5] dans prompt
→ Optionnel : applique compression/résumé
→ Envoie à ChatGPT avec consigne "Compare ces 5 sources et recommande le meilleur VPN"
```

---

**Ce prompt est conçu pour être donné tel quel à GitHub Copilot Agent ou tout autre assistant IA. Il contient toutes les spécifications, le code de base, les intégrations nécessaires et les tests à effectuer.**
