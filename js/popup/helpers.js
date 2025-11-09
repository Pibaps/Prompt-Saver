// Popup helpers: UI updates and placeholder logic

// Toggle the progress bar container visibility
export function showProgressBar(containerEl, show = true) {
  if (containerEl) {
    containerEl.style.display = show ? 'block' : 'none';
  }

  // Note: La visibilité du bloc "Contenu scrapé" est gérée par updateScrapedContentPreview()
  // Ne pas forcer son affichage ici pour éviter qu'il apparaisse quand il est vide
}

// Update progress bar visuals and texts
export function updateProgressBar(fillEl, textEl, detailsEl, progress, text, details = '') {
  if (fillEl) {
    const pct = Math.min(100, Math.max(0, Number(progress) || 0));
    fillEl.style.width = pct + '%';
  }
  if (textEl) {
    textEl.textContent = text ?? '';
  }
  if (detailsEl) {
    detailsEl.textContent = details ?? '';
  }
}

// Check for missing [URLX] placeholders in the prompt and update the reminder UI
export function checkUrlPlaceholders({ urlReminder, promptContentArea, urlCountEl, missingUrlsEl, urls }) {
  if (!urlReminder || !promptContentArea) return;

  const promptText = promptContentArea.value || '';
  const urlCountValue = Array.isArray(urls) ? urls.length : 0;

  if (urlCountValue === 0) {
    urlReminder.style.display = 'none';
    return;
  }

  const missingPlaceholders = [];
  for (let i = 1; i <= urlCountValue; i++) {
    const placeholder = `[URL${i}]`;
    if (!promptText.includes(placeholder)) {
      missingPlaceholders.push(placeholder);
    }
  }

  if (missingPlaceholders.length > 0) {
    urlReminder.style.display = 'block';
    if (urlCountEl) urlCountEl.textContent = String(urlCountValue);
    if (missingUrlsEl) {
      missingUrlsEl.innerHTML = missingPlaceholders.map(ph => `<span class="missing-url">${ph}</span>`).join(', ');
    }
  } else {
    urlReminder.style.display = 'none';
  }
}

// Build a fake scraped dataset for character counting without actually scraping
export function countCharactersWithoutScraping(urls) {
  const list = Array.isArray(urls) ? urls : [];
  return list.map((url, index) => ({
    url,
    title: `URL ${index + 1}`,
    content: `[Contenu de ${url} non scrapé - caractères estimés]`,
    excerpt: `[Contenu de ${url} non scrapé]`,
    length: 100,
    isYouTube: false,
    favicon: null
  }));
}

// Extract mustache-style placeholders ({{name}}) from text
export function extractPlaceholders(text) {
  if (!text) return { mustaches: [] };
  
  // Match {{anything}} patterns
  const mustacheRegex = /\{\{[^}]+\}\}/g;
  const mustaches = text.match(mustacheRegex) || [];
  
  return { mustaches };
}
