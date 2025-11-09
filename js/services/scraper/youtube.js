// YouTube-related helpers for scraping metadata and transcripts
import { cleanHtmlContent } from './htmlCleaner.js';
import { compressTextByLevel } from '../compression.js';

export function isYouTubeUrl(url) {
  const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  return youtubeRegex.test(url);
}

export function extractYouTubeId(url) {
  const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(youtubeRegex);
  return match ? match[1] : null;
}

export function formatYouTubeContent(metadata, transcript) {
  const { title, channelName, subscribers, likes, description } = metadata;
  const cleanDescription = cleanHtmlContent(description);
  let content = '';
  content += `📹 VIDÉO YOUTUBE\n`;
  content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  content += `🎬 TITRE: ${title}\n\n`;
  content += `👤 CHAÎNE: ${channelName}\n`;
  content += `👥 ABONNÉS: ${subscribers}\n`;
  content += `👍 LIKES: ${likes}\n\n`;
  content += `📝 DESCRIPTION:\n`;
  const maxDescLength = 1000;
  const truncatedDesc = cleanDescription.length > maxDescLength ? cleanDescription.substring(0, maxDescLength) + '...' : cleanDescription;
  content += `${truncatedDesc}\n\n`;
  content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  content += `🎙️ TRANSCRIPTION COMPLÈTE:\n\n`;
  content += `${transcript}\n\n`;
  content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  content += `ℹ️ Contenu généré automatiquement depuis YouTube`;
  return content;
}

// Full YouTube scrape: open video, extract metadata, open transcript provider, gather transcript
export async function scrapeYouTubeTranscript(youtubeUrl) {
  console.log('[YOUTUBE SCRAPER] Début du scraping complet YouTube pour:', youtubeUrl);
  const maxRetries = 3;
  let currentAttempt = 0;

  while (currentAttempt < maxRetries) {
    currentAttempt++;
    console.log(`[YOUTUBE SCRAPER] Tentative ${currentAttempt}/${maxRetries} pour le scraping YouTube complet`);

    let youtubeTab;
    let transcriptTab;
    try {
      // STEP 1: open video and extract metadata
      console.log('[YOUTUBE SCRAPER] Étape 1: Ouverture de la vidéo YouTube');
      youtubeTab = await chrome.tabs.create({ url: youtubeUrl, active: false });
      console.log('[YOUTUBE SCRAPER] Tab YouTube créé, ID:', youtubeTab.id);
      console.log('[YOUTUBE SCRAPER] Attente de 8 secondes pour le chargement de la page...');
      await new Promise(r => setTimeout(r, 8000));
      console.log('[YOUTUBE SCRAPER] Scroll vers le bas pour déclencher le chargement du contenu');
      await chrome.scripting.executeScript({ target: { tabId: youtubeTab.id }, function: () => { window.scrollTo(0, 500); } });
      console.log('[YOUTUBE SCRAPER] Attente de 2 secondes après scroll...');
      await new Promise(r => setTimeout(r, 2000));
      console.log('[YOUTUBE SCRAPER] Clic sur le bouton expand de la description');
      await chrome.scripting.executeScript({ target: { tabId: youtubeTab.id }, function: () => { const b = document.querySelector('tp-yt-paper-button#expand'); if (b) b.click(); } });
      console.log('[YOUTUBE SCRAPER] Attente de 2 secondes après clic expand...');
      await new Promise(r => setTimeout(r, 2000));

      console.log('[YOUTUBE SCRAPER] Extraction des métadonnées de la vidéo');
      const metadataResult = await chrome.scripting.executeScript({
        target: { tabId: youtubeTab.id },
        function: () => {
          try {
            console.log('[YOUTUBE SCRAPER] Recherche des éléments DOM pour les métadonnées...');
            const selectors = {
              titre: 'h1.ytd-watch-metadata yt-formatted-string',
              chaine: 'ytd-channel-name #text a',
              abonnes: '#owner-sub-count.ytd-video-owner-renderer',
              likes: 'like-button-view-model button .yt-spec-button-shape-next__button-text-content',
              description: '#expanded.ytd-text-inline-expander yt-attributed-string span.yt-core-attributed-string'
            };
            console.log('[YOUTUBE SCRAPER] Sélecteurs utilisés:', selectors);

            const titleElement = document.querySelector(selectors.titre);
            console.log('[YOUTUBE SCRAPER] Élément titre trouvé:', !!titleElement);
            const title = titleElement ? (titleElement.textContent || titleElement.getAttribute('title') || '').trim() : 'Titre non trouvé';
            console.log('[YOUTUBE SCRAPER] Titre extrait:', title);

            const channelElement = document.querySelector(selectors.chaine);
            console.log('[YOUTUBE SCRAPER] Élément chaîne trouvé:', !!channelElement);
            const channelName = channelElement ? channelElement.textContent.trim() : 'Chaîne non trouvée';
            console.log('[YOUTUBE SCRAPER] Chaîne extraite:', channelName);

            const subscribersElement = document.querySelector(selectors.abonnes);
            console.log('[YOUTUBE SCRAPER] Élément abonnés trouvé:', !!subscribersElement);
            let subscribers = 'Nombre d\'abonnés non trouvé';
            if (subscribersElement) subscribers = subscribersElement.textContent.trim() || subscribersElement.getAttribute('aria-label') || subscribers;
            console.log('[YOUTUBE SCRAPER] Abonnés extraits:', subscribers);

            let likes = 'Nombre de likes non trouvé';
            const likesElements = document.querySelectorAll(selectors.likes);
            console.log('[YOUTUBE SCRAPER] Éléments likes trouvés:', likesElements.length);
            for (const element of likesElements) { const text = element.textContent.trim(); if (text && /^\d/.test(text)) { likes = text; break; } }
            console.log('[YOUTUBE SCRAPER] Likes extraits:', likes);

            let description = 'Description non trouvée';
            const expandButton = document.querySelector('tp-yt-paper-button#expand');
            console.log('[YOUTUBE SCRAPER] Bouton expand trouvé:', !!expandButton);
            if (expandButton) expandButton.click();
            const descriptionElement = document.querySelector('#expanded.ytd-text-inline-expander yt-attributed-string');
            console.log('[YOUTUBE SCRAPER] Élément description trouvé:', !!descriptionElement);
            if (descriptionElement) description = descriptionElement.textContent;
            console.log('[YOUTUBE SCRAPER] Description extraite (longueur):', description.length);

            const infoElement = document.querySelector('#info.ytd-watch-info-text');
            console.log('[YOUTUBE SCRAPER] Élément info trouvé:', !!infoElement);
            let vues = ''; let datePublication = '';
            if (infoElement) {
              const spans = infoElement.querySelectorAll('span');
              console.log('[YOUTUBE SCRAPER] Spans dans info:', spans.length);
              if (spans.length >= 3) { vues = spans[0].textContent.trim(); datePublication = spans[2].textContent.trim(); }
            }
            console.log('[YOUTUBE SCRAPER] Vues:', vues, 'Date:', datePublication);
            if (vues && datePublication && !description.includes(vues)) description = `${vues} • ${datePublication}\n\n${description}`;

            const result = { title, channelName, subscribers, likes, description };
            console.log('[YOUTUBE SCRAPER] Métadonnées complètes extraites:', result);
            return result;
          } catch (e) {
            console.error('[YOUTUBE SCRAPER] Erreur lors de l\'extraction des métadonnées:', e);
            return { title: 'Erreur', channelName: 'Erreur', subscribers: 'Erreur', likes: 'Erreur', description: 'Erreur' };
          }
        }
      });
      const metadata = metadataResult[0].result;
      console.log('[YOUTUBE SCRAPER] Métadonnées reçues:', metadata);

      // STEP 2: open tubetranscript with direct method (using 'su' prefix)
      console.log('[YOUTUBE SCRAPER] Étape 2: Méthode directe avec préfixe "su"');
      const suUrl = youtubeUrl.replace('youtube.com', 'suyoutube.com');
      console.log('[YOUTUBE SCRAPER] URL transformée pour méthode directe:', suUrl);

      transcriptTab = await chrome.tabs.create({ url: suUrl, active: false });
      console.log('[YOUTUBE SCRAPER] Tab tubetranscript ouvert avec méthode directe, ID:', transcriptTab.id);
      console.log('[YOUTUBE SCRAPER] Attente de 5 secondes pour le chargement et traitement automatique...');
      await new Promise(r => setTimeout(r, 5000));

      // Check if transcript is already available (direct method worked)
      console.log('[YOUTUBE SCRAPER] Vérification si la transcription est déjà disponible...');
      let transcript = '';
      let directMethodWorked = false;

      const directCheckResult = await chrome.scripting.executeScript({
        target: { tabId: transcriptTab.id },
        function: () => {
          console.log('[YOUTUBE SCRAPER] Vérification méthode directe...');
          const transcriptDiv = document.getElementById('main-transcript-content');
          console.log('[YOUTUBE SCRAPER] Élément transcript trouvé:', !!transcriptDiv);
          if (transcriptDiv && transcriptDiv.textContent.trim()) {
            const content = transcriptDiv.textContent.trim();
            console.log('[YOUTUBE SCRAPER] Transcription trouvée via méthode directe, longueur:', content.length);
            return { transcript: content, method: 'direct', success: true };
          }
          console.log('[YOUTUBE SCRAPER] Méthode directe a échoué, transcription non trouvée');
          return { transcript: '', method: 'direct', success: false };
        }
      });

      const directResult = directCheckResult[0].result;
      if (directResult.success && directResult.transcript.length > 50) {
        transcript = directResult.transcript;
        directMethodWorked = true;
        console.log('[YOUTUBE SCRAPER] Méthode directe réussie ! Transcription récupérée immédiatement');
      } else {
        console.log('[YOUTUBE SCRAPER] Méthode directe a échoué, utilisation de la méthode formulaire...');

        // Fallback to form method
        console.log('[YOUTUBE SCRAPER] Navigation vers la page normale tubetranscript.com');
        await chrome.tabs.update(transcriptTab.id, { url: 'https://www.tubetranscript.com/' });
        console.log('[YOUTUBE SCRAPER] Attente de 3 secondes pour le chargement de la page formulaire...');
        await new Promise(r => setTimeout(r, 3000));

        console.log('[YOUTUBE SCRAPER] Remplissage du champ URL avec:', youtubeUrl);
      await chrome.scripting.executeScript({
        target: { tabId: transcriptTab.id },
        function: (url) => {
          console.log('[YOUTUBE SCRAPER] Recherche du champ input documentUrl...');
          const input = document.getElementById('documentUrl');
          console.log('[YOUTUBE SCRAPER] Champ input trouvé:', !!input);
          if (input) {
            input.value = url;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            console.log('[YOUTUBE SCRAPER] URL injectée dans le champ:', input.value);
            return true;
          }
          console.log('[YOUTUBE SCRAPER] Champ input non trouvé, éléments disponibles:', document.querySelectorAll('input').length);
          return false;
        },
        args: [youtubeUrl]
      });
      console.log('[YOUTUBE SCRAPER] Attente de 1 seconde après remplissage...');
      await new Promise(r => setTimeout(r, 1000));

      console.log('[YOUTUBE SCRAPER] Clic sur le bouton Generate Transcript');
      const clickResult = await chrome.scripting.executeScript({
        target: { tabId: transcriptTab.id },
        function: () => {
          console.log('[YOUTUBE SCRAPER] Recherche du formulaire search-form...');
          const form = document.getElementById('search-form');
          console.log('[YOUTUBE SCRAPER] Formulaire trouvé:', !!form);
          if (form) {
            const submitButton = form.querySelector('button[type="submit"]');
            console.log('[YOUTUBE SCRAPER] Bouton submit trouvé:', !!submitButton);
            if (submitButton) {
              console.log('[YOUTUBE SCRAPER] Clic sur le bouton submit');
              submitButton.click();
              return true;
            }
            console.log('[YOUTUBE SCRAPER] Bouton submit non trouvé, boutons disponibles:', form.querySelectorAll('button').length);
          } else {
            console.log('[YOUTUBE SCRAPER] Formulaire non trouvé, éléments de formulaire disponibles:', document.querySelectorAll('form').length);
          }
          return false;
        }
      });
      if (!clickResult[0].result) {
        console.error('[YOUTUBE SCRAPER] Impossible de cliquer sur Generate Transcript');
        throw new Error('Impossible de cliquer sur Generate Transcript');
      }
      console.log('[YOUTUBE SCRAPER] Clic réussi, attente de la génération de la transcription...');
      }

      // Wait for transcript if not already obtained via direct method
      if (!directMethodWorked) {
        let transcriptAttempts = 0; const maxTranscriptAttempts = 60;
        console.log(`[YOUTUBE SCRAPER] Début de l'attente de transcription (max ${maxTranscriptAttempts} tentatives)`);
        while (transcriptAttempts < maxTranscriptAttempts) {
          transcriptAttempts++;
          console.log(`[YOUTUBE SCRAPER] Tentative ${transcriptAttempts}/${maxTranscriptAttempts} de récupération de la transcription`);

          try {
            const result = await chrome.scripting.executeScript({
              target: { tabId: transcriptTab.id },
              function: () => {
                console.log('[YOUTUBE SCRAPER] Vérification du statut de la transcription...');

                // Check for error messages
                const errorMessage = document.querySelector('.flash-message');
                if (errorMessage && errorMessage.textContent.includes('Failed to load the YouTube video or transcript')) {
                  console.log('[YOUTUBE SCRAPER] Erreur détectée: Failed to load the YouTube video or transcript');
                  return { error: 'FAILED_TO_LOAD', hasContent: false };
                }

                // Check for transcript content
                const transcriptDiv = document.getElementById('main-transcript-content');
                console.log('[YOUTUBE SCRAPER] Élément transcript trouvé:', !!transcriptDiv);
                if (transcriptDiv && transcriptDiv.textContent.trim()) {
                  const content = transcriptDiv.textContent.trim();
                  console.log('[YOUTUBE SCRAPER] Contenu transcript trouvé, longueur:', content.length);
                  return { transcript: content, hasContent: true };
                }

                console.log('[YOUTUBE SCRAPER] Aucun contenu transcript trouvé pour le moment');
                return { transcript: '', hasContent: false };
              }
            });

            const data = result[0].result;
            console.log(`[YOUTUBE SCRAPER] Résultat tentative ${transcriptAttempts}:`, data);

            if (data.error === 'FAILED_TO_LOAD') {
              console.error('[YOUTUBE SCRAPER] Erreur FAILED_TO_LOAD détectée');
              throw new Error('YOUTUBE_TRANSCRIPT_FAILED');
            }

            if (data.hasContent && data.transcript.length > 50) {
              transcript = data.transcript;
              console.log(`[YOUTUBE SCRAPER] Transcription récupérée avec succès (longueur: ${transcript.length})`);
              break;
            }
          } catch (e) {
            if (e.message === 'YOUTUBE_TRANSCRIPT_FAILED') {
              console.error('[YOUTUBE SCRAPER] Erreur YOUTUBE_TRANSCRIPT_FAILED, arrêt de la boucle');
              throw e;
            }
            console.log(`[YOUTUBE SCRAPER] Erreur lors de la tentative ${transcriptAttempts}:`, e.message);
          }

          console.log(`[YOUTUBE SCRAPER] Attente de 1 seconde avant la prochaine tentative...`);
          await new Promise(r => setTimeout(r, 1000));
        }
      }

      if (!transcript) {
        console.error('[YOUTUBE SCRAPER] Échec: Aucune transcription récupérée après toutes les tentatives');
        throw new Error('Impossible de récupérer la transcription YouTube');
      }

      console.log('[YOUTUBE SCRAPER] Récupération du titre de la page transcript');
      const titleResult = await chrome.scripting.executeScript({ target: { tabId: transcriptTab.id }, function: () => document.title || 'Transcription YouTube' });
      console.log('[YOUTUBE SCRAPER] Titre récupéré:', titleResult[0].result);
      const structuredContent = formatYouTubeContent(metadata, transcript);
      console.log('[YOUTUBE SCRAPER] Contenu structuré formaté, longueur:', structuredContent.length);

      // Apply automatic compression if configured
      let finalContent = structuredContent;
      let compressionLevel = 'NONE';
      let originalLength = structuredContent.length;
      console.log('[YOUTUBE SCRAPER] Vérification des paramètres de compression...');

      try {
        const compressionSettings = await chrome.storage.local.get(['compressionSettings']);
        const settings = compressionSettings.compressionSettings || {};
        console.log('[YOUTUBE SCRAPER] Paramètres de compression récupérés:', settings);

        // Check if there's a global mode or per-URL setting
        if (settings.globalMode && settings.globalMode !== 'NONE') {
          compressionLevel = settings.globalMode;
          console.log('[YOUTUBE SCRAPER] Application de la compression globale:', compressionLevel);
          finalContent = compressTextByLevel(finalContent, compressionLevel);
          console.log('[YOUTUBE SCRAPER] Compression appliquée, nouvelle longueur:', finalContent.length);
        } else if (settings.perUrlSettings && settings.perUrlSettings[youtubeUrl]) {
          compressionLevel = settings.perUrlSettings[youtubeUrl];
          console.log('[YOUTUBE SCRAPER] Application de la compression spécifique URL:', compressionLevel);
          if (compressionLevel !== 'NONE') {
            finalContent = compressTextByLevel(finalContent, compressionLevel);
            console.log('[YOUTUBE SCRAPER] Compression appliquée, nouvelle longueur:', finalContent.length);
          }
        } else {
          console.log('[YOUTUBE SCRAPER] Aucune compression configurée');
        }
      } catch (e) {
        console.log('[YOUTUBE SCRAPER] Erreur lors de la récupération des paramètres de compression:', e.message);
        console.log('[YOUTUBE SCRAPER] Utilisation du contenu original sans compression');
      }

      const result = {
        url: youtubeUrl,
        title: metadata.title || titleResult[0].result,
        content: finalContent,
        originalContent: structuredContent,
        originalLength: originalLength,
        excerpt: finalContent.substring(0, 300) + '...',
        length: finalContent.length,
        compressionLevel: compressionLevel,
        isYouTube: true,
        favicon: 'https://www.youtube.com/favicon.ico',
        metadata
      };

      console.log('[YOUTUBE SCRAPER] Scraping YouTube terminé avec succès');
      console.log('[YOUTUBE SCRAPER] Résumé final:', {
        url: result.url,
        title: result.title,
        contentLength: result.content.length,
        compressionLevel: result.compressionLevel,
        isYouTube: result.isYouTube
      });

      return result;
    } catch (error) {
      console.error('[YOUTUBE SCRAPER] Erreur lors du scraping YouTube:', error.message);
      console.error('[YOUTUBE SCRAPER] Stack trace:', error.stack);

      // Cleanup tabs
      if (youtubeTab) {
        console.log('[YOUTUBE SCRAPER] Fermeture du tab YouTube, ID:', youtubeTab.id);
        try { await chrome.tabs.remove(youtubeTab.id); } catch (e) { console.log('[YOUTUBE SCRAPER] Erreur lors de la fermeture du tab YouTube:', e.message); }
      }
      if (transcriptTab) {
        console.log('[YOUTUBE SCRAPER] Fermeture du tab transcript, ID:', transcriptTab.id);
        try { await chrome.tabs.remove(transcriptTab.id); } catch (e) { console.log('[YOUTUBE SCRAPER] Erreur lors de la fermeture du tab transcript:', e.message); }
      }

      // Retry logic
      if (error.message === 'YOUTUBE_TRANSCRIPT_FAILED' && currentAttempt < maxRetries) {
        console.log(`[YOUTUBE SCRAPER] Erreur récupérable, nouvelle tentative dans 2 secondes (tentative ${currentAttempt}/${maxRetries})`);
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }

      if (currentAttempt >= maxRetries) {
        console.error(`[YOUTUBE SCRAPER] Échec définitif après ${maxRetries} tentatives:`, error.message);
        throw new Error(`Impossible de récupérer la transcription YouTube après ${maxRetries} tentatives: ${error.message}`);
      }

      console.log(`[YOUTUBE SCRAPER] Nouvelle tentative dans 2 secondes (tentative ${currentAttempt}/${maxRetries})`);
      await new Promise(r => setTimeout(r, 2000));
      continue;
    } finally {
      // Ensure tabs are closed
      if (youtubeTab) {
        console.log('[YOUTUBE SCRAPER] Nettoyage final: fermeture du tab YouTube');
        try { await chrome.tabs.remove(youtubeTab.id); } catch (e) { console.log('[YOUTUBE SCRAPER] Erreur nettoyage tab YouTube:', e.message); }
      }
      if (transcriptTab) {
        console.log('[YOUTUBE SCRAPER] Nettoyage final: fermeture du tab transcript');
        try { await chrome.tabs.remove(transcriptTab.id); } catch (e) { console.log('[YOUTUBE SCRAPER] Erreur nettoyage tab transcript:', e.message); }
      }
    }
  }
}
