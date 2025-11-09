# Persistance de Navigation - Comment ça marche

## 🎯 Fonctionnalités

Le système de persistance sauvegarde automatiquement :
1. **La page actuelle** où vous êtes
2. **L'onglet actif** dans chaque page (si elle a des onglets)
3. **La position de scroll** de chaque page

## 🔄 Comportement

### Quand vous naviguez dans l'extension :
- ✅ Chaque changement d'onglet est sauvegardé
- ✅ Chaque scroll est sauvegardé (avec debounce de 300ms)
- ✅ Chaque changement de page est sauvegardé

### Quand vous quittez l'extension :
- ✅ Tout reste en mémoire dans `chrome.storage.local`

### Quand vous revenez dans l'extension :
- ✅ **Si vous cliquez sur l'icône** → Vous revenez sur la dernière page visitée
- ✅ **Si vous cliquez sur un lien spécifique** → Vous allez sur cette page
- ✅ Dans tous les cas → Position de scroll et onglet actif sont restaurés

## 🔧 Mécanisme technique

### 1. Redirection intelligente
```javascript
// Quand l'extension s'ouvre sur usage.html
if (pageActuelle === 'usage' && pageSauvegardée !== 'usage') {
  // Redirige vers la dernière page visitée
  window.location.replace(pageSauvegardée + '.html');
}
```

### 2. Navigation intentionnelle
```javascript
// Si vous cliquez volontairement sur "Usage"
sessionStorage.setItem('intentionalNavigation', 'true');
// → Pas de redirection automatique
```

### 3. Sauvegarde persistante
```javascript
// Structure des données sauvegardées
{
  "currentPage": "preferences",
  "activeTab": {
    "preferences": "summarization",
    "sources": "general"
  },
  "scrollPosition": {
    "preferences": 450,
    "usage": 0
  }
}
```

## 📝 Notes importantes

- Le système respecte les clics intentionnels sur les liens
- La redirection utilise `window.location.replace()` pour ne pas polluer l'historique
- Le debounce évite trop d'écritures pendant le scroll
- Tout est asynchrone pour ne pas bloquer l'interface

## 🧪 Pour tester

1. Ouvrez `test-navigation-persistence.html`
2. Changez d'onglet, scrollez
3. Rechargez la page (F5)
4. Vérifiez que tout est restauré

Dans l'extension Chrome :
1. Naviguez vers Préférences
2. Changez d'onglet
3. Cliquez ailleurs dans Chrome
4. Cliquez sur l'icône de l'extension
5. → Vous devriez être de retour sur Préférences, même onglet, même scroll
