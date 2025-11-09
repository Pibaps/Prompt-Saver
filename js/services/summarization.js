// Service de résumé avec Google Gemini API

// Configuration API
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// Liste des modèles en ordre de préférence
const MODELS = [
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-pro',
    'gemini-1.5-flash-8b'
];

// Prompts par défaut pour le résumé
export const DEFAULT_SUMMARY_PROMPTS = [
    {
        id: 'concise',
        name: 'Résumé Concis',
        prompt: 'Résume le texte suivant de manière concise en 2-3 phrases essentielles:\n\n{texte}',
        description: 'Résumé court et essentiel',
        maxCharacters: 500
    },
    {
        id: 'detailed',
        name: 'Résumé Détaillé',
        prompt: 'Fais un résumé détaillé du texte suivant en 4-6 phrases, en gardant les points importants et les détails clés:\n\n{texte}',
        description: 'Résumé plus complet avec détails',
        maxCharacters: 2000
    }
];

/**
 * Récupère les prompts de résumé depuis le stockage
 * @returns {Promise<Array>} Liste des prompts
 */
export async function getSummaryPrompts() {
    try {
        const result = await chrome.storage.local.get(['summaryPrompts']);
        if (!result.summaryPrompts) {
            // Première utilisation : sauvegarder les prompts par défaut
            await chrome.storage.local.set({ summaryPrompts: DEFAULT_SUMMARY_PROMPTS });
            return DEFAULT_SUMMARY_PROMPTS;
        }
        return result.summaryPrompts;
    } catch (e) {
        console.error('Erreur lors du chargement des prompts:', e);
        return DEFAULT_SUMMARY_PROMPTS;
    }
}

/**
 * Sauvegarde les prompts de résumé
 * @param {Array} prompts - Liste des prompts
 */
export async function setSummaryPrompts(prompts) {
    try {
        await chrome.storage.local.set({ summaryPrompts: prompts });
    } catch (e) {
        console.error('Erreur lors de la sauvegarde des prompts:', e);
    }
}

/**
 * Résume un texte avec l'API Google Gemini
 * @param {string} text - Texte à résumer
 * @param {string|object} promptOrTemplate - Template du prompt ou objet prompt complet
 * @returns {Promise<string>} Résumé généré
 */
export async function summarizeText(text, promptOrTemplate = null) {
    if (!text || text.trim().length === 0) {
        throw new Error('Texte vide ou invalide');
    }

    let promptTemplate;
    let maxCharacters = 1000; // Valeur par défaut

    // Gérer les deux formats d'entrée
    if (typeof promptOrTemplate === 'string') {
        promptTemplate = promptOrTemplate;
    } else if (promptOrTemplate && typeof promptOrTemplate === 'object') {
        promptTemplate = promptOrTemplate.prompt;
        maxCharacters = promptOrTemplate.maxCharacters || maxCharacters;
    } else {
        // Utiliser le prompt par défaut si aucun n'est fourni
        const prompts = await getSummaryPrompts();
        const defaultPrompt = prompts[0] || DEFAULT_SUMMARY_PROMPTS[0];
        promptTemplate = defaultPrompt.prompt;
        maxCharacters = defaultPrompt.maxCharacters || maxCharacters;
    }

    // Debug logging
    console.log('=== DEBUG SUMMARIZATION ===');
    console.log('Text length:', text.length);
    console.log('Max characters:', maxCharacters);
    console.log('Text preview:', text.substring(0, 100));
    console.log('Prompt template:', promptTemplate);

  // Remplacer le placeholder {texte} par le contenu réel, ou l'ajouter si absent
  let prompt;
  if (promptTemplate.includes('{texte}')) {
    prompt = promptTemplate.replace('{texte}', text);
  } else {
    console.warn('[Summarization] Le template ne contient pas {texte}. Ajout automatique du contenu à la suite.');
    prompt = `${promptTemplate}\n\n${text}`;
  }
    
    console.log('Final prompt length:', prompt.length);
    console.log('Final prompt preview:', prompt.substring(0, 200));
    console.log('===========================');

    return await tryAllModels(prompt, maxCharacters);
}

/**
 * Essaie tous les modèles dans l'ordre jusqu'à ce qu'un fonctionne
 * @param {string} prompt - Prompt complet
 * @param {number} maxCharacters - Nombre maximum de caractères pour le résumé
 * @returns {Promise<string>} Résumé généré
 */
async function tryAllModels(prompt, maxCharacters = 1000) {
    let lastError = null;

    for (const model of MODELS) {
        try {
            console.log(`Tentative de résumé avec le modèle: ${model}`);
            const summary = await callGoogleAI(model, prompt, maxCharacters);
            console.log(`Succès avec ${model}`);
            return summary;
        } catch (err) {
            lastError = err;
            console.warn(`${model} a échoué:`, err.message);
            continue;
        }
    }

    // Si tous les modèles ont échoué
    throw new Error(lastError?.message || 'Tous les modèles ont échoué');
}

/**
 * Récupère la clé API depuis le stockage
 * @returns {Promise<string>} Clé API
 */
async function getApiKey() {
    try {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        const apiKey = result.geminiApiKey;
        if (!apiKey) {
            throw new Error('Aucune clé API Gemini configurée. Veuillez la définir dans les préférences.');
        }
        return apiKey;
    } catch (e) {
        throw new Error('Erreur lors de la récupération de la clé API: ' + e.message);
    }
}

/**
 * Convertit un nombre de caractères en nombre approximatif de tokens
 * Approximation: 1 token ≈ 4 caractères pour le texte en français/anglais
 * @param {number} characters - Nombre de caractères
 * @returns {number} Nombre approximatif de tokens
 */
function charactersToTokens(characters) {
    // Approximation conservatrice: 1 token ≈ 3.5 caractères en moyenne
    // Cela laisse une marge pour les variations linguistiques
    return Math.ceil(characters / 3.5);
}

/**
 * Appelle l'API Google Gemini pour un modèle spécifique
 * @param {string} model - Nom du modèle
 * @param {string} prompt - Prompt à envoyer
 * @param {number} maxCharacters - Nombre maximum de caractères pour la réponse
 * @returns {Promise<string>} Résumé généré
 */
async function callGoogleAI(model, prompt, maxCharacters = 1000) {
  console.log(`=== CALLING GEMINI API (${model}) ===`);
  console.log('Prompt being sent:', prompt.substring(0, 300));
  console.log('Max characters requested:', maxCharacters);
  
  const API_KEY = await getApiKey();
  const maxOutputTokens = charactersToTokens(maxCharacters);
  
  console.log('Max output tokens calculated:', maxOutputTokens);
  
  const response = await fetch(`${API_BASE}/${model}:generateContent?key=${API_KEY}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: prompt
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: maxOutputTokens,
      },
      safetySettings: [
        {
          category: 'HARM_CATEGORY_HARASSMENT',
          threshold: 'BLOCK_MEDIUM_AND_ABOVE',
        },
        {
          category: 'HARM_CATEGORY_HATE_SPEECH',
          threshold: 'BLOCK_MEDIUM_AND_ABOVE',
        },
        {
          category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
          threshold: 'BLOCK_MEDIUM_AND_ABOVE',
        },
        {
          category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
          threshold: 'BLOCK_MEDIUM_AND_ABOVE',
        }
      ]
    })
  });

  if (!response.ok) {
    const errorData = await response.json();
    console.error('API Error:', errorData);
    const errorMsg = errorData?.error?.message || `HTTP ${response.status}`;
    throw new Error(errorMsg);
  }

  const data = await response.json();
  console.log('API Response:', JSON.stringify(data, null, 2));

  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
    console.error('Invalid response structure:', data);
    throw new Error('Réponse vide de l\'API');
  }

  const summary = data.candidates[0].content.parts[0].text;
  console.log('Extracted summary:', summary);
  
  if (!summary || summary.trim().length === 0) {
    throw new Error('Le modèle n\'a pas pu générer de résumé');
  }

  return summary.trim();
}

/**
 * Résume plusieurs textes en parallèle
 * @param {Array<{url: string, content: string, compressedContent?: string}>} items - Items à résumer
 * @param {boolean} useCompressed - Utiliser le contenu compressé si disponible
 * @param {string} promptTemplate - Template du prompt (optionnel)
 * @param {Function} progressCallback - Callback de progression (optionnel)
 * @returns {Promise<Array<{url: string, summary: string, error?: string}>>} Résultats
 */
export async function summarizeMultipleTexts(items, useCompressed = false, promptTemplate = null, progressCallback = null) {
    const results = [];

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        try {
            const textToSummarize = useCompressed && item.compressedContent ? item.compressedContent : item.content;
            const summary = await summarizeText(textToSummarize, promptTemplate);

            results.push({
                url: item.url,
                summary: summary,
                success: true
            });
        } catch (error) {
            results.push({
                url: item.url,
                summary: '',
                error: error.message,
                success: false
            });
        }

        if (progressCallback) {
            progressCallback(i + 1, items.length);
        }
    }

    return results;
}

/**
 * Copie un texte dans le presse-papiers
 * @param {string} text - Texte à copier
 * @returns {Promise<boolean>} Succès
 */
export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        console.error('Erreur lors de la copie:', e);
        return false;
    }
}
