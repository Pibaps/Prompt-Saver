// Gestionnaire des préférences
import { getSummaryPrompts, setSummaryPrompts, DEFAULT_SUMMARY_PROMPTS } from './services/summarization.js';

// Éléments DOM (seront initialisés dans DOMContentLoaded)
let tabButtons, tabPanes, themeSelect, sidebarCollapsedCheckbox, addPromptBtn,
    promptsList, resetPromptsBtn, saveBtn, cancelBtn, promptTemplate, geminiApiKeyInput,
    eyeButton, exportAllDataBtn, importAllDataBtn, importDataInput,
    googleApiKeyInput, googleEyeButton, searchEngineIdInput,
    historyEnabledCheckbox, historyRetentionSelect, clearHistoryBtn;

// État des préférences
let currentPrompts = [];
let originalPrompts = [];

// Fonction debounce pour validation différée
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Initialisation
document.addEventListener('DOMContentLoaded', async () => {
  console.log('=== PREFERENCES DEBUG ===');
  console.log('DOM loaded, initializing preferences...');

  // Initialiser les éléments DOM
  tabButtons = document.querySelectorAll('.tab-button');
  tabPanes = document.querySelectorAll('.tab-pane');
  themeSelect = document.getElementById('theme-select');
  sidebarCollapsedCheckbox = document.getElementById('sidebar-collapsed');
  geminiApiKeyInput = document.getElementById('gemini-api-key');
  eyeButton = document.getElementById('eyeButton');
  addPromptBtn = document.getElementById('add-prompt-btn');
  promptsList = document.getElementById('prompts-list');
  resetPromptsBtn = document.getElementById('reset-prompts-btn');
  saveBtn = document.getElementById('save-preferences-btn');
  cancelBtn = document.getElementById('cancel-preferences-btn');
  promptTemplate = document.getElementById('prompt-template');
  exportAllDataBtn = document.getElementById('export-all-data-btn');
  importAllDataBtn = document.getElementById('import-all-data-btn');
  importDataInput = document.getElementById('import-data-input');
  googleApiKeyInput = document.getElementById('google-api-key');
  googleEyeButton = document.getElementById('googleEyeButton');
  searchEngineIdInput = document.getElementById('search-engine-id');
  historyEnabledCheckbox = document.getElementById('history-enabled');
  historyRetentionSelect = document.getElementById('history-retention');
  clearHistoryBtn = document.getElementById('clear-history-btn');

  // Debug: vérifier que les éléments existent
  console.log('tabButtons found:', tabButtons.length);
  console.log('tabPanes found:', tabPanes.length);
  console.log('themeSelect found:', !!themeSelect);
  console.log('addPromptBtn found:', !!addPromptBtn);

  setupEventListeners();
  await loadPreferences();
  await loadGlobalPreferences();
  await loadSummaryPrompts();

  // Initialiser le bouton de basculement de la sidebar
  initializeSidebarToggle();

  console.log('Preferences initialization completed');
  console.log('===========================');
});

// Configuration des événements
function setupEventListeners() {
  console.log('Setting up event listeners...');

  // Vérifier que les éléments existent
  if (!tabButtons || tabButtons.length === 0) {
    console.error('tabButtons not found!');
    return;
  }
  if (!tabPanes || tabPanes.length === 0) {
    console.error('tabPanes not found!');
    return;
  }

  // Onglets
  tabButtons.forEach(button => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  // Boutons de gestion des prompts
  if (addPromptBtn) {
    addPromptBtn.addEventListener('click', addNewPrompt);
  } else {
    console.error('addPromptBtn not found!');
  }

  if (resetPromptsBtn) {
    resetPromptsBtn.addEventListener('click', resetPrompts);
  } else {
    console.error('resetPromptsBtn not found!');
  }

  // Actions principales
  if (saveBtn) {
    saveBtn.addEventListener('click', savePreferences);
  } else {
    console.error('saveBtn not found!');
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', cancelChanges);
  } else {
    console.error('cancelBtn not found!');
  }

  // Gestion du thème
  if (themeSelect) {
    themeSelect.addEventListener('change', handleThemeChange);
  } else {
    console.error('themeSelect not found!');
  }

  // Toggle de visibilité de la clé API avec œil animé
  if (eyeButton && geminiApiKeyInput) {
    initAnimatedEye(eyeButton, geminiApiKeyInput);
  } else {
    console.error('API key eye button elements not found!');
  }

  // Toggle de visibilité pour Google API key
  if (googleEyeButton && googleApiKeyInput) {
    initAnimatedEye(googleEyeButton, googleApiKeyInput);
  }

  // Gestion de l'export/import des données
  if (exportAllDataBtn) {
    exportAllDataBtn.addEventListener('click', exportAllUserData);
  } else {
    console.error('exportAllDataBtn not found!');
  }

  if (importAllDataBtn && importDataInput) {
    importAllDataBtn.addEventListener('click', () => {
      importDataInput.click();
    });

    importDataInput.addEventListener('change', handleDataImport);
  } else {
    console.error('Import elements not found!');
  }

  // Gestion de l'historique
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', async () => {
      if (!confirm('Effacer tout l\'historique ? Cette action est irréversible.')) return;
      try {
        await chrome.storage.local.get(['promptHistory'], (result) => {
          const history = result.promptHistory || {};
          history.historyEntries = [];
          history.settings = { ...history.settings, lastCleanup: Date.now() };
          chrome.storage.local.set({ promptHistory: history }, () => {
            showNotification('Historique effacé avec succès', 'success');
          });
        });
      } catch (e) {
        console.error('Error clearing history:', e);
        showNotification('Erreur lors de l\'effacement de l\'historique', 'error');
      }
    });
  }

  console.log('Event listeners setup completed');
}

// Changement d'onglet
function switchTab(tabName) {
  console.log('Switching to tab:', tabName);

  // Désactiver tous les onglets
  tabButtons.forEach(btn => btn.classList.remove('active'));
  tabPanes.forEach(pane => pane.classList.remove('active'));

  // Activer l'onglet sélectionné
  const activeButton = document.querySelector(`[data-tab="${tabName}"]`);
  const activePane = document.getElementById(`${tabName}-tab`);

  if (activeButton) {
    activeButton.classList.add('active');
    console.log('Activated button for tab:', tabName);
  } else {
    console.error('Button not found for tab:', tabName);
  }

  if (activePane) {
    activePane.classList.add('active');
    console.log('Activated pane for tab:', tabName);
  } else {
    console.error('Pane not found for tab:', tabName);
  }
}

// Chargement des préférences générales
async function loadPreferences() {
  try {
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed', 'geminiApiKey', 'googleSearchApiKey', 'googleSearchEngineId', 'promptHistory']);
    const theme = result.theme || 'dark';
    const sidebarCollapsed = result.sidebarCollapsed || false;
    const geminiApiKey = result.geminiApiKey || '';
    const googleApiKey = result.googleSearchApiKey || '';
    const searchEngineId = result.googleSearchEngineId || '';
    const history = result.promptHistory || {};
    const historySettings = history.settings || { enabled: false, retentionDays: 30 };

    themeSelect.value = theme;
    sidebarCollapsedCheckbox.checked = sidebarCollapsed;
    if (geminiApiKeyInput) {
      geminiApiKeyInput.value = geminiApiKey;
    }
    if (googleApiKeyInput) {
      googleApiKeyInput.value = googleApiKey;
    }
    if (searchEngineIdInput) {
      searchEngineIdInput.value = searchEngineId;
    }
    if (historyEnabledCheckbox) {
      historyEnabledCheckbox.checked = historySettings.enabled;
    }
    if (historyRetentionSelect) {
      historyRetentionSelect.value = String(historySettings.retentionDays);
    }

    // Appliquer le thème
    document.body.classList.toggle('light-theme', theme === 'light');
  } catch (e) {
    console.error('Erreur lors du chargement des préférences:', e);
  }
}

// Chargement et application des préférences globales (thème et état de la sidebar)
async function loadGlobalPreferences() {
  try {
    console.log('Loading global preferences...');
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed']);
    const theme = result.theme || 'dark';
    const sidebarCollapsed = result.sidebarCollapsed || false;

    console.log('Applying theme:', theme);
    // Apply theme to body (already done in loadPreferences, but ensuring it's applied)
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

// Chargement des prompts de résumé
async function loadSummaryPrompts() {
  try {
    currentPrompts = await getSummaryPrompts();
    originalPrompts = JSON.parse(JSON.stringify(currentPrompts)); // Copie profonde
    renderPrompts();
  } catch (e) {
    console.error('Erreur lors du chargement des prompts:', e);
  }
}

// Rendu des prompts
function renderPrompts() {
  promptsList.innerHTML = '';

  currentPrompts.forEach((prompt, index) => {
    const promptElement = createPromptElement(prompt, index);
    promptsList.appendChild(promptElement);
  });
}

// Création d'un élément prompt
function createPromptElement(prompt, index) {
  const template = promptTemplate.content.cloneNode(true);
  const promptItem = template.querySelector('.prompt-item');

  const nameInput = promptItem.querySelector('.prompt-name');
  const templateTextarea = promptItem.querySelector('.prompt-template');
  const descriptionInput = promptItem.querySelector('.prompt-description');
  const maxCharsInput = promptItem.querySelector('.prompt-max-chars');
  const deleteBtn = promptItem.querySelector('.delete-prompt-btn');

  nameInput.value = prompt.name || '';
  templateTextarea.value = prompt.prompt || '';
  descriptionInput.value = prompt.description || '';
  maxCharsInput.value = prompt.maxCharacters || 1000;

  // Événements
  nameInput.addEventListener('input', () => updatePrompt(index, 'name', nameInput.value));
  templateTextarea.addEventListener('input', () => updatePrompt(index, 'prompt', templateTextarea.value));
  descriptionInput.addEventListener('input', () => updatePrompt(index, 'description', descriptionInput.value));
  // Validation différée (debounce) pour ne pas déranger la saisie
  const validateMaxChars = debounce((inputElement, index) => {
    let value = parseInt(inputElement.value);
    if (isNaN(value) || value < 500) {
      inputElement.value = 500;
      updatePrompt(index, 'maxCharacters', 500);
      showNotification('Le nombre minimum de caractères est 500 pour assurer la cohérence du résumé.', 'warning');
    } else if (value > 10000) {
      inputElement.value = 10000;
      updatePrompt(index, 'maxCharacters', 10000);
      showNotification('Le nombre maximum de caractères est 10000 pour éviter des résumés trop longs.', 'warning');
    }
  }, 2000);

  maxCharsInput.addEventListener('input', () => {
    // Mise à jour simple sans validation intrusive
    const value = parseInt(maxCharsInput.value) || 1000;
    updatePrompt(index, 'maxCharacters', value);
    // Validation différée si l'utilisateur s'arrête de taper
    validateMaxChars(maxCharsInput, index);
  });
  maxCharsInput.addEventListener('blur', () => {
    let value = parseInt(maxCharsInput.value);
    if (isNaN(value) || value < 500) {
      maxCharsInput.value = 500;
      updatePrompt(index, 'maxCharacters', 500);
      showNotification('Le nombre minimum de caractères est 500 pour assurer la cohérence du résumé.', 'warning');
    } else if (value > 10000) {
      maxCharsInput.value = 10000;
      updatePrompt(index, 'maxCharacters', 10000);
      showNotification('Le nombre maximum de caractères est 10000 pour éviter des résumés trop longs.', 'warning');
    }
  });
  deleteBtn.addEventListener('click', () => deletePrompt(index));

  return promptItem;
}

// Mise à jour d'un prompt
function updatePrompt(index, field, value) {
  if (currentPrompts[index]) {
    currentPrompts[index][field] = value;
  }
}

// Suppression d'un prompt
function deletePrompt(index) {
  if (currentPrompts.length > 1) { // Garder au moins un prompt
    currentPrompts.splice(index, 1);
    renderPrompts();
  } else {
    alert('Vous devez garder au moins un prompt de résumé.');
  }
}

// Ajout d'un nouveau prompt
function addNewPrompt() {
  const newPrompt = {
    id: `custom-${Date.now()}`,
    name: 'Nouveau prompt',
    prompt: 'Résume le texte suivant:\n\n{texte}',
    description: 'Description du nouveau prompt'
  };

  currentPrompts.push(newPrompt);
  renderPrompts();

  // Focus sur le nouveau prompt
  setTimeout(() => {
    const promptItems = promptsList.querySelectorAll('.prompt-item');
    const lastItem = promptItems[promptItems.length - 1];
    const nameInput = lastItem.querySelector('.prompt-name');
    nameInput.focus();
    nameInput.select();
  }, 100);
}

// Réinitialisation des prompts
function resetPrompts() {
  if (confirm('Êtes-vous sûr de vouloir réinitialiser tous les prompts aux valeurs par défaut ?')) {
    currentPrompts = JSON.parse(JSON.stringify(DEFAULT_SUMMARY_PROMPTS));
    renderPrompts();
  }
}

// Gestion du changement de thème
function handleThemeChange() {
  const theme = themeSelect.value;
  document.body.classList.toggle('light-theme', theme === 'light');
}

// Sauvegarde des préférences
async function savePreferences() {
  try {
    // Sauvegarder les préférences générales
    const theme = themeSelect.value;
    const sidebarCollapsed = sidebarCollapsedCheckbox.checked;
    const geminiApiKey = geminiApiKeyInput ? geminiApiKeyInput.value.trim() : '';
    const googleApiKey = googleApiKeyInput ? googleApiKeyInput.value.trim() : '';
    const searchEngineId = searchEngineIdInput ? searchEngineIdInput.value.trim() : '';

    // Sauvegarder les paramètres d'historique
    const historyEnabled = historyEnabledCheckbox ? historyEnabledCheckbox.checked : false;
    const historyRetention = historyRetentionSelect ? parseInt(historyRetentionSelect.value) : 30;
    
    const result = await chrome.storage.local.get(['promptHistory']);
    const history = result.promptHistory || { historyEntries: [] };
    history.settings = {
      enabled: historyEnabled,
      retentionDays: historyRetention,
      lastCleanup: Date.now()
    };

    await chrome.storage.local.set({
      theme,
      sidebarCollapsed,
      geminiApiKey,
      googleSearchApiKey: googleApiKey,
      googleSearchEngineId: searchEngineId,
      promptHistory: history
    });

    // Appliquer immédiatement les changements à la page actuelle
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
    }

    // Sauvegarder les prompts de résumé
    // Sécuriser: s'assurer que chaque template contient le placeholder {texte}
    // et que maxCharacters est dans les limites
    const sanitizedPrompts = currentPrompts.map(p => {
      let promptText = p.prompt || '';
      if (!promptText.includes('{texte}')) {
        // Ajouter le placeholder à la fin si absent
        promptText = `${promptText}\n\n{texte}`.trim();
      }
      
      // Valider et corriger maxCharacters
      let maxChars = p.maxCharacters || 1000;
      if (maxChars < 500) maxChars = 500;
      if (maxChars > 10000) maxChars = 10000;
      
      return { ...p, prompt: promptText, maxCharacters: maxChars };
    });

    // Avertir si des corrections ont été appliquées
    const correctedCount = sanitizedPrompts.filter((p, i) => p.prompt !== (currentPrompts[i].prompt || '')).length;
    const charLimitCorrections = sanitizedPrompts.filter((p, i) => p.maxCharacters !== (currentPrompts[i].maxCharacters || 1000)).length;

    await setSummaryPrompts(sanitizedPrompts);
    currentPrompts = sanitizedPrompts;
    originalPrompts = JSON.parse(JSON.stringify(currentPrompts));

    // Notification de succès
  const baseMsg = 'Préférences sauvegardées avec succès !';
  const templateFixMsg = correctedCount > 0 ? ` (${correctedCount} modèle(s) corrigé(s) pour inclure {texte})` : '';
  const charLimitMsg = charLimitCorrections > 0 ? ` (${charLimitCorrections} limite(s) de caractères corrigée(s) pour respecter 500-10000)` : '';
  showNotification(baseMsg + templateFixMsg + charLimitMsg, 'success');

  } catch (e) {
    console.error('Erreur lors de la sauvegarde:', e);
    showNotification('Erreur lors de la sauvegarde des préférences.', 'error');
  }
}

// Annulation des changements
function cancelChanges() {
  if (hasUnsavedChanges()) {
    if (!confirm('Vous avez des changements non sauvegardés. Voulez-vous vraiment annuler ?')) {
      return;
    }
  }

  // Restaurer les valeurs originales
  currentPrompts = JSON.parse(JSON.stringify(originalPrompts));
  renderPrompts();
  loadPreferences();
}

// Vérification des changements non sauvegardés
function hasUnsavedChanges() {
  // Vérifier les prompts
  if (JSON.stringify(currentPrompts) !== JSON.stringify(originalPrompts)) {
    return true;
  }

  // Vérifier les préférences générales
  const currentTheme = themeSelect.value;
  const currentSidebarCollapsed = sidebarCollapsedCheckbox.checked;

  // Ces valeurs devraient être comparées avec les valeurs originales chargées
  return false; // Pour l'instant, on considère qu'il y a toujours des changements potentiels
}

// Affichage d'une notification
function showNotification(message, type = 'info') {
  // Créer l'élément de notification
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
    ${message}
  `;

  // Ajouter au DOM
  document.body.appendChild(notification);

  // Animation d'entrée
  setTimeout(() => notification.classList.add('show'), 100);

  // Suppression automatique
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

// Initialisation de l'œil animé pour la clé API
function initAnimatedEye(eye, input) {
  const pupil = eye.querySelector('.pupil');
  if (!pupil) return;

  let center = { x: 0, y: 0 };
  let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function updateCenter() {
    const r = eye.getBoundingClientRect();
    center.x = r.left + r.width / 2;
    center.y = r.top + r.height / 2;
  }
  updateCenter();
  window.addEventListener('resize', updateCenter);
  window.addEventListener('scroll', updateCenter, { passive: true });

  // Suivre le curseur
  function movePupil(clientX, clientY) {
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    const angle = Math.atan2(dy, dx);
    const dist = Math.hypot(dx, dy);
    const max = parseFloat(getComputedStyle(document.documentElement)
                 .getPropertyValue('--pupil-max')) || 12;
    const m = Math.min(dist, max);
    const tx = Math.cos(angle) * m;
    const ty = Math.sin(angle) * m;
    eye.style.setProperty('--dx', `${tx}px`);
    eye.style.setProperty('--dy', `${ty}px`);
  }

  // Tracking du pointeur
  function onPointerMove(e) {
    if (reduceMotion) return;
    const x = e.clientX ?? (e.touches && e.touches[0]?.clientX);
    const y = e.clientY ?? (e.touches && e.touches[0]?.clientY);
    if (x != null && y != null) movePupil(x, y);
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // Retour au centre quand on quitte la fenêtre
  window.addEventListener('pointerleave', () => {
    eye.style.setProperty('--dx', '0px');
    eye.style.setProperty('--dy', '0px');
  });

  // Toggle afficher/masquer la clé API + clin d'œil
  eye.addEventListener('click', () => {
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(isHidden));
    eye.setAttribute('aria-label', isHidden ? 'Masquer la clé API' : 'Afficher la clé API');
    eye.title = isHidden ? 'Masquer la clé API' : 'Afficher la clé API';
    eye.classList.add('wink');
    setTimeout(() => eye.classList.remove('wink'), 250);
  });

  // Clignements aléatoires
  let blinkTimer = null;
  function scheduleBlink() {
    if (reduceMotion) return;
    const next = 2000 + Math.random() * 4000; // 2s–6s
    blinkTimer = setTimeout(() => {
      eye.classList.add('blink');
      setTimeout(() => {
        eye.classList.remove('blink');
        scheduleBlink();
      }, 250); // Clignement plus lent
    }, next);
  }
  scheduleBlink();

  // Mise à jour du centre lors du redimensionnement
  const ro = new ResizeObserver(updateCenter);
  ro.observe(eye);
}

// Export de toutes les données utilisateur
async function exportAllUserData() {
  try {
    console.log('Starting full data export...');
    
    // Récupérer toutes les données du storage
    const allData = await chrome.storage.local.get(null);
    
    // Créer l'objet d'export avec métadonnées
    const exportData = {
      exportInfo: {
        extensionName: 'Prompt Saver',
        exportDate: new Date().toISOString(),
        version: '1.0.0'
      },
      userData: allData
    };

    // Créer le fichier de téléchargement
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    // Créer un nom de fichier avec la date
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    const filename = `prompt-saver-backup-${dateStr}-${timeStr}.json`;
    
    // Télécharger le fichier
    const url = URL.createObjectURL(dataBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('Data export completed successfully');
    alert('✅ Export terminé ! Votre fichier de sauvegarde a été téléchargé.');
    
  } catch (error) {
    console.error('Error exporting data:', error);
    alert('❌ Erreur lors de l\'export des données. Consultez la console pour plus d\'informations.');
  }
}

// Import des données utilisateur
async function handleDataImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  // Vérifier le type de fichier
  if (!file.name.endsWith('.json')) {
    alert('❌ Veuillez sélectionner un fichier JSON d\'export Prompt Saver.');
    return;
  }

  // Confirmation avant import
  const confirmImport = confirm(
    '⚠️ ATTENTION ⚠️\n\n' +
    'Cette action va remplacer TOUTES vos données actuelles par celles du fichier d\'import :\n' +
    '• Tous vos prompts personnalisés\n' +
    '• Vos prompts de résumé\n' +
    '• Votre clé API Gemini\n' +
    '• Toutes vos préférences\n' +
    '• Vos sources sauvegardées\n\n' +
    'Voulez-vous vraiment continuer ?'
  );

  if (!confirmImport) {
    // Réinitialiser l'input
    importDataInput.value = '';
    return;
  }

  try {
    console.log('Starting data import...');
    
    // Lire le fichier
    const fileContent = await readFileAsText(file);
    const importData = JSON.parse(fileContent);
    
    // Vérifier la structure du fichier
    if (!importData.exportInfo || !importData.userData) {
      throw new Error('Format de fichier invalide. Ce n\'est pas un fichier d\'export Prompt Saver.');
    }

    // Vérifier que c'est bien un export Prompt Saver
    if (importData.exportInfo.extensionName !== 'Prompt Saver') {
      throw new Error('Ce fichier ne provient pas de Prompt Saver.');
    }

    // Vider le storage actuel et importer les nouvelles données
    await chrome.storage.local.clear();
    await chrome.storage.local.set(importData.userData);
    
    console.log('Data import completed successfully');
    
    // Message de succès avec les détails
    const exportDate = new Date(importData.exportInfo.exportDate).toLocaleString('fr-FR');
    alert(
      '✅ Import terminé avec succès !\n\n' +
      `Données importées du : ${exportDate}\n\n` +
      'La page va se recharger pour appliquer les changements.'
    );
    
    // Recharger la page pour appliquer les changements
    window.location.reload();
    
  } catch (error) {
    console.error('Error importing data:', error);
    alert(`❌ Erreur lors de l'import :\n${error.message}`);
  }
  
  // Réinitialiser l'input
  importDataInput.value = '';
}

// Fonction utilitaire pour lire un fichier comme texte
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error('Erreur lors de la lecture du fichier'));
    reader.readAsText(file);
  });
}