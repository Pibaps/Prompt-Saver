// Gestion de la persistance de la navigation et du scroll
(function() {
  'use strict';

  const STORAGE_KEYS = {
    ACTIVE_TAB: 'activeTab',
    SCROLL_POSITION: 'scrollPosition',
    CURRENT_PAGE: 'currentPage'
  };

  // Récupérer le nom de la page courante
  function getCurrentPage() {
    const path = window.location.pathname;
    const page = path.split('/').pop().replace('.html', '') || 'usage';
    return page;
  }

  // Sauvegarder l'onglet actif (pour les pages avec onglets)
  async function saveActiveTab(tabId) {
    const page = getCurrentPage();
    try {
      const data = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_TAB);
      const activeTabs = data[STORAGE_KEYS.ACTIVE_TAB] || {};
      activeTabs[page] = tabId;
      await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_TAB]: activeTabs });
    } catch (e) {
      console.error('Error saving active tab:', e);
    }
  }

  // Récupérer l'onglet actif sauvegardé
  async function getActiveTab() {
    const page = getCurrentPage();
    try {
      const data = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_TAB);
      const activeTabs = data[STORAGE_KEYS.ACTIVE_TAB] || {};
      return activeTabs[page] || null;
    } catch (e) {
      console.error('Error getting active tab:', e);
      return null;
    }
  }

  // Sauvegarder la position de scroll
  async function saveScrollPosition(position) {
    const page = getCurrentPage();
    try {
      const data = await chrome.storage.local.get(STORAGE_KEYS.SCROLL_POSITION);
      const scrollPositions = data[STORAGE_KEYS.SCROLL_POSITION] || {};
      scrollPositions[page] = position;
      await chrome.storage.local.set({ [STORAGE_KEYS.SCROLL_POSITION]: scrollPositions });
    } catch (e) {
      console.error('Error saving scroll position:', e);
    }
  }

  // Récupérer la position de scroll sauvegardée
  async function getScrollPosition() {
    const page = getCurrentPage();
    try {
      const data = await chrome.storage.local.get(STORAGE_KEYS.SCROLL_POSITION);
      const scrollPositions = data[STORAGE_KEYS.SCROLL_POSITION] || {};
      return scrollPositions[page] || 0;
    } catch (e) {
      console.error('Error getting scroll position:', e);
      return 0;
    }
  }

  // Debounce pour limiter la fréquence de sauvegarde
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // Sauvegarder la page courante
  async function saveCurrentPage() {
    const page = getCurrentPage();
    try {
      await chrome.storage.local.set({ [STORAGE_KEYS.CURRENT_PAGE]: page });
    } catch (e) {
      console.error('Error saving current page:', e);
    }
  }

  // Récupérer la page sauvegardée
  async function getSavedPage() {
    try {
      const data = await chrome.storage.local.get(STORAGE_KEYS.CURRENT_PAGE);
      return data[STORAGE_KEYS.CURRENT_PAGE] || 'usage';
    } catch (e) {
      console.error('Error getting saved page:', e);
      return 'usage';
    }
  }

  // Vérifier si on doit rediriger vers la dernière page
  async function checkAndRedirect() {
    const currentPage = getCurrentPage();
    const savedPage = await getSavedPage();
    
    // Si on est sur usage.html et qu'une autre page était sauvegardée
    // ET que ce n'est pas un refresh intentionnel (vérifié via sessionStorage)
    if (currentPage === 'usage' && savedPage && savedPage !== 'usage') {
      // Vérifier si c'est un clic intentionnel sur le lien usage
      const isIntentional = sessionStorage.getItem('intentionalNavigation');
      if (!isIntentional) {
        const currentUrl = window.location.href;
        const baseUrl = currentUrl.substring(0, currentUrl.lastIndexOf('/') + 1);
        window.location.replace(baseUrl + savedPage + '.html');
        return true;
      } else {
        // Supprimer le flag et continuer normalement
        sessionStorage.removeItem('intentionalNavigation');
      }
    }
    return false;
  }

  // Initialiser la persistance de la navigation
  async function initNavigationPersistence() {
    // Sauvegarder la page courante
    await saveCurrentPage();

    const contentElement = document.querySelector('.content');
    if (!contentElement) return;

    // Restaurer la position de scroll
    const savedScrollPosition = await getScrollPosition();
    if (savedScrollPosition > 0) {
      // Petit délai pour s'assurer que le contenu est chargé
      setTimeout(() => {
        contentElement.scrollTop = savedScrollPosition;
      }, 50);
    }

    // Écouter les changements de scroll et sauvegarder
    const debouncedSaveScroll = debounce((e) => {
      saveScrollPosition(e.target.scrollTop);
    }, 300);

    contentElement.addEventListener('scroll', debouncedSaveScroll);

    // Gérer les onglets s'ils existent
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabPanes = document.querySelectorAll('.tab-pane');

    if (tabButtons.length > 0) {
      // Restaurer l'onglet actif
      const savedTab = await getActiveTab();
      
      if (savedTab) {
        // Désactiver tous les onglets
        tabButtons.forEach(btn => btn.classList.remove('active'));
        tabPanes.forEach(pane => pane.classList.remove('active'));

        // Activer l'onglet sauvegardé
        const targetButton = document.querySelector(`.tab-button[data-tab="${savedTab}"]`);
        const targetPane = document.getElementById(`${savedTab}-tab`);

        if (targetButton && targetPane) {
          targetButton.classList.add('active');
          targetPane.classList.add('active');
        }
      }

      // Écouter les clics sur les onglets
      tabButtons.forEach(button => {
        button.addEventListener('click', () => {
          const tabId = button.getAttribute('data-tab');
          if (tabId) {
            saveActiveTab(tabId);
            // Réinitialiser le scroll quand on change d'onglet
            saveScrollPosition(0);
          }
        });
      });
    }

    // Intercepter les clics sur les liens de navigation
    const navLinks = document.querySelectorAll('.nav-link, a[href$=".html"]');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (href && href.endsWith('.html')) {
          const pageName = href.replace('.html', '').split('/').pop();
          // Marquer comme navigation intentionnelle si c'est vers usage
          if (pageName === 'usage') {
            sessionStorage.setItem('intentionalNavigation', 'true');
          }
          // Sauvegarder immédiatement la page de destination
          chrome.storage.local.set({ [STORAGE_KEYS.CURRENT_PAGE]: pageName });
        }
      });
    });
  }

  // Initialiser quand le DOM est prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', async () => {
      // Vérifier d'abord si on doit rediriger
      const redirected = await checkAndRedirect();
      if (!redirected) {
        await initNavigationPersistence();
      }
    });
  } else {
    (async () => {
      const redirected = await checkAndRedirect();
      if (!redirected) {
        await initNavigationPersistence();
      }
    })();
  }

  // Exporter les fonctions pour utilisation externe si nécessaire
  window.navigationPersistence = {
    saveActiveTab,
    getActiveTab,
    saveScrollPosition,
    getScrollPosition,
    getCurrentPage,
    saveCurrentPage,
    getSavedPage
  };

})();
