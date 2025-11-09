// Test script pour vérifier les préférences générales
// À exécuter dans la console de n'importe quelle page de l'extension

console.log('=== TEST PRÉFÉRENCES GÉNÉRALES ===');

// Test 1: Sauvegarder des préférences
async function testSavePreferences() {
  console.log('Test 1: Sauvegarde des préférences...');
  try {
    await chrome.storage.local.set({
      theme: 'light',
      sidebarCollapsed: true
    });
    console.log('✅ Préférences sauvegardées');
  } catch (e) {
    console.error('❌ Erreur sauvegarde:', e);
  }
}

// Test 2: Charger et appliquer les préférences
async function testLoadPreferences() {
  console.log('Test 2: Chargement des préférences...');
  try {
    const result = await chrome.storage.local.get(['theme', 'sidebarCollapsed']);
    console.log('📖 Préférences chargées:', result);

    // Appliquer le thème
    const theme = result.theme || 'dark';
    document.body.classList.toggle('light-theme', theme === 'light');
    console.log('🎨 Thème appliqué:', theme);

    // Appliquer l'état de la sidebar
    const sidebarCollapsed = result.sidebarCollapsed || false;
    const sidebar = document.querySelector('.sidebar');
    const content = document.querySelector('.content');

    if (sidebar && content) {
      if (sidebarCollapsed) {
        sidebar.classList.add('collapsed');
        content.classList.add('sidebar-collapsed');
        console.log('📱 Sidebar réduite');
      } else {
        sidebar.classList.remove('collapsed');
        content.classList.remove('sidebar-collapsed');
        console.log('📱 Sidebar étendue');
      }
    }

    console.log('✅ Préférences appliquées');
  } catch (e) {
    console.error('❌ Erreur chargement:', e);
  }
}

// Test 3: Vérifier les classes CSS
function testCSSClasses() {
  console.log('Test 3: Vérification des classes CSS...');

  const hasLightTheme = document.body.classList.contains('light-theme');
  const sidebar = document.querySelector('.sidebar');
  const content = document.querySelector('.content');

  const sidebarCollapsed = sidebar?.classList.contains('collapsed');
  const contentCollapsed = content?.classList.contains('sidebar-collapsed');

  console.log('🌞 Thème clair appliqué:', hasLightTheme);
  console.log('📱 Sidebar collapsed:', sidebarCollapsed);
  console.log('📄 Content collapsed:', contentCollapsed);
}

// Lancer les tests
async function runTests() {
  await testSavePreferences();
  await testLoadPreferences();
  testCSSClasses();

  console.log('=== TESTS TERMINÉS ===');
  console.log('Vérifiez visuellement que le thème et la sidebar ont changé !');
}

runTests();