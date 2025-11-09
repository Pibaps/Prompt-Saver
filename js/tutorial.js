document.addEventListener('DOMContentLoaded', async () => {
    // Load global preferences first
    await loadGlobalPreferences();

    // Initialize sidebar toggle
    initializeSidebarToggle();

    const toggleLinks = document.querySelectorAll('.toggle-section');
    toggleLinks.forEach(link => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const sectionId = link.getAttribute('data-section');
        const section = document.getElementById(sectionId);
        if (section) {
          section.classList.toggle('visible');
        }
      });
    });
  });

// Load and apply global preferences (theme and sidebar state)
async function loadGlobalPreferences() {
  try {
    console.log('Loading global preferences...');
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed']);
    const theme = result.theme || 'dark';
    const sidebarCollapsed = result.sidebarCollapsed || false;

    console.log('Applying theme:', theme);
    // Apply theme to body
    document.body.classList.toggle('light-theme', theme === 'light');

    console.log('Applying sidebar state:', sidebarCollapsed);
    // Apply sidebar collapsed state
    const sidebar = document.querySelector('.sidebar');
    const content = document.querySelector('.content');

    if (sidebar && content) {
      if (sidebarCollapsed) {
        sidebar.classList.add('collapsed');
        content.classList.add('sidebar-collapsed');
      } else {
        sidebar.classList.remove('collapsed');
        content.classList.remove('sidebar-collapsed');
      }
      
      // Update toggle button icon
      const sidebarToggle = document.getElementById('sidebar-toggle');
      if (sidebarToggle) {
        const icon = sidebarToggle.querySelector('i');
        if (icon) {
          icon.className = sidebarCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';
        }
      }
    }

    console.log('Global preferences applied successfully');
  } catch (e) {
    console.error('Error loading global preferences:', e);
  }
}

// Initialize sidebar toggle button
function initializeSidebarToggle() {
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  const content = document.querySelector('.content');

  if (sidebarToggle && sidebar && content) {
    sidebarToggle.addEventListener('click', async () => {
      const isCollapsed = sidebar.classList.toggle('collapsed');
      content.classList.toggle('sidebar-collapsed', isCollapsed);
      const icon = sidebarToggle.querySelector('i');
      if (icon) icon.className = isCollapsed ? 'fas fa-arrow-right' : 'fas fa-bars';

      // Save state to global preferences
      try {
        await chrome.storage.local.set({ sidebarCollapsed: isCollapsed });
        console.log('Sidebar collapsed state saved:', isCollapsed);
      } catch (e) {
        console.error('Error saving sidebar collapsed state:', e);
      }
    });
  }
}