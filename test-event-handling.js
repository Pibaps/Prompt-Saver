// Test script to verify event handling works correctly
// Run this in the browser console when the extension popup is open

function testEventHandling() {
  console.log('Testing event handling...');

  try {
    // Test if global summary buttons exist
    const globalSummaryBtns = document.querySelectorAll('.global-summary-btn');
    console.log(`Found ${globalSummaryBtns.length} global summary buttons`);

    // Test if global compression buttons exist
    const globalCompressionBtns = document.querySelectorAll('.global-compression-btn');
    console.log(`Found ${globalCompressionBtns.length} global compression buttons`);

    // Test if individual summary buttons exist
    const summaryBtns = document.querySelectorAll('.summarize-btn');
    console.log(`Found ${summaryBtns.length} individual summary buttons`);

    // Test if copy summary buttons exist
    const copyBtns = document.querySelectorAll('.copy-summary-btn');
    console.log(`Found ${copyBtns.length} copy summary buttons`);

    // Test event binding by checking if buttons have event listeners
    // (This is a basic check - in reality we'd need to inspect the actual listeners)
    globalSummaryBtns.forEach((btn, index) => {
      if (btn.dataset.action) {
        console.log(`✓ Global summary button ${index} has action: ${btn.dataset.action}`);
      } else {
        console.log(`✗ Global summary button ${index} missing action`);
      }
    });

    globalCompressionBtns.forEach((btn, index) => {
      if (btn.dataset.level) {
        console.log(`✓ Global compression button ${index} has level: ${btn.dataset.level}`);
      } else {
        console.log(`✗ Global compression button ${index} missing level`);
      }
    });

    console.log('Event handling test completed');

  } catch (error) {
    console.error('Event handling test failed:', error);
  }
}

// Make function available globally
window.testEventHandling = testEventHandling;