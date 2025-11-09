// Utilities to bypass common cookie/consent popups on pages

export async function bypassCookiePopups(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      function: () => {
        const selectors = [
          '[id*="cookie"] button, [class*="cookie"] button',
          '[id*="gdpr"] button, [class*="gdpr"] button',
          '[id*="consent"] button, [class*="consent"] button',
          'button[data-testid*="accept"], button[data-testid*="agree"]',
          'button[id*="accept"], button[id*="agree"]',
          'button[class*="accept"], button[class*="agree"]',
          'button:contains("Accepter")',
          'button:contains("J\'accepte")',
          'button:contains("Tout accepter")',
          'button:contains("Accept")',
          'button:contains("Accept All")',
          'button:contains("Agree")',
          'button:contains("Akzeptieren")',
          'button:contains("Alle akzeptieren")',
          'button:contains("Reject")',
          'button:contains("Decline")',
          'button:contains("Refuser")',
          '.fc-consent-root button[data-testid="accept-all"]',
          '.onetrust-banner-container button#onetrust-accept-btn-handler',
          '.cookiebot button[data-cookiebot-action="accept"]',
          '#usercentrics-root button[data-testid="uc-accept-all-button"]',
          '.cmp button.cmp__btn-accept-all',
          '.modal-cookie button, .cookie-modal button',
          '.cookie-popup button, .gdpr-popup button'
        ];

        let clicked = false;
        for (const selector of selectors) {
          try {
            const buttons = document.querySelectorAll(selector);
            for (const button of buttons) {
              if (button.offsetParent !== null && !button.disabled) {
                button.click();
                clicked = true;
                console.log('Cookie popup bypassed with selector:', selector);
                break;
              }
            }
            if (clicked) break;
          } catch (e) { /* continue */ }
        }

        setTimeout(() => {
          const overlaySelectors = [
            '.cookie-overlay, .gdpr-overlay, .consent-overlay',
            '[class*="overlay"][class*="cookie"]',
            '.modal-backdrop'
          ];
          for (const selector of overlaySelectors) {
            const overlays = document.querySelectorAll(selector);
            overlays.forEach(overlay => { if (overlay.style.display !== 'none') overlay.style.display = 'none'; });
          }
        }, 500);
      }
    });
  } catch (error) {
    console.log('Erreur lors du contournement des cookies:', error);
  }
}
