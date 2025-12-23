// History page logic
import * as popupState from './popup/state.js';

// Pagination
let currentPage = 0;
const ITEMS_PER_PAGE = 20;
let allEntries = [];
let filteredEntries = [];

// DOM Elements
let historyList, emptyState, disabledState, loadMoreContainer, loadMoreBtn;
let historySearch, clearSearchBtn, aiFilter, dateFilter, templateFilter;
let exportHistoryBtn, clearAllHistoryBtn;

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize DOM elements
  historyList = document.getElementById('history-list');
  emptyState = document.getElementById('empty-state');
  disabledState = document.getElementById('disabled-state');
  loadMoreContainer = document.getElementById('load-more-container');
  loadMoreBtn = document.getElementById('load-more-btn');
  historySearch = document.getElementById('history-search');
  clearSearchBtn = document.getElementById('clear-search-btn');
  aiFilter = document.getElementById('ai-filter');
  dateFilter = document.getElementById('date-filter');
  templateFilter = document.getElementById('template-filter');
  exportHistoryBtn = document.getElementById('export-history-btn');
  clearAllHistoryBtn = document.getElementById('clear-all-history-btn');

  // Setup event listeners
  setupEventListeners();

  // Load and display history
  await loadHistory();

  // Apply global preferences (theme and sidebar)
  await loadGlobalPreferences();
});

function setupEventListeners() {
  // Search
  if (historySearch) {
    historySearch.addEventListener('input', debounce(() => {
      applyFilters();
      clearSearchBtn.style.display = historySearch.value ? 'block' : 'none';
    }, 300));
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      historySearch.value = '';
      clearSearchBtn.style.display = 'none';
      applyFilters();
    });
  }

  // Filters
  if (aiFilter) aiFilter.addEventListener('change', () => applyFilters());
  if (dateFilter) dateFilter.addEventListener('change', () => applyFilters());
  if (templateFilter) templateFilter.addEventListener('change', () => applyFilters());

  // Actions
  if (exportHistoryBtn) {
    exportHistoryBtn.addEventListener('click', async () => {
      const json = await popupState.exportHistoryToJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      a.href = url;
      a.download = `prompt-history-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  if (clearAllHistoryBtn) {
    clearAllHistoryBtn.addEventListener('click', async () => {
      if (!confirm('Effacer tout l\'historique ? Cette action est irréversible.')) return;
      await popupState.clearHistory();
      await loadHistory();
    });
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      currentPage++;
      renderEntries();
    });
  }

  // Sidebar toggle
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  const content = document.querySelector('.content');
  if (sidebarToggle && sidebar && content) {
    sidebarToggle.addEventListener('click', async () => {
      const isCollapsed = sidebar.classList.toggle('collapsed');
      content.classList.toggle('sidebar-collapsed', isCollapsed);
      const icon = sidebarToggle.querySelector('i');
      if (icon) icon.className = isCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';
      try {
        await chrome.storage.local.set({ sidebarCollapsed: isCollapsed });
      } catch (e) {
        console.error('Error saving sidebar state:', e);
      }
    });
  }
}

async function loadHistory() {
  const settings = await popupState.getHistorySettings();
  
  if (!settings.enabled) {
    historyList.style.display = 'none';
    emptyState.style.display = 'none';
    disabledState.style.display = 'block';
    document.querySelector('.history-filters').style.display = 'none';
    return;
  }

  allEntries = await popupState.getHistoryEntries();
  
  if (allEntries.length === 0) {
    historyList.style.display = 'none';
    emptyState.style.display = 'block';
    disabledState.style.display = 'none';
    document.querySelector('.history-filters').style.display = 'none';
    return;
  }

  // Show filters and list
  document.querySelector('.history-filters').style.display = 'block';
  historyList.style.display = 'block';
  emptyState.style.display = 'none';
  disabledState.style.display = 'none';

  // Populate template filter
  populateTemplateFilter();

  // Apply filters and render
  applyFilters();
}

function populateTemplateFilter() {
  const templates = new Set();
  allEntries.forEach(entry => {
    if (entry.promptTemplate && entry.promptTemplate.label) {
      templates.add(entry.promptTemplate.label);
    }
  });

  templateFilter.innerHTML = '<option value="all">Tous</option>';
  Array.from(templates).sort().forEach(label => {
    const option = document.createElement('option');
    option.value = label;
    option.textContent = label;
    templateFilter.appendChild(option);
  });
}

function applyFilters() {
  const searchTerm = historySearch?.value.toLowerCase() || '';
  const aiType = aiFilter?.value || 'all';
  const dateRange = dateFilter?.value || 'all';
  const template = templateFilter?.value || 'all';

  filteredEntries = allEntries.filter(entry => {
    // Search filter
    if (searchTerm && !entry.finalPrompt.toLowerCase().includes(searchTerm)) {
      return false;
    }

    // AI type filter
    if (aiType !== 'all' && entry.aiType !== aiType) {
      return false;
    }

    // Date filter
    if (dateRange !== 'all') {
      const entryDate = new Date(entry.timestamp);
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());

      if (dateRange === 'today' && entryDate < today) return false;
      if (dateRange === 'week' && entryDate < weekAgo) return false;
      if (dateRange === 'month' && entryDate < monthAgo) return false;
    }

    // Template filter
    if (template !== 'all' && entry.promptTemplate.label !== template) {
      return false;
    }

    return true;
  });

  // Reset pagination
  currentPage = 0;
  renderEntries();
}

function renderEntries() {
  const start = 0;
  const end = (currentPage + 1) * ITEMS_PER_PAGE;
  const entriesToShow = filteredEntries.slice(start, end);

  historyList.innerHTML = '';

  if (entriesToShow.length === 0) {
    historyList.innerHTML = '<div class="no-results"><i class="fas fa-search"></i><p>Aucun résultat trouvé</p></div>';
    loadMoreContainer.style.display = 'none';
    return;
  }

  entriesToShow.forEach(entry => {
    const card = createHistoryCard(entry);
    historyList.appendChild(card);
  });

  // Show/hide load more button
  if (end < filteredEntries.length) {
    loadMoreContainer.style.display = 'block';
  } else {
    loadMoreContainer.style.display = 'none';
  }
}

function createHistoryCard(entry) {
  const card = document.createElement('div');
  card.className = 'history-card';
  card.dataset.entryId = entry.id;

  const header = document.createElement('div');
  header.className = 'history-card-header';

  const aiIcon = getAIIcon(entry.aiType);
  const aiLabel = getAILabel(entry.aiType);
  const timestamp = formatTimestamp(entry.timestamp);

  header.innerHTML = `
    <div class="history-card-info">
      <div class="ai-badge ${entry.aiType}">
        <i class="${aiIcon}"></i> ${aiLabel}
      </div>
      <div class="template-name">${entry.promptTemplate.label}</div>
      <div class="char-count">${formatNumber(entry.charCount)} caractères</div>
    </div>
    <div class="history-card-meta">
      <span class="timestamp" title="${new Date(entry.timestamp).toLocaleString('fr-FR')}">${timestamp}</span>
    </div>
  `;

  const actions = document.createElement('div');
  actions.className = 'history-card-actions';
  actions.innerHTML = `
    <button class="expand-btn" title="Voir les détails">
      <i class="fas fa-chevron-down"></i>
    </button>
    <button class="copy-btn" title="Copier le prompt">
      <i class="fas fa-copy"></i>
    </button>
    <button class="delete-btn" title="Supprimer">
      <i class="fas fa-trash"></i>
    </button>
  `;

  const details = document.createElement('div');
  details.className = 'history-card-details';
  details.style.display = 'none';
  details.innerHTML = createDetailsHTML(entry);

  // Event listeners
  const expandBtn = actions.querySelector('.expand-btn');
  expandBtn.addEventListener('click', () => {
    const isExpanded = details.style.display === 'block';
    details.style.display = isExpanded ? 'none' : 'block';
    expandBtn.querySelector('i').className = isExpanded ? 'fas fa-chevron-down' : 'fas fa-chevron-up';
  });

  const copyBtn = actions.querySelector('.copy-btn');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(entry.finalPrompt);
      const originalHTML = copyBtn.innerHTML;
      copyBtn.innerHTML = '<i class="fas fa-check"></i>';
      setTimeout(() => { copyBtn.innerHTML = originalHTML; }, 1000);
    } catch (e) {
      console.error('Copy error:', e);
    }
  });

  const deleteBtn = actions.querySelector('.delete-btn');
  deleteBtn.addEventListener('click', async () => {
    if (!confirm('Supprimer cette entrée ?')) return;
    await popupState.deleteHistoryEntry(entry.id);
    card.remove();
    // Reload to update counts
    await loadHistory();
  });

  card.appendChild(header);
  card.appendChild(actions);
  card.appendChild(details);

  return card;
}

function createDetailsHTML(entry) {
  let html = `
    <div class="detail-section">
      <h5><i class="fas fa-file-alt"></i> Prompt complet</h5>
      <div class="prompt-content">${escapeHtml(entry.finalPrompt)}</div>
    </div>
  `;

  // Input values
  if (Object.keys(entry.inputs.elements).length > 0 || Object.keys(entry.inputs.params).length > 0) {
    html += '<div class="detail-section"><h5><i class="fas fa-keyboard"></i> Valeurs d\'entrée</h5><ul class="input-list">';
    
    Object.entries(entry.inputs.elements).forEach(([num, val]) => {
      if (val) html += `<li><strong>Élément ${num}:</strong> ${escapeHtml(val.substring(0, 100))}${val.length > 100 ? '...' : ''}</li>`;
    });
    
    Object.entries(entry.inputs.params).forEach(([name, val]) => {
      if (val) html += `<li><strong>Paramètre "${name}":</strong> ${escapeHtml(val)}</li>`;
    });
    
    html += '</ul></div>';
  }

  // URLs
  if (entry.inputs.urls.length > 0) {
    html += '<div class="detail-section"><h5><i class="fas fa-link"></i> URLs utilisées</h5><ul class="input-list">';
    entry.inputs.urls.forEach(urlInfo => {
      html += `<li>[URL${urlInfo.index}] - ${urlInfo.selectedStage} (${formatNumber(urlInfo.contentLength)} car.)</li>`;
    });
    html += '</ul></div>';
  }

  // Files
  if (entry.inputs.files.length > 0) {
    html += '<div class="detail-section"><h5><i class="fas fa-file"></i> Fichiers utilisés</h5><ul class="input-list">';
    entry.inputs.files.forEach(fileInfo => {
      html += `<li>[FILE${fileInfo.index}] ${fileInfo.name} - ${fileInfo.useMode} (${formatNumber(fileInfo.contentLength)} car.)</li>`;
    });
    html += '</ul></div>';
  }

  // Options
  html += '<div class="detail-section"><h5><i class="fas fa-cog"></i> Options</h5><ul class="input-list">';
  html += `<li>Nouvel onglet: ${entry.options.openNewTab ? '✓' : '✗'}</li>`;
  html += `<li>Chat temporaire: ${entry.options.temporaryChat ? '✓' : '✗'}</li>`;
  if (entry.inputs.utilsUsed) html += '<li>[UTILS] utilisé: ✓</li>';
  html += '</ul></div>';

  return html;
}

function getAIIcon(aiType) {
  const icons = {
    'chatgpt': 'fas fa-comments',
    'gemini': 'fas fa-gem',
    'perplexity': 'fas fa-lightbulb',
    'notebooklm': 'fas fa-book'
  };
  return icons[aiType] || 'fas fa-robot';
}

function getAILabel(aiType) {
  const labels = {
    'chatgpt': 'ChatGPT',
    'gemini': 'Gemini',
    'perplexity': 'Perplexity',
    'notebooklm': 'NotebookLM'
  };
  return labels[aiType] || aiType;
}

function formatTimestamp(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'À l\'instant';
  if (minutes < 60) return `Il y a ${minutes} min`;
  if (hours < 24) return `Il y a ${hours}h`;
  if (days < 7) return `Il y a ${days}j`;
  
  const date = new Date(timestamp);
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function formatNumber(num) {
  return new Intl.NumberFormat('fr-FR').format(num);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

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
      }
      const sidebarToggle = document.getElementById('sidebar-toggle');
      if (sidebarToggle) {
        const icon = sidebarToggle.querySelector('i');
        if (icon) icon.className = sidebarCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';
      }
    }
  } catch (e) {
    console.error('Error loading preferences:', e);
  }
}
