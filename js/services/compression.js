// Service de compression de contenu avec TF-IDF Extractive Summarization

/**
 * Paramètres de compression (niveau)
 */
export const compressionSettings = {
  NONE: 1.0,           // Texte complet
  LIGHT: 0.7,          // 70% du contenu
  MEDIUM: 0.5,         // 50% (défaut recommandé)
  AGGRESSIVE: 0.3,     // 30%
  AUTO: 'auto'         // Sélection automatique basée sur la taille
};

/**
 * Sélectionne automatiquement le niveau de compression en fonction de la taille du texte
 * @param {number} textSize - Taille du texte en caractères
 * @returns {number} Ratio de compression (0-1)
 */
export function autoSelectCompression(textSize) {
  if (textSize < 5000) return compressionSettings.NONE;
  if (textSize < 15000) return compressionSettings.LIGHT;
  if (textSize < 50000) return compressionSettings.MEDIUM;
  return compressionSettings.AGGRESSIVE;
}

/**
 * Découpe le texte en phrases
 * @param {string} text - Texte à découper
 * @returns {Array<string>} Liste de phrases
 */
function splitIntoSentences(text) {
  // Simple découpe conservatrice en phrases
  return text.match(/[^.!?]+[.!?]+/g) || [text];
}

/**
 * Calcule les fréquences des mots dans le texte
 * @param {string} text - Texte à analyser
 * @returns {Object} Objet avec les fréquences de chaque mot
 */
function calculateWordFrequencies(text) {
  const words = text.toLowerCase().match(/\b\w+\b/g) || [];
  const freq = {};
  words.forEach(word => freq[word] = (freq[word] || 0) + 1);
  return freq;
}

/**
 * Calcule les scores de chaque phrase basé sur la fréquence des mots
 * @param {Array<string>} sentences - Liste de phrases
 * @param {Object} wordFreq - Fréquences des mots
 * @returns {Array<number>} Scores pour chaque phrase
 */
function scoreSentences(sentences, wordFreq) {
  return sentences.map(sentence => {
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    let score = 0;
    words.forEach(word => {
      score += wordFreq[word] || 0;
    });
    return score;
  });
}

/**
 * Résume extractivement un texte selon un ratio (compression).
 * @param {string} text - Texte original.
 * @param {number} compressionRatio - Ratio de compression entre 0 et 1.
 * @returns {string} Résumé sous forme de phrases sélectionnées.
 */
function summarizeExtractively(text, compressionRatio = 0.5) {
  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) return text;

  const wordFreq = calculateWordFrequencies(text);
  const scores = scoreSentences(sentences, wordFreq);

  // Associer chaque phrase à son score et son index
  const scoredSentences = sentences.map((sentence, idx) => ({
    text: sentence,
    score: scores[idx],
    index: idx
  }));

  // Trier par score décroissant
  scoredSentences.sort((a, b) => b.score - a.score);

  // Sélectionner top N% phrases selon ratio
  const count = Math.max(1, Math.floor(sentences.length * compressionRatio));
  const selected = scoredSentences.slice(0, count);

  // Re-trier par position originale pour garder l'ordre
  selected.sort((a, b) => a.index - b.index);

  // Joindre phrases sélectionnées
  return selected.map(s => s.text.trim()).join(' ');
}

/**
 * Réduit texte selon niveau de compression.
 * @param {string} text - Texte complet.
 * @param {string|number} compressionLevel - Une clé de compressionSettings ou un ratio numérique.
 * @returns {string} Version compressée du texte.
 */
export function compressTextByLevel(text, compressionLevel) {
  if (!text) return text;

  let ratio;
  
  // Gestion du mode AUTO
  if (compressionLevel === 'auto' || compressionLevel === compressionSettings.AUTO) {
    ratio = autoSelectCompression(text.length);
  } else if (typeof compressionLevel === 'string') {
    ratio = compressionSettings[compressionLevel] || 0.5;
  } else if (typeof compressionLevel === 'number') {
    ratio = compressionLevel;
  } else {
    ratio = 0.5;
  }

  if (ratio >= 1) {
    // Pas de changement, renvoyer texte complet
    return text;
  }

  const compressed = summarizeExtractively(text, ratio);

  if (!compressed) {
    return text;
  }

  const normalized = compressed.trim();
  if (!normalized) {
    return text;
  }

  const originalLength = text.length || 1;
  const ratioAchieved = normalized.length / originalLength;

  // Ne garder l'original qu'en cas d'absence de gain réel ou de réduction extrême (<5%)
  if (ratioAchieved >= 0.98 || ratioAchieved <= 0.05) {
    return text;
  }

  return normalized;
}

/**
 * Obtient le nom lisible d'un niveau de compression
 * @param {string|number} level - Niveau de compression
 * @returns {string} Nom lisible
 */
export function getCompressionLevelName(level) {
  if (level === 'auto' || level === compressionSettings.AUTO) return 'Auto';
  if (level === compressionSettings.NONE) return 'Aucune';
  if (level === compressionSettings.LIGHT) return 'Légère (70%)';
  if (level === compressionSettings.MEDIUM) return 'Moyenne (50%)';
  if (level === compressionSettings.AGGRESSIVE) return 'Agressive (30%)';
  
  // Pour les valeurs numériques personnalisées
  if (typeof level === 'number') {
    return `${Math.round(level * 100)}%`;
  }
  
  return 'Moyenne (50%)';
}

/**
 * Calcule les statistiques de compression
 * @param {number} originalSize - Taille originale
 * @param {number} compressedSize - Taille compressée
 * @returns {Object} Statistiques avec reduction et percentage
 */
export function getCompressionStats(originalSize, compressedSize) {
  const reduction = originalSize - compressedSize;
  const percentage = originalSize > 0 ? Math.round((reduction / originalSize) * 100) : 0;
  
  return {
    reduction,
    percentage,
    originalSize,
    compressedSize
  };
}
