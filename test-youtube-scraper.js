// Test script pour diagnostiquer le scraping YouTube
// À exécuter dans la console de l'extension (background page)

console.log('=== DIAGNOSTIC SCRAPING YOUTUBE ===');

// Test URL YouTube
const testUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; // Rick Roll pour test

console.log('Test de scraping YouTube avec URL:', testUrl);

// Import du scraper
import { scrapeYouTubeTranscript } from './services/scraper/youtube.js';

async function testYouTubeScraping() {
  try {
    console.log('Début du test de scraping...');
    const result = await scrapeYouTubeTranscript(testUrl);
    console.log('=== SUCCÈS ===');
    console.log('Résultat:', result);
    console.log('Titre:', result.title);
    console.log('Longueur contenu:', result.content.length);
    console.log('Compression:', result.compressionLevel);
  } catch (error) {
    console.error('=== ÉCHEC ===');
    console.error('Erreur:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Lancer le test
testYouTubeScraping();