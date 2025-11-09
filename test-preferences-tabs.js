// Test script to verify tab functionality in preferences
// Run this in the browser console when on the preferences page

function testPreferencesTabs() {
  console.log('Testing preferences tabs...');

  try {
    // Test if elements exist
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabPanes = document.querySelectorAll('.tab-pane');

    console.log('Found tab buttons:', tabButtons.length);
    console.log('Found tab panes:', tabPanes.length);

    // Test each tab button
    tabButtons.forEach((button, index) => {
      console.log(`Tab button ${index}:`, {
        text: button.textContent.trim(),
        dataTab: button.dataset.tab,
        isActive: button.classList.contains('active')
      });
    });

    // Test each tab pane
    tabPanes.forEach((pane, index) => {
      console.log(`Tab pane ${index}:`, {
        id: pane.id,
        isActive: pane.classList.contains('active'),
        isVisible: pane.style.display !== 'none'
      });
    });

    // Test manual tab switching
    console.log('Testing manual tab switch...');
    const generalButton = document.querySelector('[data-tab="general"]');
    const summarizationButton = document.querySelector('[data-tab="summarization"]');

    if (generalButton) {
      console.log('Clicking general tab...');
      generalButton.click();
      setTimeout(() => {
        console.log('After general tab click:', {
          generalActive: document.getElementById('general-tab').classList.contains('active'),
          summarizationActive: document.getElementById('summarization-tab').classList.contains('active')
        });
      }, 100);
    }

    if (summarizationButton) {
      setTimeout(() => {
        console.log('Clicking summarization tab...');
        summarizationButton.click();
        setTimeout(() => {
          console.log('After summarization tab click:', {
            generalActive: document.getElementById('general-tab').classList.contains('active'),
            summarizationActive: document.getElementById('summarization-tab').classList.contains('active')
          });
        }, 100);
      }, 200);
    }

    console.log('Tab testing completed');

  } catch (error) {
    console.error('Tab testing failed:', error);
  }
}

// Make function available globally
window.testPreferencesTabs = testPreferencesTabs;