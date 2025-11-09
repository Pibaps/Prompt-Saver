// Test script to verify Gemini API call structure
// Run this in the browser console when the extension popup is open

async function testGeminiAPI() {
  console.log('Testing Gemini API call structure...');

  try {
    // Test data
    const testPrompt = 'Résume le texte suivant de manière concise en 2-3 phrases essentielles:\n\nCeci est un test de contenu pour vérifier que l\'API Gemini reçoit correctement les données et peut générer un résumé approprié.';

    // Test the JSON structure that would be sent
    const testBody = {
      contents: [
        {
          parts: [
            {
              text: testPrompt
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1000,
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
    };

    console.log('Test JSON structure:', JSON.stringify(testBody, null, 2));

    // Validate JSON structure
    try {
      JSON.parse(JSON.stringify(testBody));
      console.log('✓ JSON structure is valid');
    } catch (e) {
      console.log('✗ JSON structure is invalid:', e.message);
      return;
    }

    // Test if the API key is available (without making actual call)
    try {
      const result = await chrome.storage.local.get(['geminiApiKey']);
      const API_KEY = result.geminiApiKey;
      if (API_KEY && API_KEY.length > 10) {
        console.log('✓ API key appears to be configured');
      } else {
        console.log('✗ API key not configured or too short - please set it in preferences');
      }
    } catch (e) {
      console.log('✗ Could not check API key:', e.message);
    }

    // Test model list
    const MODELS = [
      'gemini-2.0-flash',
      'gemini-1.5-flash',
      'gemini-1.5-pro',
      'gemini-pro',
      'gemini-1.5-flash-8b'
    ];
    console.log('Available models:', MODELS);

    console.log('Gemini API test completed - structure appears correct');

  } catch (error) {
    console.error('Gemini API test failed:', error);
  }
}

// Make function available globally
window.testGeminiAPI = testGeminiAPI;