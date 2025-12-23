// Event wiring for the popup. This module attaches DOM listeners and delegates to
// provided callbacks and UI helpers. Keep it stateless; use the provided data bridge.

import * as popupState from './state.js';
import { getUtilsReference } from '../services/utilsReference.js';

export function wireEvents({ elements, ui, data, fns }) {
  const {
    promptTypeSelect, existingPromptsDiv, submitBtn, addPromptBtn, savePromptBtn,
    themeToggleBtn, aiTypeSelect, temporaryChatContainer, openNewTabContainer,
    openNewTabCheckbox, downloadPromptsBtn, uploadPromptsBtn, uploadPromptsInput,
    modelContainer, promptContentArea, charCounter, toggleHelpBtn, helpPanel,
    sidebar, sidebarToggle, content, navLinks, urlScrapingContainer, urlInput,
    addUrlBtn, urlList, urlMappings, urlMappingList, urlActions, scrapeUrlsBtn,
    scrapedContentPreview, scrapedContentList, clearScrapedBtn, progressContainer,
    progressText, progressFill, progressDetails, cancelScrapingBtn, urlReminder,
    urlCount, missingUrls,
    fileInput, addFileBtn, fileList
  } = elements;

  const {
    addUrl, removeUrl, editUrl, moveUrlUp, moveUrlDown, scrapeSingleUrl,
    addFiles, removeFile,
    saveState, savePromptFormState, cancelScrapingAction
  } = fns;

  // Basic UI toggles ---------------------------------------------------------
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', async () => {
      const isLight = document.body.classList.toggle('light-theme');
      await popupState.setTheme(isLight ? 'light' : 'dark');
    });
  }

  if (aiTypeSelect) {
    aiTypeSelect.addEventListener('change', () => {
      const aiType = aiTypeSelect.value;
      if (aiType === 'chatgpt') {
        temporaryChatContainer.style.display = 'block';
        openNewTabContainer.style.display = 'block';
        urlScrapingContainer.style.display = 'block';
      } else if (aiType === 'notebooklm') {
        temporaryChatContainer.style.display = 'none';
        openNewTabContainer.style.display = 'none';
        urlScrapingContainer.style.display = 'none';
      } else if (aiType === 'perplexity') {
        temporaryChatContainer.style.display = 'none';
        openNewTabContainer.style.display = 'block';
        urlScrapingContainer.style.display = 'block';
      } else {
        temporaryChatContainer.style.display = 'none';
        openNewTabContainer.style.display = 'block';
        urlScrapingContainer.style.display = 'block';
      }
      ui.updateCharCounter?.();
      // Persist AI selection immediately for reliability
      saveState && saveState();
    });
  }

  if (toggleHelpBtn && helpPanel) {
    toggleHelpBtn.addEventListener('click', () => {
      const isHidden = helpPanel.classList.toggle('help-panel-hidden');
      toggleHelpBtn.textContent = isHidden ? 'Afficher' : 'Masquer';
    });
  }

  if (sidebarToggle && sidebar && content) {
    sidebarToggle.addEventListener('click', async () => {
      const isCollapsed = sidebar.classList.toggle('collapsed');
      content.classList.toggle('sidebar-collapsed', isCollapsed);
      const icon = sidebarToggle.querySelector('i');
      if (icon) icon.className = isCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';

      // Save sidebar collapsed state to global preferences
      try {
        await chrome.storage.local.set({ sidebarCollapsed: isCollapsed });
        console.log('Sidebar collapsed state saved:', isCollapsed);
      } catch (e) {
        console.error('Error saving sidebar collapsed state:', e);
      }

      setTimeout(() => saveState && saveState(), 100);
    });
  }

  // Navigation and lifecycle -------------------------------------------------
  if (navLinks && navLinks.forEach) {
    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        saveState && saveState();
        savePromptFormState && savePromptFormState();
      });
    });
  }

  window.addEventListener('blur', () => saveState && saveState());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveState && saveState();
      savePromptFormState && savePromptFormState();
    }
  });

  // URL inputs ---------------------------------------------------------------
  if (addUrlBtn) {
    addUrlBtn.addEventListener('click', () => {
      if (urlInput) {
        const url = urlInput.value?.trim();
        if (url) addUrl(url);
      }
    });
  }
  if (urlInput) {
    urlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const url = urlInput.value?.trim();
        if (url) addUrl(url);
      }
    });
  }

  // File inputs --------------------------------------------------------------
  if (addFileBtn && fileInput) {
    addFileBtn.addEventListener('click', () => {
      fileInput.click();
    });
  }
  if (fileInput) {
    fileInput.addEventListener('change', async () => {
      await addFiles(fileInput);
    });
  }

  // Prompt content live updates ---------------------------------------------
  if (promptContentArea) {
    promptContentArea.addEventListener('input', () => {
      ui.updateCharCounter?.();
      // Persist text edits to ensure restoration after reload/navigation
      saveState && saveState();
      // The checkUrlPlaceholders side-effect is inside popup.js through helpers
      // and wrapped via window.addUrl/removeUrl hooks; UI module only updates counter here.
    });
  }

  // Cancel scraping flow -----------------------------------------------------
  if (cancelScrapingBtn) {
    cancelScrapingBtn.addEventListener('click', () => {
      cancelScrapingAction && cancelScrapingAction();
    });
  }

  // Clear scraped content ----------------------------------------------------
  if (clearScrapedBtn) {
    clearScrapedBtn.addEventListener('click', () => {
      data.scrapedData = [];
      ui.updateUrlMappings?.();
      ui.updateScrapedContentPreview?.();
      ui.updateCharCounter?.();
      saveState && saveState();
    });
  }

  // Submit to AI -------------------------------------------------------------
  if (submitBtn) {
    submitBtn.addEventListener('click', async () => {
      try {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Envoi...';

        const aiType = aiTypeSelect?.value;
        if (!aiType) {
          alert('Veuillez choisir une IA dans la liste avant envoi.');
          submitBtn.disabled = false;
          submitBtn.textContent = "Envoyer à l'IA";
          return;
        }
        const openNewTab = !!openNewTabCheckbox?.checked;
        const temporaryChatEl = document.getElementById('temporary-chat');
        const isTemporary = !!(temporaryChatEl && temporaryChatEl.checked);

        // Load selected prompt (if any)
        const promptType = promptTypeSelect?.value;
        const prompts = await popupState.getPrompts();
        const selectedPrompt = prompts.find(p => p.id === promptType);
        const modelStr = selectedPrompt ? String(selectedPrompt.model || selectedPrompt.description || '') : '';

        // Start from user content or model
        let finalPrompt = (promptContentArea?.value && promptContentArea.value.trim()) ? promptContentArea.value : modelStr;

        // Replace [élémentX] sequentially
        const elementMatches = (finalPrompt.match(/\[élément\d*\]/gi) || []);
        for (let i = 0; i < elementMatches.length; i++) {
          const match = elementMatches[i];
          const elementNumber = i + 1;
          const value = document.getElementById(`element${elementNumber}`)?.value?.trim();
          if (!value) {
            alert(`Veuillez entrer l'élément ${elementNumber} !`);
            submitBtn.disabled = false;
            submitBtn.textContent = 'Envoyer à l\'IA';
            return;
          }
          finalPrompt = finalPrompt.replace(match, value);
        }

        // Replace {{name}}
        finalPrompt = finalPrompt.replace(/\{\{\s*([a-zA-Z0-9_À-ÿ-]+)\s*\}\}/g, (m, name) => {
          const val = document.getElementById(`ph_${name}`)?.value?.trim();
          if (!val) throw new Error(`Veuillez renseigner le paramètre: ${name}`);
          return val;
        });

        // Replace [UTILS] placeholders with the reference file content
        if (finalPrompt.includes('[UTILS]')) {
          try {
            const utilsReference = await getUtilsReference();
            finalPrompt = finalPrompt.replace(/\[UTILS\]/g, utilsReference);
          } catch (loadError) {
            console.error('Erreur lors du chargement de la reference UTILS:', loadError);
            throw new Error('Impossible de charger la reference [UTILS].');
          }
        }

        // If [URLX] placeholders exist, ensure scrapedData matches URLs count
        const hasUrlPlaceholders = /\[URL\d+\]/.test(finalPrompt);
        if (hasUrlPlaceholders && data.urls.length > 0 && data.scrapedData.length !== data.urls.length) {
          alert("Le nombre de données scrapées ne correspond pas au nombre d'URLs. Veuillez re-scraper.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Envoyer à l'IA";
          return;
        }

        // Replace [URL1], [URL2], ... with content based on selected stage
        data.scrapedData.forEach((item, index) => {
          const placeholder = `[URL${index + 1}]`;
          if (finalPrompt.includes(placeholder)) {
            const safePlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            let replacement = item.content || '';
            const stage = item.selectedStage || 'RAW';
            if (stage === 'SUMMARY' && item.summary) replacement = item.summary;
            else if (stage === 'RAW' && item.originalContent) replacement = item.originalContent;
            finalPrompt = finalPrompt.replace(new RegExp(safePlaceholder, 'g'), replacement);
          }
        });

        // Replace [FILE1], [FILE2], ... with file content or summary
        if (data.files && data.files.length > 0) {
          data.files.forEach((file, index) => {
            const placeholder = `[FILE${index + 1}]`;
            if (finalPrompt.includes(placeholder)) {
              const safePlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              let replacement = '';
              // Use summary if available and useMode is SUMMARY
              if (file.useMode === 'SUMMARY' && file.summary) {
                replacement = file.summary;
              } else {
                replacement = file.content || '';
              }
              finalPrompt = finalPrompt.replace(new RegExp(safePlaceholder, 'g'), replacement);
            }
          });
        }

        // Save to history if enabled
        const historySettings = await popupState.getHistorySettings();
        if (historySettings.enabled) {
          try {
            // Extract element values
            const elementValues = {};
            document.querySelectorAll('[id^="element"]').forEach(input => {
              const number = input.id.replace('element', '');
              elementValues[number] = input.value || '';
            });
            
            // Extract param values
            const paramValues = {};
            document.querySelectorAll('[id^="ph_"]').forEach(input => {
              const name = input.id.replace('ph_', '');
              paramValues[name] = input.value || '';
            });
            
            // Build history entry
            const historyEntry = {
              id: 'hist_' + Date.now(),
              timestamp: Date.now(),
              aiType: aiType,
              promptTemplate: {
                id: promptType || 'custom',
                label: selectedPrompt?.label || 'Prompt personnalisé'
              },
              finalPrompt: finalPrompt,
              charCount: finalPrompt.length,
              inputs: {
                elements: elementValues,
                params: paramValues,
                urls: data.urls.map((url, i) => ({
                  index: i + 1,
                  url: url,
                  selectedStage: data.scrapedData[i]?.selectedStage || 'RAW',
                  contentLength: data.scrapedData[i]?.length || 0
                })),
                files: data.files.map((file, i) => ({
                  index: i + 1,
                  name: file.name,
                  useMode: file.useMode || 'RAW',
                  contentLength: file.length || 0
                })),
                utilsUsed: (promptContentArea?.value || '').includes('[UTILS]')
              },
              options: {
                openNewTab: openNewTab,
                temporaryChat: isTemporary
              }
            };
            
            await popupState.addHistoryEntry(historyEntry);
            await popupState.cleanOldEntries();
          } catch (historyError) {
            console.error('Error saving to history:', historyError);
            // Don't block submission if history fails
          }
        }

        chrome.runtime.sendMessage({
          action: 'openChat',
          prompt: finalPrompt,
          temporary: isTemporary,
          aiType: aiType,
          openNewTab: openNewTab
        });

        submitBtn.disabled = false;
        submitBtn.textContent = "Envoyer à l'IA";
      } catch (error) {
        console.error('Erreur:', error);
        alert(`Erreur: ${error.message}`);
        submitBtn.disabled = false;
        submitBtn.textContent = "Envoyer à l'IA";
      }
    });
  }
}
