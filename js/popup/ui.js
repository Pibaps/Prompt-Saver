// UI renderers for the popup
import { showProgressBar as showProgressBarUtil, updateProgressBar as updateProgressBarUtil, extractPlaceholders } from './helpers.js';
import { getPrompts } from './state.js';
import { formatFileSize, getFileIcon } from '../services/fileManager.js';
import { getUtilsReference } from '../services/utilsReference.js';
// import { getSummaryPrompts } from '../services/summarization.js'; // REMOVED from main page, kept in sources page

export function createUI({ elements, data }) {
  const { urlMappingList, urlMappings, scrapedContentList, scrapedContentPreview, charCounter, promptContentArea, aiTypeSelect, promptTypeSelect, urlList, fileList } = elements;

  // Limits per AI
  const charLimits = {
    'chatgpt': 45000,
    'gemini': 45000,
    'perplexity': 45000,
    'notebooklm': 2000
  };

  let utilsReferenceLengthCache = null;

  async function ensureUtilsReferenceLength() {
    if (utilsReferenceLengthCache !== null) {
      return utilsReferenceLengthCache;
    }

    try {
      const reference = await getUtilsReference();
      utilsReferenceLengthCache = reference.length;
    } catch (error) {
      console.error('Impossible de recuperer la reference UTILS pour le compteur:', error);
      utilsReferenceLengthCache = 0;
    }

    return utilsReferenceLengthCache;
  }

  async function getUtilsContribution(text) {
    if (!text) {
      return 0;
    }
    const matches = text.match(/\[UTILS\]/g);
    if (!matches || matches.length === 0) {
      return 0;
    }
    const length = await ensureUtilsReferenceLength();
    return length * matches.length;
  }

  // Helper to set counter classes
  function updateCounterClasses(currentLength, limit) {
    if (!charCounter) return;
    charCounter.classList.remove('warning', 'error');
    if (currentLength > limit * 0.9) {
      charCounter.classList.add('warning');
    }
    if (currentLength > limit) {
      charCounter.classList.add('error');
    }
  }

  // Render URL -> [URLX] mappings
  function updateUrlMappings() {
    if (!urlMappingList || !urlMappings) return;
    urlMappingList.innerHTML = '';

    if (data.scrapedData.length === 0) {
      urlMappings.style.display = 'none';
      return;
    }

    urlMappings.style.display = 'block';

    data.scrapedData.forEach((item, index) => {
      const mappingItem = document.createElement('div');
      mappingItem.className = `url-mapping-item${item.error ? ' error' : ''}`;
      const placeholder = `[URL${index + 1}]`;
      const status = item.error ? 'Erreur' : `${item.length || 0} caractères`;
      mappingItem.innerHTML = `
        <strong>${placeholder}</strong> → ${item.title}<br>
        <small>${item.url} (${status})</small>
      `;
      urlMappingList.appendChild(mappingItem);
    });
  }

  // Render scraped content preview list
  function updateScrapedContentPreview(callbacks) {
    if (!scrapedContentList || !scrapedContentPreview) return;

    scrapedContentList.innerHTML = '';

    if (data.scrapedData.length === 0) {
      scrapedContentPreview.style.display = 'none';
      return;
    }

    const successful = data.scrapedData.filter(d => !d.error);
    if (successful.length === 0) {
      scrapedContentPreview.style.display = 'none';
      return;
    }

    scrapedContentPreview.style.display = 'block';

    successful.forEach((item) => {
      const urlIndex = data.urls.findIndex(u => u === item.url);
      const url = item.url;
      const isYouTube = !!item.isYouTube;

      let faviconHtml = '';
      if (item.favicon) {
        faviconHtml = `<img src="${item.favicon}" class="scraped-content-favicon" alt="favicon" onerror="this.style.display='none'">`;
      } else if (isYouTube) {
        faviconHtml = `<img src="https://www.youtube.com/favicon.ico" class="scraped-content-favicon" alt="YouTube">`;
      }

      // Stage selector (RAW/COMPRESSED/SUMMARY when available)
      const stages = [];
      stages.push({ key: 'RAW', label: 'Scrap brut' });
      const stageCompressionActive = (item.compressionLevel && item.compressionLevel !== 'NONE' && item.originalLength > (item.length || 0));
      if (stageCompressionActive) stages.push({ key: 'COMPRESSED', label: 'Compressé' });
      if (item.summary) stages.push({ key: 'SUMMARY', label: 'Résumé' });
      const selectedStage = item.selectedStage && stages.find(s => s.key === item.selectedStage) ? item.selectedStage : stages[stages.length-1]?.key || 'RAW';
      item.selectedStage = selectedStage;
      const stageOptions = stages.map(s => `<option value="${s.key}" ${s.key===selectedStage?'selected':''}>${s.label}</option>`).join('');

      // Compression info
      const compressionLevel = item.compressionLevel || 'NONE';
      const originalLength = item.originalLength || item.content?.length || item.length || 0;
      const currentLength = item.compressedContent?.length || item.length || 0;
      const compressionActive = compressionLevel !== 'NONE' && originalLength > currentLength;
      
      let compressionBadge = '';
      if (compressionActive) {
        const reductionPercent = Math.round(((originalLength - currentLength) / originalLength) * 100);
        compressionBadge = `<span class="compact-badge" title="Compression: ${getCompressionLevelLabel(compressionLevel)} (-${reductionPercent}%)">
          <i class="fas fa-compress"></i> ${getCompressionLevelLabel(compressionLevel)}
        </span>`;
      }

      let summaryBadge = '';
      if (item.summary) {
        summaryBadge = `<span class="compact-badge" title="Résumé disponible">
          <i class="fas fa-file-alt"></i> Résumé
        </span>`;
      }

      // Compute display length based on selected stage
      const displayLength = computeItemLengthForStage(item, selectedStage);

      const contentItem = document.createElement('div');
      contentItem.className = 'scraped-content-item-compact';
      contentItem.setAttribute('data-url', url);
      contentItem.innerHTML = `
        <div class="compact-header">
          ${faviconHtml}
          <a href="${url}" target="_blank" class="compact-url" title="${url}">
            <span class="compact-url-text">${url}</span>
          </a>
          <span class="compact-chars">${Number(displayLength || 0).toLocaleString()} car.</span>
        </div>
        <div class="compact-info">
          ${compressionBadge}
          ${summaryBadge}
          <div class="compact-stage">
            <label><i class="fas fa-layer-group"></i> Stade:</label>
            <select class="stage-select" data-url="${url}">${stageOptions}</select>
          </div>
        </div>
      `;
      scrapedContentList.appendChild(contentItem);
    });

  // Wire up compression events
    if (callbacks && callbacks.applyCompression) {
      scrapedContentList.querySelectorAll('.apply-compression-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          if (!e.currentTarget) return;
          const url = e.currentTarget.dataset.url;
          const select = scrapedContentList.querySelector(`.compression-select[data-url="${url}"]`);
          if (select) {
            callbacks.applyCompression(url, select.value);
          }
        });
      });

      scrapedContentList.querySelectorAll('.global-compression-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          if (!e.currentTarget) return;
          const level = e.currentTarget.dataset.level;
          callbacks.applyCompressionToAll(level);
        });
      });
    }

    // Wire up stage selection
    if (callbacks && callbacks.setSelectedStage) {
      scrapedContentList.querySelectorAll('.stage-select').forEach(sel => {
        sel.addEventListener('change', (e) => {
          const url = e.currentTarget.dataset.url;
          const value = e.currentTarget.value;
          callbacks.setSelectedStage(url, value);
          // Mettre à jour le compteur local de l'item et le compteur global
          updateCompactCharsFor(url);
          updateCharCounter();
        });
      });
    }

    // Load summary prompts and wire up summary events - REMOVED from main page, kept in sources page
  }

  // Compute item length for a given stage
  function computeItemLengthForStage(item, stage) {
    const rawLen = item.originalLength || item.content?.length || item.length || 0;
    const compressedLen = item.compressedContent?.length || (item.compressionLevel && item.compressionLevel !== 'NONE' ? (item.length || 0) : 0);
    const summaryLen = item.summary?.length || 0;
    switch (stage) {
      case 'RAW':
        return rawLen;
      case 'COMPRESSED':
        return compressedLen || rawLen;
      case 'SUMMARY':
        return summaryLen || rawLen;
      default:
        return rawLen;
    }
  }

  // Update the compact-chars display for a specific URL
  function updateCompactCharsFor(url) {
    if (!scrapedContentList) return;
    const itemEl = scrapedContentList.querySelector(`.scraped-content-item-compact[data-url="${CSS.escape(url)}"]`);
    if (!itemEl) return;
    const charsEl = itemEl.querySelector('.compact-chars');
    const item = data.scrapedData.find(d => d.url === url);
    if (!charsEl || !item) return;
    const stage = item.selectedStage || 'RAW';
    const length = computeItemLengthForStage(item, stage);
    charsEl.textContent = `${Number(length || 0).toLocaleString()} car.`;
  }

  // Helper to get compression level label
  function getCompressionLevelLabel(level) {
    switch(level) {
      case 'LIGHT': return 'Légère';
      case 'MEDIUM': return 'Moyenne';
      case 'AGGRESSIVE': return 'Agressive';
      case 'AUTO': return 'Auto';
      default: return 'Aucune';
    }
  }

  // Character counter across prompt + scraped content
  async function updateCharCounter() {
    if (!promptContentArea || !charCounter) return;

    const aiType = aiTypeSelect?.value;
    const limit = charLimits[aiType] || 45000;

    const promptType = promptTypeSelect?.value;
    
    // Get the current prompt text to check which placeholders are actually used
    const currentPromptText = promptContentArea.value;
    
    // Calculate lengths only for URLs that are actually used in the prompt
    const scrapedLength = data.scrapedData.reduce((sum, d, index) => {
      const placeholder = `[URL${index + 1}]`;
      // Only count if placeholder is in the prompt
      if (!currentPromptText.includes(placeholder)) return sum;
      
      // Use the selected stage to compute the effective length
      const stage = d.selectedStage || 'RAW';
      let contentLength = 0;
      if (stage === 'COMPRESSED' && (d.compressedContent || (d.compressionLevel && d.compressionLevel !== 'NONE'))) {
        contentLength = d.compressedContent?.length || d.length || 0;
      } else if (stage === 'SUMMARY' && d.summary) {
        contentLength = d.summary.length;
      } else {
        contentLength = d.originalLength || d.content?.length || d.length || 0;
      }
      
      return sum + contentLength;
    }, 0);
    
    // Calculate file lengths only for files that are actually used
    const filesLength = (data.files || []).reduce((sum, f, index) => {
      const placeholder = `[FILE${index + 1}]`;
      // Only count if placeholder is in the prompt
      if (!currentPromptText.includes(placeholder)) return sum;
      
      // If file has a summary and useMode is SUMMARY, use summary length, else use content length
      if (f.useMode === 'SUMMARY' && f.summary) {
        return sum + (f.summary.length || 0);
      }
      return sum + (f.content?.length || 0);
    }, 0);
    
    if (!promptType) {
      const baseLength = promptContentArea.value.length;
      const utilsContribution = await getUtilsContribution(promptContentArea.value);
      const totalLength = baseLength + scrapedLength + filesLength + utilsContribution;
      charCounter.textContent = `${totalLength}/${limit}`;
      updateCounterClasses(totalLength, limit);
      return;
    }

    const prompts = await getPrompts();
    const selectedPrompt = prompts.find(p => p.id === promptType);
    if (!selectedPrompt) {
      const baseLength = promptContentArea.value.length;
      const utilsContribution = await getUtilsContribution(promptContentArea.value);
      const totalLength = baseLength + scrapedLength + filesLength + utilsContribution;
      charCounter.textContent = `${totalLength}/${limit}`;
      updateCounterClasses(totalLength, limit);
      return;
    }

    let finalPrompt = promptContentArea?.value || toModelString(selectedPrompt);

    const elementMatches = (finalPrompt.match(/\[élément\d*\]/gi) || []);
    for (let i = 0; i < elementMatches.length; i++) {
      const match = elementMatches[i];
      const elementNumber = i + 1;
      const elementValue = document.getElementById(`element${elementNumber}`)?.value.trim() || '';
      finalPrompt = finalPrompt.replace(match, elementValue);
    }

    const { mustaches } = extractPlaceholders(finalPrompt);
    mustaches.forEach(ph => {
      const name = ph.replace(/\{\{|\}\}/g, '').trim();
      const paramValue = document.getElementById(`ph_${name}`)?.value.trim() || '';
      finalPrompt = finalPrompt.replace(ph, paramValue);
    });

    // Recalculate scraped and files length based on finalPrompt (after template expansion)
    const finalScrapedLength = data.scrapedData.reduce((sum, d, index) => {
      const placeholder = `[URL${index + 1}]`;
      if (!finalPrompt.includes(placeholder)) return sum;
      
      const stage = d.selectedStage || 'RAW';
      let contentLength = 0;
      if (stage === 'COMPRESSED' && (d.compressedContent || (d.compressionLevel && d.compressionLevel !== 'NONE'))) {
        contentLength = d.compressedContent?.length || d.length || 0;
      } else if (stage === 'SUMMARY' && d.summary) {
        contentLength = d.summary.length;
      } else {
        contentLength = d.originalLength || d.content?.length || d.length || 0;
      }
      
      return sum + contentLength;
    }, 0);
    
    const finalFilesLength = (data.files || []).reduce((sum, f, index) => {
      const placeholder = `[FILE${index + 1}]`;
      if (!finalPrompt.includes(placeholder)) return sum;
      
      if (f.useMode === 'SUMMARY' && f.summary) {
        return sum + (f.summary.length || 0);
      }
      return sum + (f.content?.length || 0);
    }, 0);

    const utilsContribution = await getUtilsContribution(finalPrompt);
    const totalLength = finalPrompt.length + finalScrapedLength + finalFilesLength + utilsContribution;

    charCounter.textContent = `${totalLength}/${limit}`;
    updateCounterClasses(totalLength, limit);
  }

  // Render URL list with actions; callbacks provided by index
  function updateUrlList(callbacks) {
    if (!urlList) return;
    const { removeUrl, editUrl, moveUrlUp, moveUrlDown, scrapeSingleUrl } = callbacks;

    urlList.innerHTML = '';

    data.urls.forEach((url, index) => {
      const scrapedInfo = data.scrapedData.find(d => d.url === url);
      const favicon = scrapedInfo?.favicon || null;
      const isYouTube = scrapedInfo?.isYouTube || false;
      const isScraped = !!scrapedInfo && !!scrapedInfo.content && !scrapedInfo.error;
      const hasError = scrapedInfo?.error;
      const isCurrentlyScraping = data.isScrapingInProgress && data.currentScrapingUrl === url;

      let faviconHtml = '';
      if (favicon) {
        faviconHtml = `<img src="${favicon}" class="url-favicon" alt="favicon" onerror="this.style.display='none'">`;
      } else if (isYouTube) {
        faviconHtml = `<img src="https://www.youtube.com/favicon.ico" class="url-favicon" alt="YouTube">`;
      }

      let actionButtonHtml = '';
      if (isCurrentlyScraping) {
        actionButtonHtml = `<button class="scrape-single-btn scraping" disabled title="Scraping en cours...">
          <i class="fas fa-spinner fa-spin"></i>
        </button>`;
      } else if (isScraped && !hasError) {
        actionButtonHtml = `<button class="scrape-single-btn rescrape" data-index="${index}" title="Re-scraper cette URL">
          <i class="fas fa-redo"></i>
        </button>`;
      } else {
        actionButtonHtml = `<button class="scrape-single-btn scrape" data-index="${index}" title="Scraper cette URL">
          <i class="fas fa-spider"></i>
        </button>`;
      }

      let statusClass = '';
      if (isCurrentlyScraping) statusClass = 'scraping';
      else if (isScraped && !hasError) statusClass = 'scraped';
      else if (hasError) statusClass = 'error';

      const canMoveUp = index > 0;
      const canMoveDown = index < data.urls.length - 1;

      const moveButtonsHtml = data.urls.length > 1 ? `
        <div class="move-buttons">
          <button class="move-btn move-up ${canMoveUp ? '' : 'disabled'}" data-index="${index}" ${canMoveUp ? '' : 'disabled'} title="Déplacer vers le haut">
            <i class="fas fa-chevron-up"></i>
          </button>
          <button class="move-btn move-down ${canMoveDown ? '' : 'disabled'}" data-index="${index}" ${canMoveDown ? '' : 'disabled'} title="Déplacer vers le bas">
            <i class="fas fa-chevron-down"></i>
          </button>
        </div>
      ` : '';

      const urlItem = document.createElement('div');
      urlItem.className = `url-item ${statusClass}`;
      urlItem.setAttribute('data-index', String(index));
      urlItem.innerHTML = `
        <span class="url-item-number">${index + 1}</span>
        ${faviconHtml}
        <a href="${url}" target="_blank" class="url-item-link" title="Ouvrir cette URL dans un nouvel onglet">
          <span class="url-item-text">${url}</span>
        </a>
        ${actionButtonHtml}
        <button class="edit-url-btn" data-index="${index}" title="Modifier cette URL">
          <i class="fas fa-edit"></i>
        </button>
        ${moveButtonsHtml}
        <button class="remove-url-btn" data-index="${index}" title="Supprimer cette URL">
          <i class="fas fa-times"></i>
        </button>
      `;

      urlList.appendChild(urlItem);
    });

    // Attach listeners for list buttons
    urlList.querySelectorAll('.remove-url-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        removeUrl(index);
      });
    });

    urlList.querySelectorAll('.edit-url-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        editUrl(index);
      });
    });

    urlList.querySelectorAll('.move-up').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        moveUrlUp(index);
      });
    });

    urlList.querySelectorAll('.move-down').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        moveUrlDown(index);
      });
    });

    urlList.querySelectorAll('.scrape-single-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        const url = data.urls[index];
        if (url) await scrapeSingleUrl(url, index);
      });
    });
  }

  // Render file list
  function updateFileList(callbacks) {
    if (!fileList) return;
    
    const { removeFile } = callbacks;
    fileList.innerHTML = '';

    if (!data.files || data.files.length === 0) {
      return; // No files to display
    }

    data.files.forEach((file, index) => {
      const fileItem = document.createElement('div');
      fileItem.className = 'file-item';
      fileItem.setAttribute('data-index', String(index));

      const fileIcon = getFileIcon(file.name);
      const fileSizeFormatted = formatFileSize(file.size);
      const fileChars = file.length.toLocaleString();

      fileItem.innerHTML = `
        <span class="file-item-number">${index + 1}</span>
        <div class="file-item-icon">
          <i class="${fileIcon}"></i>
        </div>
        <div class="file-item-info">
          <div class="file-item-name" title="${file.name}">${file.name}</div>
          <div class="file-item-meta">
            <span class="file-item-size">
              <i class="fas fa-file"></i> ${fileSizeFormatted}
            </span>
            <span class="file-item-chars">
              <i class="fas fa-align-left"></i> ${fileChars} car.
            </span>
          </div>
        </div>
        <button class="remove-file-btn" data-index="${index}" title="Supprimer ce fichier">
          <i class="fas fa-times"></i>
        </button>
      `;

      fileList.appendChild(fileItem);
    });

    // Attach listeners for remove buttons
    fileList.querySelectorAll('.remove-file-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        removeFile(index);
      });
    });
  }

  // Pass-through helpers for progress bar
  function showProgressBar(show = true) {
    showProgressBarUtil(elements.progressContainer, show);
  }

  function updateProgressBar(progress, text, details = '') {
    updateProgressBarUtil(elements.progressFill, elements.progressText, elements.progressDetails, progress, text, details);
  }

  return {
    updateUrlList,
    updateFileList,
    updateUrlMappings,
    updateScrapedContentPreview,
    updateCharCounter,
    showProgressBar,
    updateProgressBar
  };
}
