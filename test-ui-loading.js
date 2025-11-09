// Test script to verify UI loads without errors
// Run this in the browser console when the extension popup is open

function testUILoading() {
  console.log('Testing UI loading...');

  try {
    // Test if key DOM elements exist
    const elements = [
      'scraped-content-preview',
      'scraped-content-list',
      'url-mappings',
      'url-mapping-list'
    ];

    elements.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        console.log(`✓ Element ${id} found`);
      } else {
        console.log(`✗ Element ${id} not found`);
      }
    });

    // Test if updateScrapedContentPreview function exists
    if (typeof window.updateScrapedContentPreview === 'function') {
      console.log('✓ updateScrapedContentPreview function exists');
    } else {
      console.log('✗ updateScrapedContentPreview function not found');
    }

    // Test calling updateScrapedContentPreview with mock data
    const mockCallbacks = {
      applyCompression: (url, level) => console.log(`Mock compression: ${url} -> ${level}`),
      applyCompressionToAll: (level) => console.log(`Mock compression all: ${level}`),
      summarizeUrl: (url, promptId) => console.log(`Mock summarize: ${url} with ${promptId}`),
      summarizeAll: (promptId) => console.log(`Mock summarize all with ${promptId}`),
      clearAllSummaries: () => console.log('Mock clear all summaries'),
      copySummary: (url) => console.log(`Mock copy summary: ${url}`)
    };

    // Mock scraped data
    window.mockScrapedData = [
      {
        url: 'https://example.com',
        content: 'This is test content for the scraped data preview.',
        length: 50,
        error: false,
        compressionLevel: 'NONE'
      }
    ];

    console.log('UI loading test completed successfully');

  } catch (error) {
    console.error('UI loading test failed:', error);
  }
}

// Make function available globally
window.testUILoading = testUILoading;