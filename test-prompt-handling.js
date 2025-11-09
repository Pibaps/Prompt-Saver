// Test script to verify prompt handling works correctly
// Run this in the browser console when the extension popup is open

async function testPromptHandling() {
  console.log('Testing prompt handling...');

  try {
    // Test if summarization service is available
    if (typeof window.summarizationService === 'undefined') {
      console.log('✗ summarizationService not available globally');
      return;
    }

    // Test getting summary prompts
    const prompts = await window.summarizationService.getSummaryPrompts();
    console.log('Available prompts:', prompts);

    if (prompts.length === 0) {
      console.log('✗ No prompts available');
      return;
    }

    // Test prompt template replacement
    const testContent = 'This is a test content for summarization.';
    const testPrompt = prompts[0]; // First available prompt

    console.log('Test prompt template:', testPrompt.prompt);
    console.log('Test content:', testContent);

    // Manually replace placeholder to verify it works
    const filledPrompt = testPrompt.prompt.replace('{texte}', testContent);
    console.log('Filled prompt:', filledPrompt);

    // Test if the prompt has the correct placeholder
    if (testPrompt.prompt.includes('{texte}')) {
      console.log('✓ Prompt template contains {texte} placeholder');
    } else {
      console.log('✗ Prompt template missing {texte} placeholder');
    }

    // Test summarizeText function with template
    try {
      console.log('Testing summarizeText with template...');
      const summary = await window.summarizationService.summarizeText(testContent, testPrompt.prompt);
      console.log('✓ Summary generated successfully:', summary);
    } catch (error) {
      console.log('✗ summarizeText failed:', error.message);
    }

    console.log('Prompt handling test completed');

  } catch (error) {
    console.error('Prompt handling test failed:', error);
  }
}

// Make function available globally
window.testPromptHandling = testPromptHandling;