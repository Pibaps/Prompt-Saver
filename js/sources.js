// Gestionnaire de la page Sources
import { compressTextByLevel, autoSelectCompression } from './services/compression.js';
import { getSummaryPrompts, summarizeText } from './services/summarization.js';

// Éléments DOM
let tabButtons, tabPanes, globalCompressionLevel, applyGlobalCompressionBtn, resetCompressionBtn,
    scrapedSourcesList, textCompressionLevel, compressTextBtn, textCompressionInput,
    textInputCharCount, textCompressionOutputContainer, textCompressionOutput,
    textOutputCharCount, textCompressionRatio, copyTextCompressedBtn, clearTextCompressionBtn,
    refreshSourcesBtn, summarizeAllBtn, clearAllSummariesBtn, summaryProgress, summarySourcesList,
    textSummaryPrompt, summarizeTextBtn, textSummaryInput, textSummaryInputCharCount,
    textSummaryOutputContainer, textSummaryOutput, copyTextSummaryBtn, clearTextSummaryBtn,
    refreshFilesBtn, summarizeAllFilesBtn, clearAllFilesSummariesBtn, filesSummaryProgress, filesSourcesList, filesList;

// État des sources scrapées (sera synchronisé avec la page principale)
let scrapedData = [];
let files = []; // État des fichiers locaux

// Initialisation
document.addEventListener('DOMContentLoaded', async () => {
  console.log('=== SOURCES PAGE INIT ===');

  // Charger les préférences globales
  await loadGlobalPreferences();

  // Initialiser les éléments DOM
  tabButtons = document.querySelectorAll('.tab-button');
  tabPanes = document.querySelectorAll('.tab-pane');
  globalCompressionLevel = document.getElementById('global-compression-level');
  applyGlobalCompressionBtn = document.getElementById('apply-global-compression-btn');
  resetCompressionBtn = document.getElementById('reset-compression-btn');
  refreshSourcesBtn = document.getElementById('refresh-sources-btn');
  scrapedSourcesList = document.getElementById('scraped-sources-list');
  summarizeAllBtn = document.getElementById('summarize-all-btn');
  clearAllSummariesBtn = document.getElementById('clear-all-summaries-btn');
  summaryProgress = document.getElementById('summary-progress');
  summarySourcesList = document.getElementById('summary-sources-list');
  textCompressionLevel = document.getElementById('text-compression-level');
  compressTextBtn = document.getElementById('compress-text-btn');
  textCompressionInput = document.getElementById('text-compression-input');
  textInputCharCount = document.getElementById('text-input-char-count');
  textCompressionOutputContainer = document.getElementById('text-compression-output-container');
  textCompressionOutput = document.getElementById('text-compression-output');
  textOutputCharCount = document.getElementById('text-output-char-count');
  textCompressionRatio = document.getElementById('text-compression-ratio');
  copyTextCompressedBtn = document.getElementById('copy-text-compressed-btn');
  clearTextCompressionBtn = document.getElementById('clear-text-compression-btn');
  textSummaryPrompt = document.getElementById('text-summary-prompt');
  summarizeTextBtn = document.getElementById('summarize-text-btn');
  textSummaryInput = document.getElementById('text-summary-input');
  textSummaryInputCharCount = document.getElementById('text-summary-input-char-count');
  textSummaryOutputContainer = document.getElementById('text-summary-output-container');
  textSummaryOutput = document.getElementById('text-summary-output');
  copyTextSummaryBtn = document.getElementById('copy-text-summary-btn');
  clearTextSummaryBtn = document.getElementById('clear-text-summary-btn');
  refreshFilesBtn = document.getElementById('refresh-files-btn');
  summarizeAllFilesBtn = document.getElementById('summarize-all-files-btn');
  clearAllFilesSummariesBtn = document.getElementById('clear-all-files-summaries-btn');
  filesSummaryProgress = document.getElementById('files-summary-progress');
  filesSourcesList = document.getElementById('files-sources-list');
  filesList = document.getElementById('files-list');

  setupEventListeners();
  autoRefreshSources();

  // Initialiser le bouton de basculement de la sidebar
  initializeSidebarToggle();

  // Écouter les changements de stockage pour synchronisation en temps réel
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.extensionState) {
      const newState = changes.extensionState.newValue || {};
      if (newState.scrapedData !== undefined) {
        scrapedData = newState.scrapedData || [];
        updateSourcesDisplay();
        console.log('Sources data synchronized from storage');
      }
      if (newState.files !== undefined) {
        files = newState.files || [];
        updateFilesDisplay();
        updateFilesSummaryDisplay();
        console.log('Files data synchronized from storage');
      }
    }
  });

  console.log('Sources page initialized');
});

// Configuration des événements
function setupEventListeners() {
  // Onglets
  tabButtons.forEach(button => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  // Compression globale des sources scrapées
  if (applyGlobalCompressionBtn) {
    applyGlobalCompressionBtn.addEventListener('click', applyGlobalCompression);
  }

  if (resetCompressionBtn) {
    resetCompressionBtn.addEventListener('click', resetAllCompression);
  }

  if (refreshSourcesBtn) {
    refreshSourcesBtn.addEventListener('click', async () => {
      refreshSourcesBtn.disabled = true;
      refreshSourcesBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Chargement...';
      await loadScrapedData();
      updateSourcesDisplay();
      updateSummaryDisplay();
      initializePromptSelectors();
      refreshSourcesBtn.disabled = false;
      refreshSourcesBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Rafraîchir';
      showNotification('Sources rafraîchies', 'success');
    });
  }

  // Compression de texte libre
  if (textCompressionInput && textInputCharCount) {
    textCompressionInput.addEventListener('input', () => {
      const count = textCompressionInput.value.length;
      textInputCharCount.textContent = `${count} caractères`;
    });
  }

  if (compressTextBtn) {
    compressTextBtn.addEventListener('click', compressFreeText);
  }

  if (copyTextCompressedBtn) {
    copyTextCompressedBtn.addEventListener('click', copyCompressedText);
  }

  if (clearTextCompressionBtn) {
    clearTextCompressionBtn.addEventListener('click', clearTextCompression);
  }

  // Résumé de texte libre
  if (textSummaryInput && textSummaryInputCharCount) {
    textSummaryInput.addEventListener('input', () => {
      const count = textSummaryInput.value.length;
      textSummaryInputCharCount.textContent = `${count} caractères`;
    });
  }

  if (summarizeTextBtn) {
    summarizeTextBtn.addEventListener('click', summarizeFreeText);
  }

  if (copyTextSummaryBtn) {
    copyTextSummaryBtn.addEventListener('click', copySummaryText);
  }

  if (clearTextSummaryBtn) {
    clearTextSummaryBtn.addEventListener('click', clearSummaryText);
  }

  // Résumé global
  if (summarizeAllBtn) {
    summarizeAllBtn.addEventListener('click', async () => {
      summarizeAllBtn.disabled = true;
      summarizeAllBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Résumé...';
      try {
        await generateSummariesForAll();
      } finally {
        summarizeAllBtn.disabled = false;
        summarizeAllBtn.innerHTML = '<i class="fas fa-magic"></i> Tout résumer';
      }
    });
  }

  if (clearAllSummariesBtn) {
    clearAllSummariesBtn.addEventListener('click', () => {
      if (!confirm('Effacer tous les résumés ?')) return;
      scrapedData.forEach(item => { delete item.summary; delete item.summaryPrompt; });
      persistScrapedData();
      updateSummaryDisplay();
      showNotification('Résumés effacés', 'success');
    });
  }

  // Gestion des fichiers locaux
  if (refreshFilesBtn) {
    refreshFilesBtn.addEventListener('click', async () => {
      refreshFilesBtn.disabled = true;
      refreshFilesBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Chargement...';
      await loadFilesData();
      updateFilesDisplay();
      updateFilesSummaryDisplay();
      initializePromptSelectors();
      refreshFilesBtn.disabled = false;
      refreshFilesBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Rafraîchir';
      showNotification('Fichiers rechargés', 'success');
    });
  }

  if (summarizeAllFilesBtn) {
    summarizeAllFilesBtn.addEventListener('click', async () => {
      summarizeAllFilesBtn.disabled = true;
      summarizeAllFilesBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Résumé...';
      try {
        await generateSummariesForAllFiles();
      } finally {
        summarizeAllFilesBtn.disabled = false;
        summarizeAllFilesBtn.innerHTML = '<i class="fas fa-magic"></i> Tout résumer';
      }
    });
  }

  if (clearAllFilesSummariesBtn) {
    clearAllFilesSummariesBtn.addEventListener('click', () => {
      if (!confirm('Effacer tous les résumés des fichiers ?')) return;
      files.forEach(file => { delete file.summary; delete file.summaryPrompt; });
      persistFilesData();
      updateFilesSummaryDisplay();
      showNotification('Résumés des fichiers effacés', 'success');
    });
  }
}

// Changement d'onglet
function switchTab(tabName) {
  tabButtons.forEach(btn => btn.classList.remove('active'));
  tabPanes.forEach(pane => pane.classList.remove('active'));

  const activeButton = document.querySelector(`[data-tab="${tabName}"]`);
  const activePane = document.getElementById(`${tabName}-tab`);

  if (activeButton) activeButton.classList.add('active');
  if (activePane) activePane.classList.add('active');
}

// Charger les données scrapées depuis le stockage
async function loadScrapedData() {
  try {
    const result = await chrome.storage.local.get(['extensionState']);
    const state = result.extensionState || {};
    scrapedData = state.scrapedData || [];
    console.log('Loaded scraped data:', scrapedData.length, 'items');
  } catch (error) {
    console.error('Error loading scraped data:', error);
    scrapedData = [];
  }
}

// Charger les fichiers depuis le stockage
async function loadFilesData() {
  try {
    const result = await chrome.storage.local.get(['extensionState']);
    const state = result.extensionState || {};
    files = state.files || [];
    console.log('Loaded files data:', files.length, 'items');
  } catch (error) {
    console.error('Error loading files data:', error);
    files = [];
  }
}

// Mettre à jour l'affichage des sources scrapées
function updateSourcesDisplay() {
  if (!scrapedSourcesList) return;

  if (scrapedData.length === 0) {
    scrapedSourcesList.innerHTML = `
      <div class="no-sources">
        <i class="fas fa-info-circle"></i>
        <p>Aucune source scrapée. Allez dans "Utilisation" pour scraper des URLs.</p>
      </div>
    `;
    return;
  }

  scrapedSourcesList.innerHTML = '';

  scrapedData.forEach((item, index) => {
    const sourceElement = createSourceElement(item, index);
    scrapedSourcesList.appendChild(sourceElement);
  });
}

// Créer un élément pour une source scrapée
function createSourceElement(item, index) {
  const div = document.createElement('div');
  div.className = `source-item ${item.error ? 'error' : 'success'}`;

  const originalLength = item.originalContent?.length || item.content?.length || 0;
  const currentLength = item.content?.length || 0;
  const compressionRatio = originalLength > 0 ? Math.round((1 - currentLength / originalLength) * 100) : 0;

  div.innerHTML = `
    <div class="source-header">
      <div class="source-url">
        <i class="fas fa-${item.error ? 'exclamation-triangle' : 'check-circle'}"></i>
        <span>${item.url}</span>
      </div>
      <div class="source-stats">
        <span class="char-count">${currentLength} caractères</span>
        ${compressionRatio > 0 ? `<span class="compression-badge">-${compressionRatio}%</span>` : ''}
      </div>
    </div>
    <div class="source-content">
      <div class="content-preview">${item.content?.substring(0, 200) || item.error}...</div>
    </div>
    <div class="source-actions">
      <select class="source-compression-select" data-index="${index}">
        <option value="NONE" ${item.compressionLevel === 'NONE' ? 'selected' : ''}>Aucune</option>
        <option value="LIGHT" ${item.compressionLevel === 'LIGHT' ? 'selected' : ''}>Légère</option>
        <option value="MEDIUM" ${item.compressionLevel === 'MEDIUM' ? 'selected' : ''}>Moyenne</option>
        <option value="AGGRESSIVE" ${item.compressionLevel === 'AGGRESSIVE' ? 'selected' : ''}>Agressive</option>
        <option value="AUTO" ${item.compressionLevel === 'AUTO' ? 'selected' : ''}>Auto</option>
      </select>
      <button class="apply-compression-btn" data-index="${index}">
        <i class="fas fa-compress"></i> Appliquer
      </button>
      <button class="view-full-btn" data-index="${index}">
        <i class="fas fa-eye"></i> Voir tout
      </button>
    </div>
  `;

  // Événements pour cette source
  const select = div.querySelector('.source-compression-select');
  const applyBtn = div.querySelector('.apply-compression-btn');
  const viewBtn = div.querySelector('.view-full-btn');

  select.addEventListener('change', () => applyCompressionToSource(index, select.value));
  applyBtn.addEventListener('click', () => applyCompressionToSource(index, select.value));
  viewBtn.addEventListener('click', () => viewFullContent(item));

  return div;
}

// Appliquer la compression globale à toutes les sources
async function applyGlobalCompression() {
  const level = globalCompressionLevel.value;
  console.log('Applying global compression:', level);

  applyGlobalCompressionBtn.disabled = true;
  applyGlobalCompressionBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Compression...';

  try {
    for (let i = 0; i < scrapedData.length; i++) {
      if (scrapedData[i].error) continue;
      await applyCompressionToSource(i, level, false); // false = ne pas sauvegarder individuellement
    }

    // Sauvegarder toutes les données
    const result = await chrome.storage.local.get(['extensionState']);
    const state = result.extensionState || {};
    state.scrapedData = scrapedData;
    await chrome.storage.local.set({ extensionState: state });
    updateSourcesDisplay();

    showNotification('Compression appliquée à toutes les sources', 'success');
  } catch (error) {
    console.error('Error applying global compression:', error);
    showNotification('Erreur lors de la compression globale', 'error');
  } finally {
    applyGlobalCompressionBtn.disabled = false;
    applyGlobalCompressionBtn.innerHTML = '<i class="fas fa-compress"></i> Appliquer à tout';
  }
}

// Réinitialiser toute la compression
async function resetAllCompression() {
  if (!confirm('Êtes-vous sûr de vouloir réinitialiser toute la compression ?')) return;

  console.log('Resetting all compression');

  try {
    for (const item of scrapedData) {
      if (item.error || !item.originalContent) continue;
      item.content = item.originalContent;
      item.length = item.originalLength;
      item.compressionLevel = 'NONE';
    }

    await chrome.storage.local.set({ scrapedData });
    const result = await chrome.storage.local.get(['extensionState']);
    const state = result.extensionState || {};
    state.scrapedData = scrapedData;
    await chrome.storage.local.set({ extensionState: state });
    updateSourcesDisplay();

    showNotification('Compression réinitialisée', 'success');
  } catch (error) {
    console.error('Error resetting compression:', error);
    showNotification('Erreur lors de la réinitialisation', 'error');
  }
}

// Appliquer la compression à une source spécifique
async function applyCompressionToSource(index, level, saveToStorage = true) {
  const item = scrapedData[index];
  if (!item || item.error) return;

  try {
    // Stocker le contenu original si pas déjà fait
    if (!item.originalContent) {
      item.originalContent = item.content;
      item.originalLength = item.content.length;
    }

    let compressionRatio;
    if (level === 'NONE') {
      item.content = item.originalContent;
      item.length = item.originalLength;
      compressionRatio = 'NONE';
    } else {
      if (level === 'AUTO') {
        compressionRatio = autoSelectCompression(item.originalContent.length);
      } else {
        compressionRatio = level;
      }
      item.content = compressTextByLevel(item.originalContent, compressionRatio);
      item.length = item.content.length;
    }

    item.compressionLevel = level;

    if (saveToStorage) {
      const result = await chrome.storage.local.get(['extensionState']);
      const state = result.extensionState || {};
      state.scrapedData = scrapedData;
      await chrome.storage.local.set({ extensionState: state });
      updateSourcesDisplay();
    }

  } catch (error) {
    console.error('Error compressing source:', error);
  }
}

// Voir le contenu complet d'une source
function viewFullContent(item) {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h4><i class="fas fa-eye"></i> Contenu complet</h4>
        <button class="modal-close">&times;</button>
      </div>
      <div class="modal-body">
        <div class="content-url">
          <strong>URL:</strong> ${item.url}
        </div>
        <div class="content-text">
          ${item.content || item.error}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary modal-close">Fermer</button>
        <button class="btn-primary" id="copy-full-content">
          <i class="fas fa-copy"></i> Copier
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Événements du modal
  const closeBtns = modal.querySelectorAll('.modal-close');
  const copyBtn = modal.querySelector('#copy-full-content');

  closeBtns.forEach(btn => btn.addEventListener('click', () => modal.remove()));
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(item.content || item.error);
      copyBtn.innerHTML = '<i class="fas fa-check"></i> Copié!';
      setTimeout(() => {
        copyBtn.innerHTML = '<i class="fas fa-copy"></i> Copier';
      }, 2000);
    } catch (error) {
      console.error('Error copying:', error);
    }
  });

  // Fermer en cliquant en dehors
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Compresser le texte libre
async function compressFreeText() {
  const text = textCompressionInput.value.trim();
  if (!text) {
    alert('Veuillez entrer du texte à compresser.');
    return;
  }

  const level = textCompressionLevel.value;
  compressTextBtn.disabled = true;
  compressTextBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Compression...';

  try {
    let compressionRatio;
    if (level === 'AUTO') {
      compressionRatio = autoSelectCompression(text.length);
    } else {
      compressionRatio = level;
    }

    const compressedText = level === 'NONE' ? text : compressTextByLevel(text, compressionRatio);

    textCompressionOutput.value = compressedText;
    textCompressionOutputContainer.style.display = 'block';

    const originalLength = text.length;
    const compressedLength = compressedText.length;
    const ratio = originalLength > 0 ? Math.round((1 - compressedLength / originalLength) * 100) : 0;

    textOutputCharCount.textContent = `${compressedLength} caractères`;
    textCompressionRatio.textContent = `(${ratio}% de réduction)`;

    textCompressionOutputContainer.scrollIntoView({ behavior: 'smooth' });

  } catch (error) {
    console.error('Erreur lors de la compression:', error);
    alert('Erreur lors de la compression du texte.');
  } finally {
    compressTextBtn.disabled = false;
    compressTextBtn.innerHTML = '<i class="fas fa-compress"></i> Compresser';
  }
}

// Copier le texte compressé
async function copyCompressedText() {
  try {
    await navigator.clipboard.writeText(textCompressionOutput.value);
    const originalText = copyTextCompressedBtn.innerHTML;
    copyTextCompressedBtn.innerHTML = '<i class="fas fa-check"></i> Copié!';
    setTimeout(() => {
      copyTextCompressedBtn.innerHTML = originalText;
    }, 2000);
  } catch (error) {
    console.error('Erreur lors de la copie:', error);
    // Fallback
    textCompressionOutput.select();
    document.execCommand('copy');
    const originalText = copyTextCompressedBtn.innerHTML;
    copyTextCompressedBtn.innerHTML = '<i class="fas fa-check"></i> Copié!';
    setTimeout(() => {
      copyTextCompressedBtn.innerHTML = originalText;
    }, 2000);
  }
}

// Effacer la compression de texte
function clearTextCompression() {
  textCompressionInput.value = '';
  textCompressionOutput.value = '';
  textCompressionOutputContainer.style.display = 'none';
  textInputCharCount.textContent = '0 caractères';
  textOutputCharCount.textContent = '0 caractères';
  textCompressionRatio.textContent = '(0% de réduction)';
}

// Résumer le texte libre
async function summarizeFreeText() {
  const text = textSummaryInput.value.trim();
  if (!text) {
    alert('Veuillez entrer du texte à résumer.');
    return;
  }

  const promptSelect = textSummaryPrompt;
  if (!promptSelect || !promptSelect.value) {
    alert('Veuillez sélectionner un prompt de résumé.');
    return;
  }

  summarizeTextBtn.disabled = true;
  summarizeTextBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Résumé...';

  try {
    const prompts = await getSummaryPrompts();
    const selectedPrompt = prompts.find(p => p.id === promptSelect.value);
    if (!selectedPrompt) {
      throw new Error('Prompt non trouvé');
    }

    const summary = await summarizeText(text, selectedPrompt);

    textSummaryOutput.value = summary;
    textSummaryOutputContainer.style.display = 'block';

    textSummaryOutputContainer.scrollIntoView({ behavior: 'smooth' });

  } catch (error) {
    console.error('Erreur lors du résumé:', error);
    alert('Erreur lors du résumé du texte.');
  } finally {
    summarizeTextBtn.disabled = false;
    summarizeTextBtn.innerHTML = '<i class="fas fa-magic"></i> Résumer';
  }
}

// Copier le résumé de texte
async function copySummaryText() {
  try {
    await navigator.clipboard.writeText(textSummaryOutput.value);
    const originalText = copyTextSummaryBtn.innerHTML;
    copyTextSummaryBtn.innerHTML = '<i class="fas fa-check"></i> Copié!';
    setTimeout(() => {
      copyTextSummaryBtn.innerHTML = originalText;
    }, 2000);
  } catch (error) {
    console.error('Erreur lors de la copie:', error);
    alert('Erreur lors de la copie du résumé.');
  }
}

// Effacer le résumé de texte
function clearSummaryText() {
  textSummaryInput.value = '';
  textSummaryOutput.value = '';
  textSummaryOutputContainer.style.display = 'none';
  textSummaryInputCharCount.textContent = '0 caractères';
}

// Charger les préférences globales
async function loadGlobalPreferences() {
  try {
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed']);
    const theme = result.theme || 'dark';
    const sidebarCollapsed = result.sidebarCollapsed || false;

    document.body.classList.toggle('light-theme', theme === 'light');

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

      const sidebarToggle = document.getElementById('sidebar-toggle');
      if (sidebarToggle) {
        const icon = sidebarToggle.querySelector('i');
        if (icon) {
          icon.className = sidebarCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';
        }
      }
    }
  } catch (e) {
    console.error('Error loading global preferences:', e);
  }
}

// Afficher une notification
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-triangle' : 'info-circle'}"></i>
    ${message}
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('show');
  }, 100);

  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// Initialiser le bouton de basculement de la sidebar
function initializeSidebarToggle() {
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  const content = document.querySelector('.content');

  if (sidebarToggle && sidebar && content) {
    sidebarToggle.addEventListener('click', async () => {
      const isCollapsed = sidebar.classList.toggle('collapsed');
      content.classList.toggle('sidebar-collapsed', isCollapsed);
      const icon = sidebarToggle.querySelector('i');
      if (icon) icon.className = isCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';

      // Sauvegarder l'état dans les préférences globales
      try {
        await chrome.storage.local.set({ sidebarCollapsed: isCollapsed });
        console.log('Sidebar collapsed state saved:', isCollapsed);
      } catch (e) {
        console.error('Error saving sidebar collapsed state:', e);
      }
    });
  }
}

// Affichage des résumés
async function updateSummaryDisplay() {
  if (!summarySourcesList) return;
  summarySourcesList.innerHTML = '';

  if (!scrapedData || scrapedData.length === 0) {
    summarySourcesList.innerHTML = '<div class="no-sources"><i class="fas fa-info-circle"></i><p>Aucune source à résumer.</p></div>';
    return;
  }

  // Charger les prompts disponibles
  let prompts = [];
  try {
    prompts = await getSummaryPrompts();
  } catch (e) {
    console.error('Erreur chargement prompts:', e);
  }

  scrapedData.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'summary-item';
    const hasSummary = !!item.summary;

    // Générer les options de prompt
    const promptOptions = prompts.map(p => `<option value="${p.id}" ${item.summaryPrompt === p.id ? 'selected' : ''}>${p.name}</option>`).join('');

    div.innerHTML = `
      <div class="summary-item-header">
        <i class="fas fa-link"></i>
        <span class="summary-item-url">[URL${index+1}] - ${item.url}</span>
      </div>
      <div class="summary-controls">
        <div class="summary-prompt-selector">
          <label for="summary-prompt-${index}">Prompt:</label>
          <select id="summary-prompt-${index}" class="summary-prompt-select" data-index="${index}">
            ${promptOptions}
          </select>
        </div>
        <button class="btn-primary generate-summary-btn" data-index="${index}" ${item.error ? 'disabled' : ''}>
          <i class="fas fa-magic"></i> ${hasSummary ? 'Re-générer' : 'Générer résumé'}
        </button>
        ${hasSummary ? `<button class="btn-secondary copy-summary-btn" data-index="${index}"><i class="fas fa-copy"></i> Copier</button>` : ''}
        ${hasSummary ? `<button class="clear-btn clear-summary-btn" data-index="${index}"><i class="fas fa-trash"></i> Supprimer</button>` : ''}
      </div>
      ${hasSummary ? `<div class="summary-result success"><div class="summary-content">${escapeHtml(item.summary)}</div></div>` : ''}
    `;

    summarySourcesList.appendChild(div);
  });

  // Wire events
  summarySourcesList.querySelectorAll('.generate-summary-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      await generateSummaryForSource(idx, e.currentTarget);
    });
  });
  summarySourcesList.querySelectorAll('.copy-summary-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      const item = scrapedData[idx];
      if (item?.summary) {
        await navigator.clipboard.writeText(item.summary);
        showNotification('Résumé copié', 'success');
      }
    });
  });
  summarySourcesList.querySelectorAll('.clear-summary-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      delete scrapedData[idx].summary;
      delete scrapedData[idx].summaryPrompt;
      persistScrapedData();
      updateSummaryDisplay();
    });
  });
}

function escapeHtml(str='') {
  return str.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
}

async function generateSummaryForSource(index, buttonEl) {
  const item = scrapedData[index];
  if (!item || item.error) return;
  if (buttonEl) { buttonEl.disabled = true; buttonEl.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Résumé...'; }
  try {
    const prompts = await getSummaryPrompts();
    const promptSelect = document.getElementById(`summary-prompt-${index}`);
    const selectedPromptId = promptSelect ? promptSelect.value : prompts[0]?.id;
    const selectedPrompt = prompts.find(p => p.id === selectedPromptId) || prompts[0];
    const summary = await summarizeText(item.content, selectedPrompt);
    item.summary = summary;
    item.summaryPrompt = selectedPrompt?.id;
    persistScrapedData();
    updateSummaryDisplay();
  } catch (e) {
    console.error('Erreur résumé source:', e);
    showNotification('Erreur lors du résumé', 'error');
  } finally {
    if (buttonEl) { buttonEl.disabled = false; buttonEl.innerHTML = '<i class="fas fa-magic"></i> Re-générer'; }
  }
}

async function generateSummariesForAll() {
  if (!scrapedData || scrapedData.length === 0) return;
  const prompts = await getSummaryPrompts();
  const globalPromptSelect = document.getElementById('global-summary-prompt');
  const selectedPromptId = globalPromptSelect ? globalPromptSelect.value : prompts[0]?.id;
  const selectedPrompt = prompts.find(p => p.id === selectedPromptId) || prompts[0];
  let done = 0;
  for (let i=0;i<scrapedData.length;i++) {
    const item = scrapedData[i];
    if (item.error) continue;
    try {
      const summary = await summarizeText(item.content, selectedPrompt);
      item.summary = summary;
      item.summaryPrompt = selectedPrompt?.id;
    } catch(e) { console.error('Err résumé all', e); }
    done++;
    if (summaryProgress) summaryProgress.textContent = `Résumés: ${done}/${scrapedData.length}`;
  }
  persistScrapedData();
  updateSummaryDisplay();
  if (summaryProgress) summaryProgress.textContent = '';
  showNotification('Résumés générés', 'success');
}

async function persistScrapedData() {
  const result = await chrome.storage.local.get(['extensionState']);
  const state = result.extensionState || {};
  state.scrapedData = scrapedData;
  await chrome.storage.local.set({ extensionState: state });
}

// Persister les fichiers dans le stockage
async function persistFilesData() {
  const result = await chrome.storage.local.get(['extensionState']);
  const state = result.extensionState || {};
  state.files = files;
  await chrome.storage.local.set({ extensionState: state });
}

// Mettre à jour l'affichage des fichiers
function updateFilesDisplay() {
  if (!filesList) return;

  if (files.length === 0) {
    filesList.innerHTML = `
      <div class="no-sources">
        <i class="fas fa-info-circle"></i>
        <p>Aucun fichier uploadé. Allez dans "Utilisation" pour ajouter des fichiers.</p>
      </div>
    `;
    return;
  }

  filesList.innerHTML = '';

  files.forEach((file, index) => {
    const fileElement = document.createElement('div');
    fileElement.className = 'file-item';
    
    const fileIcon = getFileIcon(file.type);
    const fileSize = formatFileSize(file.size);
    
    fileElement.innerHTML = `
      <div class="file-info">
        <i class="${fileIcon}"></i>
        <div class="file-details">
          <div class="file-name">${file.name}</div>
          <div class="file-meta">${fileSize} • ${file.lines || 0} lignes</div>
        </div>
      </div>
      <div class="file-actions">
        <button class="view-file-btn" title="Voir le contenu">
          <i class="fas fa-eye"></i>
        </button>
        <button class="toggle-summary-btn ${file.useSummary ? 'active' : ''}" title="Utiliser le résumé">
          <i class="fas fa-magic"></i>
        </button>
      </div>
    `;

    const viewBtn = fileElement.querySelector('.view-file-btn');
    const toggleSummaryBtn = fileElement.querySelector('.toggle-summary-btn');

    viewBtn.addEventListener('click', () => viewFileContent(file));
    toggleSummaryBtn.addEventListener('click', () => toggleFileSummary(index));

    filesList.appendChild(fileElement);
  });
}

// Basculer l'utilisation du résumé pour un fichier
async function toggleFileSummary(index) {
  const file = files[index];
  if (!file) return;
  
  file.useSummary = !file.useSummary;
  await persistFilesData();
  updateFilesDisplay();
  showNotification(`Résumé ${file.useSummary ? 'activé' : 'désactivé'} pour ${file.name}`, 'success');
}

// Voir le contenu d'un fichier
function viewFileContent(file) {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-content large">
      <div class="modal-header">
        <h3><i class="fas fa-file-alt"></i> ${file.name}</h3>
        <button class="close-modal">&times;</button>
      </div>
      <div class="modal-body">
        <div class="file-meta-info">
          <span><i class="fas fa-text-width"></i> ${file.size} octets</span>
          <span><i class="fas fa-list-ol"></i> ${file.lines || 0} lignes</span>
        </div>
        <pre class="file-content">${file.content}</pre>
      </div>
      <div class="modal-footer">
        <button class="copy-btn" title="Copier le contenu">
          <i class="fas fa-copy"></i> Copier
        </button>
        <button class="close-modal btn-secondary">Fermer</button>
      </div>
    </div>
  `;

  const closeBtns = modal.querySelectorAll('.close-modal');
  const copyBtn = modal.querySelector('.copy-btn');

  closeBtns.forEach(btn => btn.addEventListener('click', () => modal.remove()));
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      copyBtn.innerHTML = '<i class="fas fa-check"></i> Copié !';
      setTimeout(() => {
        copyBtn.innerHTML = '<i class="fas fa-copy"></i> Copier';
      }, 1000);
    } catch (error) {
      console.error('Erreur lors de la copie:', error);
    }
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  document.body.appendChild(modal);
}

// Mettre à jour l'affichage des résumés de fichiers
function updateFilesSummaryDisplay() {
  if (!filesSourcesList) return;

  const filesWithContent = files.filter(f => f.content && !f.error);

  if (filesWithContent.length === 0) {
    filesSourcesList.innerHTML = `
      <div class="no-sources">
        <i class="fas fa-info-circle"></i>
        <p>Aucun fichier disponible pour résumer.</p>
      </div>
    `;
    return;
  }

  filesSourcesList.innerHTML = '';

  filesWithContent.forEach((file, index) => {
    const summaryCard = document.createElement('div');
    summaryCard.className = 'summary-card';

    const hasSummary = file.summary && file.summary.trim();
    const status = hasSummary ? '<i class="fas fa-check-circle"></i> Résumé disponible' : '<i class="fas fa-clock"></i> Pas encore résumé';

    summaryCard.innerHTML = `
      <div class="summary-header">
        <div class="summary-title">
          <i class="fas fa-file-alt"></i>
          <strong>${file.name}</strong>
        </div>
        <div class="summary-status ${hasSummary ? 'success' : 'pending'}">${status}</div>
      </div>
      ${hasSummary ? `
        <div class="summary-content">
          <div class="summary-text">${file.summary}</div>
          <div class="summary-actions">
            <button class="copy-summary-btn" data-file-index="${index}">
              <i class="fas fa-copy"></i> Copier
            </button>
            <button class="regenerate-summary-btn" data-file-index="${index}">
              <i class="fas fa-redo"></i> Regénérer
            </button>
            <button class="clear-file-summary-btn" data-file-index="${index}">
              <i class="fas fa-trash"></i> Effacer
            </button>
          </div>
        </div>
      ` : `
        <div class="summary-actions">
          <button class="generate-summary-btn" data-file-index="${index}">
            <i class="fas fa-magic"></i> Générer le résumé
          </button>
        </div>
      `}
    `;

    // Event listeners
    const copyBtn = summaryCard.querySelector('.copy-summary-btn');
    const regenerateBtn = summaryCard.querySelector('.regenerate-summary-btn');
    const clearBtn = summaryCard.querySelector('.clear-file-summary-btn');
    const generateBtn = summaryCard.querySelector('.generate-summary-btn');

    if (copyBtn) {
      copyBtn.addEventListener('click', () => copyFileSummary(index));
    }
    if (regenerateBtn) {
      regenerateBtn.addEventListener('click', () => summarizeFile(index));
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', () => clearFileSummary(index));
    }
    if (generateBtn) {
      generateBtn.addEventListener('click', () => summarizeFile(index));
    }

    filesSourcesList.appendChild(summaryCard);
  });
}

// Générer un résumé pour un fichier
async function summarizeFile(index) {
  const file = files[index];
  if (!file || !file.content) return;

  try {
    const prompts = await getSummaryPrompts();
    const filesPromptSelect = document.getElementById('files-summary-prompt');
    const selectedPromptId = filesPromptSelect ? filesPromptSelect.value : prompts[0]?.id;
    const selectedPrompt = prompts.find(p => p.id === selectedPromptId) || prompts[0];

    if (!selectedPrompt) {
      showNotification('Aucun prompt de résumé disponible', 'error');
      return;
    }

    const summary = await summarizeText(file.content, selectedPrompt);
    file.summary = summary;
    file.summaryPrompt = selectedPrompt.id;
    await persistFilesData();
    updateFilesSummaryDisplay();
    showNotification(`Résumé généré pour ${file.name}`, 'success');
  } catch (error) {
    console.error('Erreur lors de la génération du résumé:', error);
    showNotification('Erreur lors de la génération du résumé', 'error');
  }
}

// Générer des résumés pour tous les fichiers
async function generateSummariesForAllFiles() {
  if (!files || files.length === 0) return;

  const prompts = await getSummaryPrompts();
  const filesPromptSelect = document.getElementById('files-summary-prompt');
  const selectedPromptId = filesPromptSelect ? filesPromptSelect.value : prompts[0]?.id;
  const selectedPrompt = prompts.find(p => p.id === selectedPromptId) || prompts[0];

  if (!selectedPrompt) {
    showNotification('Aucun prompt de résumé disponible', 'error');
    return;
  }

  let done = 0;
  const filesWithContent = files.filter(f => f.content && !f.error);

  for (let i = 0; i < filesWithContent.length; i++) {
    const file = filesWithContent[i];
    try {
      const summary = await summarizeText(file.content, selectedPrompt);
      file.summary = summary;
      file.summaryPrompt = selectedPrompt.id;
    } catch (e) {
      console.error('Erreur résumé fichier', e);
    }
    done++;
    if (filesSummaryProgress) filesSummaryProgress.textContent = `Résumés: ${done}/${filesWithContent.length}`;
  }

  await persistFilesData();
  updateFilesSummaryDisplay();
  if (filesSummaryProgress) filesSummaryProgress.textContent = '';
  showNotification(`${done} résumés générés`, 'success');
}

// Copier le résumé d'un fichier
async function copyFileSummary(index) {
  const file = files[index];
  if (!file || !file.summary) return;

  try {
    await navigator.clipboard.writeText(file.summary);
    showNotification('Résumé copié', 'success');
  } catch (error) {
    console.error('Erreur lors de la copie:', error);
    showNotification('Erreur lors de la copie', 'error');
  }
}

// Effacer le résumé d'un fichier
async function clearFileSummary(index) {
  const file = files[index];
  if (!file) return;

  delete file.summary;
  delete file.summaryPrompt;
  await persistFilesData();
  updateFilesSummaryDisplay();
  showNotification('Résumé effacé', 'success');
}

// Helper pour obtenir l'icône de fichier
function getFileIcon(type) {
  if (type.includes('text')) return 'fas fa-file-alt';
  if (type.includes('pdf')) return 'fas fa-file-pdf';
  if (type.includes('word')) return 'fas fa-file-word';
  return 'fas fa-file';
}

// Helper pour formater la taille de fichier
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Rafraîchissement automatique au chargement de la page
async function autoRefreshSources() {
  try {
    await loadScrapedData();
    await loadFilesData();
    updateSourcesDisplay();
    updateFilesDisplay();
    updateSummaryDisplay();
    updateFilesSummaryDisplay();
    initializePromptSelectors();
  } catch (error) {
    console.error('Erreur lors du rafraîchissement automatique:', error);
  }
}

// Initialiser les sélecteurs de prompt
async function initializePromptSelectors() {
  try {
    const prompts = await getSummaryPrompts();

    // Sélecteur global pour le résumé de sources
    const globalPromptSelect = document.getElementById('global-summary-prompt');
    if (globalPromptSelect) {
      globalPromptSelect.innerHTML = '<option value="">Sélectionner un prompt...</option>' +
        prompts.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
      // Sélectionner le premier prompt par défaut
      if (prompts.length > 0) {
        globalPromptSelect.value = prompts[0].id;
      }
    }

    // Sélecteur pour le résumé des fichiers locaux
    const filesPromptSelect = document.getElementById('files-summary-prompt');
    if (filesPromptSelect) {
      filesPromptSelect.innerHTML = '<option value="">Sélectionner un prompt...</option>' +
        prompts.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
      // Sélectionner le premier prompt par défaut
      if (prompts.length > 0) {
        filesPromptSelect.value = prompts[0].id;
      }
    }

    // Sélecteur pour le résumé de texte libre
    const textPromptSelect = document.getElementById('text-summary-prompt');
    if (textPromptSelect) {
      textPromptSelect.innerHTML = '<option value="">Sélectionner un prompt...</option>' +
        prompts.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
      // Sélectionner le premier prompt par défaut
      if (prompts.length > 0) {
        textPromptSelect.value = prompts[0].id;
      }
    }
  } catch (e) {
    console.error('Erreur initialisation sélecteurs prompt:', e);
  }
}