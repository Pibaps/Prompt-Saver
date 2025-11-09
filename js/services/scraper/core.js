// Core PageScraper class composed from helper modules
import { cleanHtmlContent, extractReadableContent } from './htmlCleaner.js';
import { bypassCookiePopups } from './cookieBypass.js';
import { isYouTubeUrl, scrapeYouTubeTranscript } from './youtube.js';
import { compressTextByLevel, compressionSettings, autoSelectCompression } from '../compression.js';

export class PageScraper {
  constructor() {
    this.scrapedContent = new Map();
    this.isScraping = false;
  }

  isYouTubeUrl(url) { return isYouTubeUrl(url); }

  async getFavicon(url, tabId) {
    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId },
        function: () => {
          const faviconLinks = document.querySelectorAll('link[rel*="icon"]');
          for (let link of faviconLinks) { if (link.rel.includes('icon')) return link.href; }
          return window.location.origin + '/favicon.ico';
        }
      });
      return result[0].result;
    } catch (e) {
      console.log('Erreur lors de la récupération de la favicon:', e);
      return null;
    }
  }

  async scrapeYouTubeTranscript(url) {
    return await scrapeYouTubeTranscript(url);
  }

  async scrapeUrl(url) {
    console.log('Début du scraping pour URL:', url);
    if (this.isYouTubeUrl(url)) {
      console.log('URL YouTube détectée, utilisation du scraping de transcription');
      return await this.scrapeYouTubeTranscript(url);
    }

    let tab;
    try {
      tab = await chrome.tabs.create({ url, active: false });
      let attempts = 0; const maxAttempts = 90;
      while (attempts < maxAttempts) {
        try {
          const result = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            function: () => ({
              readyState: document.readyState,
              hasBody: !!document.body,
              hasContent: document.body && document.body.textContent.length > 100,
              title: document.title,
              url: window.location.href
            })
          });
          const status = result[0].result;
          if (status.readyState === 'complete' && status.hasBody && status.hasContent) break;
        } catch (_) { /* ignore and retry */ }
        await new Promise(r => setTimeout(r, 500));
        attempts++;
      }
      if (attempts >= maxAttempts) throw new Error('Timeout: la page n\'a pas pu être chargée complètement après 45 secondes');

      await bypassCookiePopups(tab.id);
      await new Promise(r => setTimeout(r, 2000));

      let result;
      try {
        result = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          function: () => {
            const title = document.title || 'Sans titre';
            const body = document.body.cloneNode(true);
            const selectorsToRemove = [
              'script','style','nav','header','footer','aside',
              '.ads','.advertisement','.sidebar','.menu','.navigation',
              '.cookie-banner','.cookie-popup','.gdpr-banner',
              '.popup','.modal','.overlay','.interstitial',
              '[class*="cookie"]','[class*="gdpr"]','[class*="consent"]',
              '[id*="cookie"]','[id*="gdpr"]','[id*="consent"]'
            ];
            selectorsToRemove.forEach(selector => { body.querySelectorAll(selector).forEach(el => el.remove()); });
            const rawHtml = body.innerHTML;
            return { title, rawHtml, url: window.location.href };
          }
        });
      } catch (extractionError) {
        console.error('Erreur lors de l\'extraction du contenu:', extractionError);
        throw new Error(`Échec de l'extraction du contenu: ${extractionError.message}`);
      }
      const extracted = result[0].result;
      const cleanedContent = cleanHtmlContent(extracted.rawHtml || '');
      const favicon = await this.getFavicon(url, tab.id);
      
      // Apply automatic compression if configured
      let finalContent = cleanedContent.trim();
      let compressionLevel = 'NONE';
      let originalLength = finalContent.length;
      
      try {
        const compressionSettings = await chrome.storage.local.get(['compressionSettings']);
        const settings = compressionSettings.compressionSettings || {};
        
        // Check if there's a global mode or per-URL setting
        if (settings.globalMode && settings.globalMode !== 'NONE') {
          compressionLevel = settings.globalMode;
          finalContent = compressTextByLevel(finalContent, compressionLevel);
        } else if (settings.perUrlSettings && settings.perUrlSettings[url]) {
          compressionLevel = settings.perUrlSettings[url];
          if (compressionLevel !== 'NONE') {
            finalContent = compressTextByLevel(finalContent, compressionLevel);
          }
        }
      } catch (e) {
        console.log('No compression settings found, using original content');
      }
      
      return {
        url: extracted.url,
        title: extracted.title,
        content: finalContent,
        originalContent: cleanedContent.trim(),
        originalLength: originalLength,
        excerpt: finalContent.substring(0, 200) + '...',
        length: finalContent.length,
        compressionLevel: compressionLevel,
        favicon
      };
    } finally {
      try { if (tab?.id) await chrome.tabs.remove(tab.id); } catch (e) { console.log('Erreur fermeture onglet:', e); }
    }
  }

  async scrapeUrls(urls, progressCallback = null) {
    if (this.isScraping) throw new Error('Un scraping est déjà en cours');
    this.isScraping = true; this.scrapedContent.clear();
    try {
      const results = [];
      for (let i = 0; i < urls.length; i++) {
        const url = (urls[i] || '').trim();
        if (!url) continue;
        try {
          if (progressCallback) progressCallback(0, url, i);
          const result = await this.scrapeUrl(url);
          results.push(result);
          this.scrapedContent.set(url, result);
          if (progressCallback) progressCallback(100, url, i);
          if (i < urls.length - 1) await new Promise(r => setTimeout(r, 1000));
        } catch (error) {
          console.error(`Erreur lors du scraping de ${url}:`, error);
          results.push({ url, title: 'Erreur de chargement', content: `Erreur lors du scraping: ${error.message}`, length: 0, error: error.message || true });
        }
      }
      return results;
    } finally { this.isScraping = false; }
  }

  replaceUrlPlaceholders(prompt, scrapedData) {
    let modifiedPrompt = prompt;
    scrapedData.forEach((data, index) => {
      const placeholder = `[URL${index + 1}]`;
      if (modifiedPrompt.includes(placeholder)) {
        // Choose content based on selectedStage if available
        let replacement = data.content || '';
        const stage = data.selectedStage || 'RAW';
        if (stage === 'SUMMARY' && data.summary) {
          replacement = data.summary;
        } else if (stage === 'COMPRESSED') {
          // data.content is already current content (possibly compressed)
          replacement = data.content || '';
        } else if (stage === 'RAW' && data.originalContent) {
          replacement = data.originalContent;
        }
        modifiedPrompt = modifiedPrompt.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), replacement);
      }
    });
    return modifiedPrompt;
  }

  calculateTotalLength(prompt, scrapedData) {
    let totalLength = prompt.length;
    scrapedData.forEach(data => { totalLength += (data.content?.length || 0); });
    return totalLength;
  }
}
