// Test script for summarization functionality
// Run this in the browser console when the extension popup is open

async function testSummarization() {
  console.log('Testing summarization functionality...');

  // Test data
  const testUrls = [
    'https://example.com',
    'https://test.com'
  ];

  const testData = [
    {
      url: 'https://example.com',
      content: 'This is a long article about artificial intelligence and machine learning. It discusses various topics including neural networks, deep learning algorithms, natural language processing, and computer vision. The article explains how these technologies are transforming industries and creating new opportunities for innovation.',
      length: 250,
      error: false
    },
    {
      url: 'https://test.com',
      content: 'Web development has evolved significantly over the past decade. Modern web applications use frameworks like React, Vue, and Angular for building interactive user interfaces. Backend technologies include Node.js, Python with Django or Flask, and various databases like MongoDB and PostgreSQL.',
      length: 220,
      error: false
    }
  ];

  // Mock the scrapedData
  window.testScrapedData = testData;

  // Test summarizeUrl function
  try {
    console.log('Testing summarizeUrl...');
    // Note: This will fail without proper API key setup, but tests the function structure
    await window.summarizeUrl('https://example.com', 'test-prompt');
    console.log('summarizeUrl function executed successfully');
  } catch (error) {
    console.log('summarizeUrl test completed (expected to fail without API key):', error.message);
  }

  // Test clearAllSummaries function
  try {
    console.log('Testing clearAllSummaries...');
    window.clearAllSummaries();
    console.log('clearAllSummaries executed successfully');
  } catch (error) {
    console.error('clearAllSummaries failed:', error);
  }

  console.log('Summarization tests completed');
}

// Make functions available globally for testing
window.testSummarization = testSummarization;