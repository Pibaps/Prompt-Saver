// Map AI types to base URLs and injection functions

export function buildInjector(aiType, { temporary = false } = {}) {
  let baseUrl;
  let injectScript;

  switch (aiType) {
    case 'notebooklm':
      baseUrl = 'https://notebooklm.google.com/';
      injectScript = (prompt) => {
        const injectPrompt = (retry = 5) => {
          const textArea = document.querySelector('textarea.query-box-input');
          const submitButton = document.querySelector('button.submit-button');
          if (textArea && submitButton) {
            textArea.value = prompt;
            textArea.dispatchEvent(new Event('input', { bubbles: true }));
            setTimeout(() => submitButton.click(), 500);
          } else if (retry > 0) {
            setTimeout(() => injectPrompt(retry - 1), 500);
          } else {
            console.error('Impossible de trouver les éléments nécessaires.');
          }
        };
        injectPrompt();
      };
      break;
    case 'gemini':
      baseUrl = 'https://gemini.google.com/';
      injectScript = (prompt) => {
        const injectPrompt = (retry = 5) => {
          const textArea = document.querySelector('rich-textarea .ql-editor');
          const submitButton = document.querySelector('button.send-button');
          if (textArea && submitButton) {
            textArea.innerHTML = `<p>${prompt}</p>`;
            textArea.dispatchEvent(new Event('input', { bubbles: true }));
            setTimeout(() => submitButton.click(), 500);
          } else if (retry > 0) {
            setTimeout(() => injectPrompt(retry - 1), 500);
          } else {
            console.error('Impossible de trouver les éléments nécessaires.');
          }
        };
        injectPrompt();
      };
      break;
    case 'perplexity':
      baseUrl = 'https://www.perplexity.ai/';
      injectScript = (prompt) => {
        let injectionSuccess = false;
        const injectPrompt = (retry = 10) => {
          const textArea = document.querySelector('div[contenteditable="true"]#ask-input');
          if (textArea) {
            textArea.focus(); textArea.click();
            setTimeout(() => {
              document.execCommand('insertText', false, prompt);
              if (!textArea.textContent || textArea.textContent.trim() === '') {
                textArea.innerHTML = `<p dir="auto"><span data-lexical-text="true">${prompt}</span></p>`;
                ['input','change','keyup','keydown'].forEach(t => textArea.dispatchEvent(new Event(t, { bubbles: true })));
              }
              setTimeout(() => {
                const submitButton = document.querySelector('button[data-testid="submit-button"]');
                if (submitButton) { injectionSuccess = true; submitButton.click(); }
                else { console.warn('Bouton submit de Perplexity non trouvé.'); }
              }, 1200);
            }, 300);
          } else if (retry > 0) {
            setTimeout(() => injectPrompt(retry - 1), 500);
          } else {
            console.error('Impossible de trouver le champ de saisie de Perplexity (#ask-input).');
          }
        };
        injectPrompt();
        setTimeout(() => {
          if (!injectionSuccess) {
            const encodedPrompt = encodeURIComponent(prompt);
            window.location.href = `https://www.perplexity.ai/?q=${encodedPrompt}`;
          }
        }, 3000);
      };
      break;
    default: {
      baseUrl = temporary ? 'https://chatgpt.com/?temporary-chat=true' : 'https://chatgpt.com/';
      injectScript = (prompt) => {
        const injectPrompt = (retry = 5) => {
          let textArea = document.querySelector('div[contenteditable="true"]#prompt-textarea');
          let submitButton = document.querySelector('button[data-testid="send-button"]');
          const stayLoggedOutLink = document.querySelector('a[data-testid="dismiss-welcome"]');
          if (stayLoggedOutLink) { stayLoggedOutLink.click(); }
          else if (retry > 0) { setTimeout(() => injectPrompt(retry - 1), 1000); }
          if (!textArea) textArea = document.querySelector('textarea[data-virtualkeyboard="true"]');
          if (!submitButton) submitButton = document.querySelector('button[data-testid="composer-speech-button"]');
          if (textArea && submitButton) {
            textArea.innerHTML = `<p>${prompt}</p>`;
            textArea.dispatchEvent(new Event('input', { bubbles: true }));
            setTimeout(() => submitButton.click(), 500);
          } else if (retry > 0) {
            setTimeout(() => injectPrompt(retry - 1), 500);
          } else {
            console.error('Impossible de trouver les éléments nécessaires pour ChatGPT. Tentative de fallback avec URL.');
            const encodedPrompt = encodeURIComponent(prompt);
            const fallbackUrl = temporary ? `https://chatgpt.com/?temporary-chat=true&prompt=${encodedPrompt}` : `https://chatgpt.com/?prompt=${encodedPrompt}`;
            window.location.href = fallbackUrl;
          }
        };
        injectPrompt();
      };
    }
  }

  return { baseUrl, injectScript };
}
