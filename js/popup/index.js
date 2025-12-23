import { checkUrlPlaceholders as checkUrlPlaceholdersUtil, countCharactersWithoutScraping as countCharactersWithoutScrapingUtil } from './helpers.js';
import { createUI } from './ui.js';
import { wireEvents } from './events.js';
import * as popupState from './state.js';
import { compressTextByLevel, compressionSettings, autoSelectCompression } from '../services/compression.js';
import * as summarizationService from '../services/summarization.js';
import pageScraper from '../services/scraper/index.js';
import * as fileManager from '../services/fileManager.js';
import { searchGoogleAndExtractUrls, optimizeSearchQuery } from '../services/googleSearch.js';
// Summarization feature removed

document.addEventListener('DOMContentLoaded', async () => {
  // Page context flags
  const currentPage = window.location.pathname.split('/').pop().replace('.html', '') || 'usage';
  const isAddPromptPage = currentPage === 'add-prompt';
  const isEditPromptPage = currentPage === 'edit_prompt';

  // Grab DOM elements (guarded, some pages don't have all of them)
  const promptTypeSelect = document.getElementById('prompt-type');
  const existingPromptsDiv = document.getElementById('existing-prompts');
  const submitBtn = document.getElementById('submit-btn');
  const addPromptBtn = document.getElementById('add-prompt-btn');
  const savePromptBtn = document.getElementById('save-prompt-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const aiTypeSelect = document.getElementById('ai-type');
  const temporaryChatContainer = document.getElementById('temporary-chat-container');
  const temporaryChatCheckbox = document.getElementById('temporary-chat');
  const openNewTabContainer = document.getElementById('open-new-tab-container');
  const openNewTabCheckbox = document.getElementById('open-new-tab');
  const downloadPromptsBtn = document.getElementById('download-prompts-btn');
  const uploadPromptsBtn = document.getElementById('upload-prompts-btn');
  const uploadPromptsInput = document.getElementById('upload-prompts-input');
  const modelContainer = document.getElementById('model-container');
  const promptContentArea = document.getElementById('prompt-content');
  const charCounter = document.getElementById('char-counter');
  const toggleHelpBtn = document.getElementById('toggle-help-btn');
  const helpPanel = document.getElementById('help-panel');
  const sidebar = document.querySelector('.sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const content = document.querySelector('.content');
  const navLinks = document.querySelectorAll('.nav-link');
  const urlScrapingContainer = document.getElementById('url-scraping-container');
  const urlInput = document.getElementById('url-input');
  const addUrlBtn = document.getElementById('add-url-btn');
  const urlList = document.getElementById('url-list');
  const urlMappings = document.getElementById('url-mappings');
  const urlMappingList = document.getElementById('url-mapping-list');

  const urlActions = document.getElementById('url-actions');
  const scrapeUrlsBtn = document.getElementById('scrape-all-btn');
  const scrapedContentPreview = document.getElementById('scraped-content-preview');
  const scrapedContentList = document.getElementById('scraped-content-list');
  const clearScrapedBtn = document.getElementById('clear-scraped-btn');

  const progressContainer = document.getElementById('progress-container');
  const progressText = document.getElementById('progress-text');
  const progressFill = document.getElementById('progress-fill');
  const progressDetails = document.getElementById('progress-details');
  const cancelScrapingBtn = document.getElementById('cancel-scraping-btn');

  const urlReminder = document.getElementById('url-reminder');
  const urlCount = document.getElementById('url-count');
  const missingUrls = document.getElementById('missing-urls');

  // File upload elements
  const fileUploadContainer = document.getElementById('file-upload-container');
  const fileInput = document.getElementById('file-input');
  const addFileBtn = document.getElementById('add-file-btn');
  const fileList = document.getElementById('file-list');

  // Research mode elements
  const researchQuery = document.getElementById('research-query');
  const researchCount = document.getElementById('research-count');
  const startResearchBtn = document.getElementById('start-research-btn');
  const researchProgress = document.getElementById('research-progress');
  const researchProgressText = document.getElementById('research-progress-text');
  const researchProgressFill = document.getElementById('research-progress-fill');
  const researchProgressDetails = document.getElementById('research-progress-details');

  // In-memory state used by UI and events
  let scrapedData = [];
  let isScrapingInProgress = false;
  let urls = [];
  let scrapingCancelled = false;
  let currentScrapingUrl = null;
  let files = []; // Array to store uploaded file objects

  // Pack DOM elements for UI composition
  const elements = {
    promptTypeSelect, existingPromptsDiv, submitBtn, addPromptBtn, savePromptBtn,
    themeToggleBtn, aiTypeSelect, temporaryChatContainer, openNewTabContainer,
    openNewTabCheckbox, downloadPromptsBtn, uploadPromptsBtn, uploadPromptsInput,
    modelContainer, promptContentArea, charCounter, toggleHelpBtn, helpPanel,
    sidebar, sidebarToggle, content, navLinks, urlScrapingContainer, urlInput,
    addUrlBtn, urlList, urlMappings, urlMappingList, urlActions, scrapeUrlsBtn,
    scrapedContentPreview, scrapedContentList, clearScrapedBtn, progressContainer,
    progressText, progressFill, progressDetails, cancelScrapingBtn, urlReminder,
    urlCount, missingUrls,
    fileUploadContainer, fileInput, addFileBtn, fileList,
    researchQuery, researchCount, startResearchBtn, researchProgress,
    researchProgressText, researchProgressFill, researchProgressDetails
  };

  // Data bridge to keep references reactive
  const data = {
    get scrapedData() { return scrapedData; }, set scrapedData(v) { scrapedData = v; },
    get isScrapingInProgress() { return isScrapingInProgress; }, set isScrapingInProgress(v) { isScrapingInProgress = v; },
    get urls() { return urls; }, set urls(v) { urls = v; },
    get scrapingCancelled() { return scrapingCancelled; }, set scrapingCancelled(v) { scrapingCancelled = v; },
    get currentScrapingUrl() { return currentScrapingUrl; }, set currentScrapingUrl(v) { currentScrapingUrl = v; },
    get files() { return files; }, set files(v) { files = v; }
  };

  const ui = createUI({ elements, data });

  // Provide cancel scraping action callback for events
  function cancelScrapingAction() {
    if (isScrapingInProgress) {
      console.log("Abandon du scraping demandé par l'utilisateur");
      scrapingCancelled = true;
      ui.updateProgressBar(100, 'Abandon du scraping...', 'Comptage des caractères en cours...');
      setTimeout(() => {
        countCharactersWithoutScraping();
        ui.updateProgressBar(100, 'Terminé - Caractères comptés', '');
        setTimeout(() => {
          updateScrapedContentPreview(); // Mettre à jour l'affichage avant de masquer la barre
          ui.showProgressBar(false);
        }, 2000);
      }, 500);
    }
  }

  // Wire global events
  wireEvents({
    elements,
    ui,
    data,
    fns: { addUrl, removeUrl, editUrl, moveUrlUp, moveUrlDown, scrapeSingleUrl, addFiles, removeFile, saveState, savePromptFormState, cancelScrapingAction }
  });

  // Load and apply global preferences (theme and sidebar state)
  await loadGlobalPreferences();

  // URL list management -----------------------------------------------------
  function addUrl(url) {
    if (!url || !url.trim()) return;
    const trimmedUrl = url.trim();
    if (!urls.includes(trimmedUrl)) {
      urls.push(trimmedUrl);
  scrapedData = [];
  updateUrlMappings();
  updateUrlList();
  updateScrapedContentPreview();
  saveState();
    }
    if (urlInput) { urlInput.value = ''; urlInput.focus(); }
  }

  function removeUrl(index) {
    const removedUrl = urls[index];
    urls.splice(index, 1);
    
    // Supprimer uniquement les données scrapées correspondant à cette URL
    scrapedData = scrapedData.filter(item => item.url !== removedUrl);
    
    updateUrlMappings();
    updateUrlList();
    updateScrapedContentPreview();
    updateCharCounter();
    saveState();
  }

  // Expose small globals for compatibility (placeholder reminder hooks)
  window.addUrl = addUrl;
  window.removeUrl = removeUrl;

  function editUrl(index) {
    const urlItem = document.querySelector(`.url-item[data-index="${index}"]`);
    if (!urlItem) return;

    const urlLink = urlItem.querySelector('.url-item-link');
    const originalUrl = urls[index];

    const input = document.createElement('input');
    input.type = 'url';
    input.value = originalUrl;
    input.className = 'url-edit-input';
    input.style.width = '100%';
    input.style.padding = '4px 8px';
    input.style.border = '1px solid var(--border-color)';
    input.style.borderRadius = '4px';
    input.style.backgroundColor = 'var(--secondary-color)';
    input.style.color = 'var(--text-color)';

    urlLink.innerHTML = '';
    urlLink.appendChild(input);
    input.focus();
    input.select();

    const finishEdit = (save = false) => {
      const newUrl = input.value.trim();
      if (save && newUrl && newUrl !== originalUrl && !urls.includes(newUrl)) {
        urls[index] = newUrl;
        const scrapedIndex = scrapedData.findIndex(d => d.url === originalUrl);
        if (scrapedIndex !== -1) scrapedData[scrapedIndex].url = newUrl;
        updateUrlMappings();
        updateScrapedContentPreview();
        updateCharCounter();
        saveState();
      }
      updateUrlList();
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finishEdit(true);
      else if (e.key === 'Escape') finishEdit(false);
    });
    input.addEventListener('blur', () => finishEdit(true));
  }

  function moveUrlUp(index) {
    if (index <= 0) return;
    [urls[index], urls[index - 1]] = [urls[index - 1], urls[index]];
    const url1 = urls[index], url2 = urls[index - 1];
    const d1 = scrapedData.find(d => d.url === url1);
    const d2 = scrapedData.find(d => d.url === url2);
    if (d1) d1.url = url1; if (d2) d2.url = url2;
    updateUrlMappings(); updateUrlList(); updateScrapedContentPreview(); updateCharCounter(); saveState();
  }

  function moveUrlDown(index) {
    if (index >= urls.length - 1) return;
    [urls[index], urls[index + 1]] = [urls[index + 1], urls[index]];
    const url1 = urls[index], url2 = urls[index + 1];
    const d1 = scrapedData.find(d => d.url === url1);
    const d2 = scrapedData.find(d => d.url === url2);
    if (d1) d1.url = url1; if (d2) d2.url = url2;
    updateUrlMappings(); updateUrlList(); updateScrapedContentPreview(); updateCharCounter(); saveState();
  }

  // Scrape a single URL
  async function scrapeSingleUrl(url, index) {
    if (isScrapingInProgress) { alert('Un scraping est déjà en cours. Veuillez attendre la fin.'); return; }
    console.log(`Scraping URL individuelle: ${url}`);
    currentScrapingUrl = url; isScrapingInProgress = true; updateUrlList();
    try {
      scrapedData = scrapedData.filter(d => d.url !== url);
      const result = await pageScraper.scrapeUrls([url], (progress, currentUrl, idx) => {
        console.log(`Progression scraping ${currentUrl}: ${progress}%`);
      });
  if (result && result.length > 0) { scrapedData.push(result[0]); }
  updateUrlMappings(); updateScrapedContentPreview(); updateCharCounter(); saveState();
    } catch (error) {
      console.error(`Erreur lors du scraping individuel de ${url}:`, error);
      scrapedData.push({ url, title: 'Erreur de chargement', content: `Erreur lors du scraping: ${error.message}`, length: 0, error: error.message || true });
      updateUrlMappings(); updateScrapedContentPreview(); updateCharCounter();
      alert(`Erreur lors du scraping de l'URL: ${error.message}`);
    } finally {
      currentScrapingUrl = null; isScrapingInProgress = false; updateUrlList();
    }
  }

  function updateUrlList() {
    const callbacks = { removeUrl, editUrl, moveUrlUp, moveUrlDown, scrapeSingleUrl };
    ui.updateUrlList(callbacks);
    if (urlActions) urlActions.style.display = urls.length > 0 ? 'block' : 'none';
  }

  // File management -----------------------------------------------------
  async function addFiles(fileInputElement) {
    if (!fileInputElement || !fileInputElement.files || fileInputElement.files.length === 0) return;

    const filesToAdd = Array.from(fileInputElement.files);
    
    for (const file of filesToAdd) {
      try {
        const fileObject = await fileManager.createFileObject(file);
        files.push(fileObject);
        console.log(`Fichier ajouté: ${fileObject.name} (${fileObject.length} caractères)`);
      } catch (error) {
        console.error(`Erreur lors de l'ajout du fichier ${file.name}:`, error);
        alert(`Erreur avec ${file.name}: ${error.message}`);
      }
    }

    // Reset file input
    fileInputElement.value = '';
    
    updateFileList();
    updateCharCounter();
    saveState();
  }

  function removeFile(index) {
    if (index < 0 || index >= files.length) return;
    const fileName = files[index].name;
    files.splice(index, 1);
    console.log(`Fichier supprimé: ${fileName}`);
    updateFileList();
    updateCharCounter();
    saveState();
  }

  function updateFileList() {
    const callbacks = { removeFile };
    ui.updateFileList(callbacks);
  }

  // Restore and persist state ----------------------------------------------
  function restoreState() {
    chrome.storage.local.get(['extensionState'], (result) => {
      const state = result.extensionState || {};
      if (state.urls && Array.isArray(state.urls)) { urls = state.urls; }
      if (state.files && Array.isArray(state.files)) { files = state.files; }
      if (state.scrapedData) { 
        scrapedData = state.scrapedData; 
      }
      
      // Mettre à jour l'affichage avec les données restaurées
      updateUrlList();
      updateFileList();
      updateUrlMappings(); 
      updateScrapedContentPreview(); 
      updateCharCounter();
      
      // Assurer que la progress bar est masquée au démarrage
      ui.showProgressBar(false);
      
      if (state.aiType && aiTypeSelect) { aiTypeSelect.value = state.aiType; aiTypeSelect.dispatchEvent(new Event('change')); }
      if (state.promptType && promptTypeSelect) { promptTypeSelect.value = state.promptType; promptTypeSelect.dispatchEvent(new Event('change')); }

      // Use a more reliable approach for DOM restoration
      const restoreDOMState = () => {
        if (state.promptContent && promptContentArea) promptContentArea.value = state.promptContent;
        if (state.formState) {
          if (openNewTabCheckbox && typeof state.formState.openNewTab === 'boolean') openNewTabCheckbox.checked = state.formState.openNewTab;
          if (temporaryChatCheckbox && typeof state.formState.temporaryChat === 'boolean') temporaryChatCheckbox.checked = state.formState.temporaryChat;
          if (urlInput && state.formState.urlInput) urlInput.value = state.formState.urlInput;
          if (state.formState.theme) document.body.classList.toggle('light-theme', state.formState.theme === 'light');
          // Note: sidebar state is now managed by global preferences in loadGlobalPreferences()
          // Removed: sidebar.classList.toggle('collapsed', state.formState.sidebarCollapsed);
        }
        if (state.elementValues) { Object.keys(state.elementValues).forEach(n => { const el = document.getElementById(`element${n}`); if (el) el.value = state.elementValues[n]; }); }
        if (state.paramValues) { Object.keys(state.paramValues).forEach(name => { const el = document.getElementById(`ph_${name}`); if (el) el.value = state.paramValues[name]; }); }
        updateCharCounter();
        addDynamicElementListeners();

        // Summarization feature removed: no initialization or event listeners
      };

      // Try to restore immediately, then retry if elements aren't ready
      if (document.readyState === 'complete') {
        restoreDOMState();
      } else {
        // Fallback: wait for DOM to be ready
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', restoreDOMState);
        } else {
          // DOM is already loaded but maybe elements aren't ready, use setTimeout
          setTimeout(restoreDOMState, 100);
        }
      }
    });
  }

  async function saveState() {
    const elementValues = {};
    document.querySelectorAll('[id^="element"]').forEach(input => {
      const number = input.id.replace('element', '');
      elementValues[number] = input.value || '';
    });
    const paramValues = {};
    document.querySelectorAll('[id^="ph_"]').forEach(input => {
      const name = input.id.replace('ph_', '');
      paramValues[name] = input.value || '';
    });
    const isLightTheme = document.body.classList.contains('light-theme');
    const theme = isLightTheme ? 'light' : 'dark';
    const isSidebarCollapsed = sidebar?.classList.contains('collapsed') || false;
    const formState = {
      openNewTab: openNewTabCheckbox?.checked || false,
      temporaryChat: temporaryChatCheckbox?.checked || false,
      urlInput: urlInput?.value || '',
      theme,
      sidebarCollapsed: isSidebarCollapsed,
      currentPage
    };
    const state = {
      urls,
      files,
      scrapedData: scrapedData.map(item => ({
        ...item,
        selectedStage: item.selectedStage || 'RAW'
      })),
      aiType: aiTypeSelect?.value || '',
      promptType: promptTypeSelect?.value || '',
      promptContent: promptContentArea?.value || '',
      elementValues,
      paramValues,
      formState,
      timestamp: Date.now()
    };
    await popupState.setExtensionState(state);
    await popupState.setTheme(theme);
  }

  async function savePromptFormState() {
    if (currentPage === 'add-prompt') {
      const formState = {
        newPromptId: document.getElementById('new-prompt-id')?.value || '',
        newPromptLabel: document.getElementById('new-prompt-label')?.value || '',
        newPromptModel: document.getElementById('new-prompt-model')?.value || '',
        timestamp: Date.now()
      };
      await popupState.setAddPromptFormState(formState);
    } else if (currentPage === 'edit_prompt') {
      const formState = {
        editPromptId: document.getElementById('edit-prompt-id')?.value || '',
        editPromptLabel: document.getElementById('edit-prompt-label')?.value || '',
        editPromptModel: document.getElementById('edit-prompt-model')?.value || '',
        timestamp: Date.now()
      };
      await popupState.setEditPromptFormState(formState);
    }
  }

  async function restorePromptFormState() {
    if (isAddPromptPage) {
      const state = await popupState.getAddPromptFormState();
      if (state) {
        const idField = document.getElementById('new-prompt-id');
        const labelField = document.getElementById('new-prompt-label');
        const modelField = document.getElementById('new-prompt-model');
        if (idField) idField.value = state.newPromptId || '';
        if (labelField) labelField.value = state.newPromptLabel || '';
        if (modelField) modelField.value = state.newPromptModel || '';
      }
    } else if (isEditPromptPage) {
      const state = await popupState.getEditPromptFormState();
      if (state) {
        const labelField = document.getElementById('edit-prompt-label');
        const modelField = document.getElementById('edit-prompt-model');
        if (labelField) labelField.value = state.editPromptLabel || '';
        if (modelField) modelField.value = state.editPromptModel || '';
      }
    }
  }

  // Dynamic inputs should save changes
  function addDynamicElementListeners() {
    document.querySelectorAll('[id^="element"]').forEach(input => {
      if (!input.hasAttribute('data-listener-added')) {
        input.addEventListener('input', saveState);
        input.setAttribute('data-listener-added', 'true');
      }
    });
    document.querySelectorAll('[id^="ph_"]').forEach(input => {
      if (!input.hasAttribute('data-listener-added')) {
        input.addEventListener('input', saveState);
        input.setAttribute('data-listener-added', 'true');
      }
    });
  }

  // Add event listener for temporary chat checkbox
  if (temporaryChatCheckbox) {
    temporaryChatCheckbox.addEventListener('change', saveState);
  }

  // Add event listener for prompt content area to update character counter dynamically
  if (promptContentArea) {
    promptContentArea.addEventListener('input', () => ui.updateCharCounter());
  }

  // Placeholder reminder on URL changes via wrappers below
  const originalAddUrl = window.addUrl;
  window.addUrl = function(url) { originalAddUrl(url); setTimeout(checkUrlPlaceholders, 100); };
  const originalRemoveUrl = window.removeUrl;
  window.removeUrl = function(index) { originalRemoveUrl(index); setTimeout(checkUrlPlaceholders, 100); };

  // Prompt model utilities and dynamic fields rendering ---------------------
  const toModelString = (p) => String(p.model || p.description || '');
  const extractPlaceholders = (modelStr) => {
    const square = modelStr.match(/\[élément\d*\]/gi) || [];
    const mustaches = [...modelStr.matchAll(/\{\{\s*([a-zA-Z0-9_À-ÿ-]+)\s*\}\}/g)].map(m => m[0]);
    return { square, mustaches };
  };

  if (promptTypeSelect) {
    promptTypeSelect.addEventListener('change', () => {
      const promptType = promptTypeSelect.value;
      chrome.storage.local.get(['prompts'], (result) => {
        const prompts = result.prompts || [];
        const selectedPrompt = prompts.find(prompt => prompt.id === promptType);
        if (selectedPrompt && modelContainer) {
          const modelStr = toModelString(selectedPrompt);
          const { square, mustaches } = extractPlaceholders(modelStr);
          const elementCount = square.length;
          modelContainer.innerHTML = '';
          for (let i = 0; i < elementCount; i++) {
            const elementNumber = i + 1;
            const elementLabel = document.createElement('label');
            elementLabel.textContent = `Élément ${elementNumber} :`;
            const elementInput = document.createElement('textarea');
            elementInput.id = `element${elementNumber}`;
            elementInput.rows = 4;
            elementInput.cols = 40;
            elementInput.placeholder = `Entrez l'élément ${elementNumber} ici...`;
            elementInput.addEventListener('input', () => { updateCharCounter(); saveState(); });
            modelContainer.appendChild(elementLabel);
            modelContainer.appendChild(elementInput);
          }
          mustaches.forEach((ph) => {
            const name = ph.replace(/\{\{|\}\}/g, '').trim();
            const label = document.createElement('label');
            label.textContent = `Paramètre "${name}" :`;
            const input = document.createElement('textarea');
            input.id = `ph_${name}`;
            input.rows = 3;
            input.placeholder = `Entrez la valeur pour ${name}`;
            input.addEventListener('input', () => { updateCharCounter(); saveState(); });
            modelContainer.appendChild(label);
            modelContainer.appendChild(input);
          });
          if (promptContentArea) { promptContentArea.value = modelStr; updateCharCounter(); saveState(); }
          // Ensure dynamic listeners exist for persistence
          addDynamicElementListeners();
        } else {
          if (modelContainer) modelContainer.innerHTML = '';
          if (promptContentArea) { promptContentArea.value = ''; updateCharCounter(); saveState(); }
        }
      });
    });
  }

  // Research mode ---------------------------------------------------------
  function updateResearchProgress(percent, text, details = '') {
    if (!researchProgress || !researchProgressText || !researchProgressFill || !researchProgressDetails) return;
    researchProgressText.textContent = text;
    researchProgressFill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
    researchProgressDetails.textContent = details;
  }

  async function startResearchMode() {
    const query = researchQuery?.value?.trim();
    if (!query) {
      alert('Veuillez entrer une requête de recherche');
      return;
    }

    const count = parseInt(researchCount?.value || '5', 10);
    if (count < 1 || count > 10) {
      alert('Le nombre de résultats doit être entre 1 et 10');
      return;
    }

    // Disable button and show progress
    if (startResearchBtn) {
      startResearchBtn.disabled = true;
      startResearchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Recherche...';
    }
    if (researchProgress) {
      researchProgress.style.display = 'block';
    }

    try {
      // Phase 1: Google Search
      updateResearchProgress(10, 'Recherche Google...', `Recherche de "${query}"`);
      await new Promise(r => setTimeout(r, 300));

      const foundUrls = await searchGoogleAndExtractUrls(query, count);
      
      if (!foundUrls || foundUrls.length === 0) {
        updateResearchProgress(100, 'Aucun résultat trouvé', 'Essayez une autre requête');
        setTimeout(() => {
          if (researchProgress) researchProgress.style.display = 'none';
        }, 3000);
        return;
      }

      updateResearchProgress(25, `${foundUrls.length} résultats trouvés`, 'Ajout aux URLs...');
      await new Promise(r => setTimeout(r, 200));

      // Phase 2: Add URLs to the list
      const addedCount = foundUrls.filter(url => {
        if (!urls.includes(url)) {
          urls.push(url);
          return true;
        }
        return false;
      }).length;

      updateUrlList();
      updateUrlMappings();
      updateCharCounter();
      checkUrlPlaceholders();
      saveState();

      updateResearchProgress(40, `${addedCount} URLs ajoutées`, 'Préparation du scraping...');
      await new Promise(r => setTimeout(r, 300));

      // Phase 3: Automatic scraping
      if (addedCount === 0) {
        updateResearchProgress(100, 'Toutes les URLs existent déjà', 'Aucun scraping nécessaire');
        setTimeout(() => {
          if (researchProgress) researchProgress.style.display = 'none';
        }, 3000);
        return;
      }

      updateResearchProgress(50, 'Scraping automatique...', `0/${addedCount} URLs scrapées`);
      
      scrapingCancelled = false;
      isScrapingInProgress = true;

      const newUrls = foundUrls.filter(url => urls.includes(url));
      const scrapedResults = await pageScraper.scrapeUrls(newUrls, (progress, currentUrl, index) => {
        if (scrapingCancelled) {
          throw new Error('SCRAPING_CANCELLED');
        }
        const overallProgress = 50 + (progress * 0.4);
        const status = progress < 100 
          ? `Scraping: ${currentUrl.substring(0, 40)}...` 
          : `URL ${index + 1}/${newUrls.length} terminée`;
        updateResearchProgress(overallProgress, 'Scraping en cours...', `${index + 1}/${newUrls.length} URLs scrapées`);
      });

      if (scrapingCancelled) {
        updateResearchProgress(100, 'Scraping annulé', 'Opération interrompue');
        setTimeout(() => {
          if (researchProgress) researchProgress.style.display = 'none';
        }, 2000);
        return;
      }

      // Merge scraped data
      scrapedResults.forEach(newItem => {
        const existingIndex = scrapedData.findIndex(item => item.url === newItem.url);
        if (existingIndex === -1) {
          scrapedData.push(newItem);
        } else {
          scrapedData[existingIndex] = { ...scrapedData[existingIndex], ...newItem };
        }
      });

      updateResearchProgress(95, 'Finalisation...', 'Mise à jour de l\'interface');
      updateUrlMappings();
      updateUrlList(); // Mise à jour visuelle (marquer en vert)
      updateScrapedContentPreview();
      updateCharCounter();
      saveState();

      updateResearchProgress(100, 'Recherche terminée !', `${addedCount} URLs scrapées avec succès`);
      
      // Clear input
      if (researchQuery) researchQuery.value = '';

      // Hide progress after delay
      setTimeout(() => {
        if (researchProgress) researchProgress.style.display = 'none';
      }, 3000);

    } catch (error) {
      console.error('Erreur mode recherche:', error);
      updateResearchProgress(100, 'Erreur', error.message || 'Une erreur est survenue');
      setTimeout(() => {
        if (researchProgress) researchProgress.style.display = 'none';
      }, 3000);
    } finally {
      isScrapingInProgress = false;
      if (startResearchBtn) {
        startResearchBtn.disabled = false;
        startResearchBtn.innerHTML = '<i class="fas fa-search"></i> Lancer la recherche';
      }
    }
  }

  // Attach research mode event
  if (startResearchBtn) {
    startResearchBtn.addEventListener('click', startResearchMode);
  }

  // Scrape-all flow ---------------------------------------------------------
  if (scrapeUrlsBtn) {
    scrapeUrlsBtn.addEventListener('click', async () => {
      if (urls.length === 0) { alert("Veuillez d'abord ajouter des URLs à scraper."); return; }
      console.log(`Scraping ${urls.length} URLs...`);
      scrapeUrlsBtn.disabled = true;
      scrapeUrlsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Scraping...';
      scrapingCancelled = false; isScrapingInProgress = true; ui.showProgressBar(true); ui.updateProgressBar(0, 'Préparation du scraping...', `0/${urls.length} URLs traitées`);
      try {
        ui.updateProgressBar(10, 'Initialisation...', 'Préparation des URLs');
        await new Promise(r => setTimeout(r, 200));
        if (scrapingCancelled) return;
        ui.updateProgressBar(20, 'Scraping en cours...', `0/${urls.length} URLs`);
        scrapedData = await pageScraper.scrapeUrls(urls, (progress, currentUrl, index) => {
          if (scrapingCancelled) { throw new Error('SCRAPING_CANCELLED'); }
          const overall = 20 + (progress * 0.6);
          const status = progress < 100 ? `Scraping: ${currentUrl.substring(0, 30)}...` : `URL ${index + 1}/${urls.length} terminée`;
          ui.updateProgressBar(overall, status, `${index + 1}/${urls.length} URLs`);
        });
        if (scrapingCancelled) return;
  ui.updateProgressBar(85, 'Finalisation...', 'Mise à jour des données');
  updateUrlMappings(); updateScrapedContentPreview(); updateCharCounter(); updateUrlList();
        ui.updateProgressBar(100, 'Scraping terminé !', `${urls.length}/${urls.length} URLs traitées`);
        saveState();
        setTimeout(() => { ui.showProgressBar(false); isScrapingInProgress = false; }, 1500);
      } catch (error) {
        if (error.message === 'SCRAPING_CANCELLED') { console.log('Scraping annulé par l\'utilisateur'); return; }
        console.error('Erreur lors du scraping:', error);
        ui.updateProgressBar(100, 'Erreur lors du scraping', error.message);
        updateScrapedContentPreview(); // Mettre à jour l'affichage avant de masquer la barre
        setTimeout(() => ui.showProgressBar(false), 3000);
        alert(`Erreur lors du scraping: ${error.message}`);
      } finally {
        scrapeUrlsBtn.disabled = false;
        scrapeUrlsBtn.innerHTML = '<i class="fas fa-spider"></i> Scraper tout';
        isScrapingInProgress = false;
      }
    });
  }

  // Clear all scraped content
  if (clearScrapedBtn) {
    clearScrapedBtn.addEventListener('click', () => {
      if (confirm('Êtes-vous sûr de vouloir effacer tout le contenu scrapé ?')) {
        scrapedData = [];
        updateUrlMappings();
        updateScrapedContentPreview();
        updateCharCounter();
        updateUrlList();
        saveState();
      }
    });
  }

  // Check placeholders based on current URLs and prompt text
  function checkUrlPlaceholders() {
    checkUrlPlaceholdersUtil({ urlReminder, promptContentArea, urlCountEl: urlCount, missingUrlsEl: missingUrls, urls });
  }

  // Count characters without scraping
  function countCharactersWithoutScraping() {
    const fakeData = countCharactersWithoutScrapingUtil(urls);
    scrapedData = fakeData;
    updateUrlMappings();
    updateCharCounter();
    return fakeData;
  }

  // Summarization feature removed: no completion handler

  // Compression functions ---------------------------------------------------
  async function applyCompression(url, level) {
    const item = scrapedData.find(d => d.url === url);
    if (!item || item.error) return;

    // Store original content if not already stored
    if (!item.originalContent || !item.originalLength) {
      item.originalContent = item.content;
      item.originalLength = item.content.length;
    }

    // Apply compression
    if (level === 'NONE') {
      item.content = item.originalContent;
      item.length = item.originalLength;
      item.compressionLevel = 'NONE';
    } else {
      const compressed = compressTextByLevel(item.originalContent, level);
      item.content = compressed;
      item.length = compressed.length;
      item.compressionLevel = level;
    }

    // Save compression settings
    const settings = await popupState.getCompressionSettings();
    settings.perUrlSettings[url] = level;
    await popupState.setCompressionSettings(settings);

    // Update UI
    updateScrapedContentPreview();
    updateCharCounter();
    saveState();
  }

  async function applyCompressionToAll(level) {
    for (const item of scrapedData) {
      if (item.error) continue;

      // Store original content if not already stored
      if (!item.originalContent || !item.originalLength) {
        item.originalContent = item.content;
        item.originalLength = item.content.length;
      }

      // Apply compression
      if (level === 'NONE') {
        item.content = item.originalContent;
        item.length = item.originalLength;
        item.compressionLevel = 'NONE';
      } else {
        const compressed = compressTextByLevel(item.originalContent, level);
        item.content = compressed;
        item.length = compressed.length;
        item.compressionLevel = level;
      }
    }

    // Save compression settings
    const settings = await popupState.getCompressionSettings();
    settings.globalMode = level;
    await popupState.setCompressionSettings(settings);

    // Update UI
    updateScrapedContentPreview();
    updateCharCounter();
    saveState();
  }

  // Summarization functions -------------------------------------------------
  async function summarizeUrl(url, promptId = null) {
    const index = scrapedData.findIndex(item => item.url === url);
    if (index === -1) return;

    const item = scrapedData[index];
    if (item.error) return;

    try {
      // Get summarization settings
      const settings = await popupState.getSummarizationSettings();
      const promptIdToUse = promptId || settings.defaultPrompt;

      // Get the actual prompt template
      const prompts = await summarizationService.getSummaryPrompts();
      const selectedPrompt = prompts.find(p => p.id === promptIdToUse);

      // Generate summary
      const summary = await summarizationService.summarizeText(item.content, selectedPrompt);

      // Store summary
      item.summary = summary;
      item.summaryPrompt = promptIdToUse;

      // Update UI
      updateScrapedContentPreview();
      saveState();

    } catch (error) {
      console.error('Erreur lors de la génération du résumé:', error);
      // Error will be shown when UI is updated
      updateScrapedContentPreview();
    }
  }

  async function summarizeAll(promptId = null) {
    const validItems = scrapedData.filter(item => !item.error);
    if (validItems.length === 0) return;

    console.log('=== SUMMARIZE ALL DEBUG ===');
    console.log('Valid items count:', validItems.length);
    console.log('First item content length:', validItems[0]?.content?.length);
    console.log('First item content preview:', validItems[0]?.content?.substring(0, 100));

    try {
      // Get summarization settings
      const settings = await popupState.getSummarizationSettings();
      const promptIdToUse = promptId || settings.defaultPrompt;

      console.log('Prompt ID to use:', promptIdToUse);

      // Get the actual prompt template
      const prompts = await summarizationService.getSummaryPrompts();
      console.log('Available prompts:', prompts);
      
      const selectedPrompt = prompts.find(p => p.id === promptIdToUse);

      console.log('Selected prompt:', selectedPrompt);
      console.log('===========================');

      // Show progress
      let completed = 0;
      const total = validItems.length;

      // Update progress function
      const updateProgress = (current, total) => {
        const progressElement = document.getElementById('summary-progress');
        if (progressElement) {
          progressElement.textContent = `Génération des résumés: ${current}/${total}`;
        }
      };

      updateProgress(0, total);

      // Process in batches to avoid overwhelming the API
      const batchSize = 3;
      for (let i = 0; i < validItems.length; i += batchSize) {
        const batch = validItems.slice(i, i + batchSize);
        const batchPromises = batch.map(async (item) => {
          try {
            const summary = await summarizationService.summarizeText(item.content, selectedPrompt);
            item.summary = summary;
            item.summaryPrompt = promptIdToUse;
            completed++;
            updateProgress(completed, total);
            return true;
          } catch (error) {
            console.error('Erreur lors du résumé par lot:', error);
            completed++;
            updateProgress(completed, total);
            return false;
          }
        });

        await Promise.all(batchPromises);

        // Small delay between batches
        if (i + batchSize < validItems.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      // Clear progress
      const progressElement = document.getElementById('summary-progress');
      if (progressElement) {
        progressElement.textContent = '';
      }

      // Update UI
      updateScrapedContentPreview();
      saveState();

    } catch (error) {
      console.error('Erreur lors de la génération des résumés par lot:', error);
      const progressElement = document.getElementById('summary-progress');
      if (progressElement) {
        progressElement.textContent = 'Erreur lors de la génération des résumés';
      }
    }
  }

  function clearAllSummaries() {
    scrapedData.forEach(item => {
      delete item.summary;
      delete item.summaryPrompt;
    });

    updateScrapedContentPreview();
    saveState();
  }

  async function copySummary(url) {
    const index = scrapedData.findIndex(item => item.url === url);
    if (index === -1) return;

    const item = scrapedData[index];
    if (!item.summary) return;

    try {
      await navigator.clipboard.writeText(item.summary);
      // Show brief success feedback
      const copyBtn = document.querySelector(`.copy-summary-btn[data-url="${url}"]`);
      if (copyBtn) {
        const originalText = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="fas fa-check"></i>';
        setTimeout(() => {
          copyBtn.innerHTML = originalText;
        }, 1000);
      }
    } catch (error) {
      console.error('Erreur lors de la copie du résumé:', error);
    }
  }

  // Small wrappers to call UI renderers
  const updateUrlMappings = () => ui.updateUrlMappings();
  const updateScrapedContentPreview = () => ui.updateScrapedContentPreview({ 
    applyCompression, 
    applyCompressionToAll,
    // summarizeUrl, summarizeAll, clearAllSummaries, copySummary - REMOVED from main page, kept in sources page
    setSelectedStage: (url, stage) => {
      const item = scrapedData.find(d => d.url === url);
      if (!item) return;
      // Validate availability
      if (stage === 'SUMMARY' && !item.summary) return;
      if (stage === 'COMPRESSED') {
        const active = (item.compressionLevel && item.compressionLevel !== 'NONE' && item.originalLength > (item.length || 0));
        if (!active) return;
      }
      item.selectedStage = stage;
      saveState();
    }
  });
  const updateCharCounter = () => ui.updateCharCounter();

  // Initial UI setup --------------------------------------------------------
  function setActiveNavLink() {
    let page = window.location.pathname.split('/').pop().replace('.html', '') || 'usage';
    if (page === 'edit_prompt') page = 'existing-prompts';
    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('data-page') === page) link.classList.add('active');
    });
  }
  
  // Initialiser l'état de l'UI immédiatement (avant restoreState qui est asynchrone)
  // Cela garantit que le bloc "Contenu scrapé" est masqué dès le départ si vide
  updateScrapedContentPreview();
  
  setActiveNavLink();
  restoreState();
  restorePromptFormState();

  // Persist add-prompt inputs live
  if (isAddPromptPage) {
    ['new-prompt-id', 'new-prompt-label', 'new-prompt-model'].forEach(fid => {
      const el = document.getElementById(fid);
      if (el) el.addEventListener('input', savePromptFormState);
    });
  }

  // Auto-save state when popup is about to close
  window.addEventListener('beforeunload', () => {
    // Synchronous save for beforeunload
    const elementValues = {};
    document.querySelectorAll('[id^="element"]').forEach(input => {
      const number = input.id.replace('element', '');
      elementValues[number] = input.value || '';
    });
    const paramValues = {};
    document.querySelectorAll('[id^="ph_"]').forEach(input => {
      const name = input.id.replace('ph_', '');
      paramValues[name] = input.value || '';
    });
    const isLightTheme = document.body.classList.contains('light-theme');
    const theme = isLightTheme ? 'light' : 'dark';
    const isSidebarCollapsed = sidebar?.classList.contains('collapsed') || false;
    const formState = {
      openNewTab: openNewTabCheckbox?.checked || false,
      temporaryChat: temporaryChatCheckbox?.checked || false,
      urlInput: urlInput?.value || '',
      theme,
      sidebarCollapsed: isSidebarCollapsed,
      currentPage
    };
    const state = {
      urls,
      scrapedData,
      aiType: aiTypeSelect?.value || '',
      promptType: promptTypeSelect?.value || '',
      promptContent: promptContentArea?.value || '',
      elementValues,
      paramValues,
      formState,
      timestamp: Date.now()
    };
    // Use chrome.storage directly without async/await
    chrome.storage.local.set({ extensionState: state });
    chrome.storage.local.set({ theme });
  });

  // Also save on visibility change (when popup loses focus)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveState();
    }
  });

  // Initial theme and prompts loading
  chrome.storage.local.get(['prompts', 'theme'], (result) => {
    const prompts = result.prompts || [];
    const theme = result.theme || 'dark';
    document.body.classList.toggle('light-theme', theme === 'light');
    if (promptTypeSelect) {
      const defaultOption = document.createElement('option');
      defaultOption.value = '';
      defaultOption.textContent = 'Veuillez sélectionner un modèle';
      promptTypeSelect.appendChild(defaultOption);
      prompts.forEach(prompt => {
        const option = document.createElement('option');
        option.value = prompt.id;
        option.textContent = prompt.label;
        promptTypeSelect.appendChild(option);
      });
    }
    if (existingPromptsDiv) {
      prompts.forEach(prompt => {
        const promptDiv = document.createElement('div');
        const promptText = document.createElement('span');
        promptText.textContent = `${prompt.label} (ID: ${prompt.id}) - ${prompt.model || prompt.description || ''}`;
        const editButton = document.createElement('button');
        editButton.textContent = 'Modifier';
        editButton.addEventListener('click', () => { window.location.href = `edit_prompt.html?id=${prompt.id}`; });
        const deleteButton = document.createElement('button');
        deleteButton.textContent = 'Supprimer';
        deleteButton.addEventListener('click', () => {
          const index = prompts.findIndex(p => p.id === prompt.id);
          if (index !== -1) {
            prompts.splice(index, 1);
            chrome.storage.local.set({ prompts }, () => {
              promptDiv.remove();
              const optionToRemove = promptTypeSelect ? promptTypeSelect.querySelector(`option[value="${prompt.id}"]`) : null;
              if (optionToRemove) optionToRemove.remove();
            });
          }
        });
        promptDiv.appendChild(promptText);
        promptDiv.appendChild(editButton);
        promptDiv.appendChild(deleteButton);
        existingPromptsDiv.appendChild(promptDiv);
      });
    }
  });

  // Prompt forms: add/save/download/upload ---------------------------------
  if (addPromptBtn) {
    addPromptBtn.addEventListener('click', async () => {
      const idField = document.getElementById('new-prompt-id');
      const labelField = document.getElementById('new-prompt-label');
      const modelField = document.getElementById('new-prompt-model');
      const newPromptId = idField?.value.trim();
      const newPromptLabel = labelField?.value.trim();
      const newPromptModel = modelField?.value.trim();
      if (!newPromptId || !newPromptLabel || !newPromptModel) { alert('Veuillez remplir tous les champs pour ajouter un nouveau prompt !'); return; }
      chrome.storage.local.get(['prompts'], (result) => {
        const prompts = result.prompts || [];
        if (prompts.some(p => p.id === newPromptId)) { alert('Un prompt avec cet ID existe déjà. Veuillez choisir un autre ID.'); return; }
        prompts.push({ id: newPromptId, label: newPromptLabel, model: newPromptModel });
        chrome.storage.local.set({ prompts }, async () => {
          const option = document.createElement('option'); option.value = newPromptId; option.textContent = newPromptLabel; document.getElementById('prompt-type')?.appendChild(option);
          const promptDiv = document.createElement('div'); const promptText = document.createElement('span'); promptText.textContent = `${newPromptLabel} (ID: ${newPromptId}) - ${newPromptModel}`;
          const deleteButton = document.createElement('button'); deleteButton.textContent = 'Supprimer';
          deleteButton.addEventListener('click', () => {
            const index = prompts.findIndex(p => p.id === newPromptId);
            if (index !== -1) {
              prompts.splice(index, 1);
              chrome.storage.local.set({ prompts }, () => {
                promptDiv.remove();
                const optionToRemove = document.getElementById('prompt-type')?.querySelector(`option[value="${newPromptId}"]`);
                if (optionToRemove) optionToRemove.remove();
              });
            }
          });
          promptDiv.appendChild(promptText); promptDiv.appendChild(deleteButton); document.getElementById('existing-prompts')?.appendChild(promptDiv);
          alert('Nouveau prompt ajouté avec succès !');
          // Clear form fields after successful add
          if (idField) idField.value = '';
          if (labelField) labelField.value = '';
          if (modelField) modelField.value = '';
          // Clear persisted add-prompt form state
          try { await popupState.setAddPromptFormState({ newPromptId: '', newPromptLabel: '', newPromptModel: '', timestamp: Date.now() }); } catch {}
        });
      });
    });
  }

  if (savePromptBtn) {
    savePromptBtn.addEventListener('click', async () => {
      const editPromptId = document.getElementById('edit-prompt-id')?.value.trim();
      const editPromptLabel = document.getElementById('edit-prompt-label')?.value.trim();
      const editPromptModel = document.getElementById('edit-prompt-model')?.value.trim();
      if (!editPromptId || !editPromptLabel || !editPromptModel) { alert('Veuillez remplir tous les champs pour modifier le prompt !'); return; }
      chrome.storage.local.get(['prompts'], (result) => {
        const prompts = result.prompts || [];
        const promptIndex = prompts.findIndex(p => p.id === editPromptId);
        if (promptIndex !== -1) {
          prompts[promptIndex].label = editPromptLabel;
          prompts[promptIndex].model = editPromptModel;
          chrome.storage.local.set({ prompts }, () => { alert('Prompt modifié avec succès !'); window.location.href = 'existing-prompts.html'; });
        } else { alert('Prompt non trouvé !'); }
      });
    });
  }

  if (downloadPromptsBtn) {
    downloadPromptsBtn.addEventListener('click', () => {
      chrome.storage.local.get(['prompts'], (result) => {
        const prompts = result.prompts || [];
        const blob = new Blob([JSON.stringify(prompts, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'prompts.json'; a.click(); URL.revokeObjectURL(url);
      });
    });
  }

  if (uploadPromptsBtn) { uploadPromptsBtn.addEventListener('click', () => uploadPromptsInput.click()); }

  if (uploadPromptsInput) {
    uploadPromptsInput.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const newPrompts = JSON.parse(e.target.result);
            if (Array.isArray(newPrompts)) {
              chrome.storage.local.get(['prompts'], (result) => {
                const existing = result.prompts || [];
                const merged = [...existing];
                newPrompts.forEach(raw => {
                  if (!raw || !raw.id) return;
                  const normalized = { id: raw.id, label: raw.label || raw.id, model: raw.model ? String(raw.model) : (raw.description ? String(raw.description) : '') };
                  const idx = merged.findIndex(p => p.id === normalized.id);
                  if (idx === -1) merged.push(normalized);
                  else merged[idx] = { ...merged[idx], label: normalized.label || merged[idx].label, model: normalized.model || merged[idx].model };
                });
                chrome.storage.local.set({ prompts: merged }, () => { alert('Prompts uploadés avec succès !'); location.reload(); });
              });
            } else { alert('Le fichier JSON est invalide.'); }
          } catch (error) { alert('Erreur lors de la lecture du fichier JSON: ' + (error?.message || '')); }
        };
        reader.readAsText(file);
      }
    });
  }

  // Load prompt to edit on edit page
  if (window.location.pathname.endsWith('edit_prompt.html')) {
    const urlParams = new URLSearchParams(window.location.search);
    const promptId = urlParams.get('id');
    if (promptId) {
      chrome.storage.local.get(['prompts'], (result) => {
        const prompts = result.prompts || [];
        const selected = prompts.find(p => p.id === promptId);
        if (selected) {
          document.getElementById('edit-prompt-id').value = selected.id;
          document.getElementById('edit-prompt-label').value = selected.label;
          document.getElementById('edit-prompt-model').value = selected.model || selected.description || '';
        } else { alert('Prompt non trouvé !'); window.location.href = 'existing-prompts.html'; }
      });
    } else { alert('ID de prompt non spécifié !'); window.location.href = 'existing-prompts.html'; }
  }
});

// Load and apply global preferences (theme and sidebar state)
async function loadGlobalPreferences() {
  try {
    console.log('Loading global preferences...');
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed']);
    const theme = result.theme || 'dark';
    const sidebarCollapsed = result.sidebarCollapsed || false;

    console.log('Applying theme:', theme);
    // Apply theme to body
    document.body.classList.toggle('light-theme', theme === 'light');

    console.log('Applying sidebar state:', sidebarCollapsed);
    // Apply sidebar collapsed state
    const sidebar = document.querySelector('.sidebar');
    const content = document.querySelector('.content');

    if (sidebar && content) {
      if (sidebarCollapsed) {
        sidebar.classList.add('collapsed');
        content.classList.add('sidebar-collapsed');
      } else {
        sidebar.classList.remove('collapsed');
        content.classList.remove('sidebar-collapsed');
      }
      
      // Update toggle button icon
      const sidebarToggle = document.getElementById('sidebar-toggle');
      if (sidebarToggle) {
        const icon = sidebarToggle.querySelector('i');
        if (icon) {
          icon.className = sidebarCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';
        }
      }
    }

    console.log('Global preferences applied successfully');
  } catch (e) {
    console.error('Error loading global preferences:', e);
  }
}
