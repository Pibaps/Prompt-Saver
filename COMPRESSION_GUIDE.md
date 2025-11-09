# Guide de Compression de Contenu

## 📋 Vue d'ensemble

Le système de compression permet de réduire la taille du contenu scrappé des URLs/pages pour optimiser l'utilisation des limites de caractères des différents modèles d'IA.

La compression utilise une technique **TF-IDF Extractive Summarization** qui identifie et conserve les phrases les plus importantes du texte original.

## 🎯 Niveaux de compression

| Niveau | Ratio | Description | Usage recommandé |
|--------|-------|-------------|------------------|
| **Aucune** | 100% | Texte complet sans compression | Pages < 5000 caractères |
| **Légère** | 70% | Conservation de 70% du contenu | Pages de 5000-15000 caractères |
| **Moyenne** | 50% | Conservation de 50% du contenu | Pages de 15000-50000 caractères (défaut recommandé) |
| **Agressive** | 30% | Conservation de 30% du contenu | Pages > 50000 caractères |
| **Auto** | Variable | Sélection automatique selon la taille | Mode intelligent adaptatif |

## 🚀 Utilisation

### 1. Mode Automatique

Lors du scraping, le système peut appliquer automatiquement la compression selon la taille du contenu :

- **< 5000 caractères** : Aucune compression
- **5000-15000 caractères** : Compression légère (70%)
- **15000-50000 caractères** : Compression moyenne (50%)
- **> 50000 caractères** : Compression agressive (30%)

### 2. Mode Global (Toutes les URLs)

Après le scraping, vous pouvez appliquer le même niveau de compression à toutes les URLs en une seule action :

1. Cliquez sur l'un des boutons dans la section "Appliquer à toutes les URLs"
2. Choisissez le niveau souhaité : Aucune, Légère, Moyenne, Agressive, ou Auto
3. Toutes les URLs seront compressées instantanément

### 3. Mode Par URL (Compression individuelle)

Pour chaque URL scrappée, vous pouvez :

1. Sélectionner un niveau de compression dans le menu déroulant
2. Cliquer sur le bouton ✓ pour appliquer
3. Chaque URL peut avoir un niveau différent

## 📊 Indicateurs visuels

### Badge de compression active
Lorsqu'une compression est appliquée, un badge vert apparaît :
```
🗜️ Légère
Original: 15000 → 10500 caractères (-30%)
```

### Statistiques de réduction
- Taille originale et taille compressée
- Pourcentage de réduction
- Nombre de caractères économisés

## 💾 Persistance des paramètres

Les paramètres de compression sont sauvegardés automatiquement :
- **Mode global** : Appliqué à toutes les nouvelles URLs scrappées
- **Paramètres par URL** : Mémorisés pour chaque URL spécifique
- Les paramètres sont conservés entre les sessions

## 🔧 Fonctionnement technique

### TF-IDF Extractive Summarization

1. **Découpage en phrases** : Le texte est divisé en phrases individuelles
2. **Analyse de fréquence** : Calcul de la fréquence de chaque mot (Term Frequency)
3. **Scoring des phrases** : Chaque phrase reçoit un score basé sur ses mots
4. **Sélection** : Les N% meilleures phrases sont conservées
5. **Réorganisation** : Les phrases sont remises dans l'ordre original

### Avantages
- ✅ Préserve l'ordre logique du texte
- ✅ Conserve les phrases les plus informatives
- ✅ Rapide et efficace
- ✅ Pas de dépendance externe
- ✅ Fonctionne hors ligne

### Limites
- ⚠️ La compression est irréversible (mais l'original est conservé en mémoire)
- ⚠️ Les phrases courtes peuvent être surreprésentées
- ⚠️ Le contexte peut être légèrement réduit

## 📈 Exemples d'utilisation

### Scénario 1 : Article de blog (12000 caractères)
- **Action** : Appliquer compression "Légère" (70%)
- **Résultat** : ~8400 caractères
- **Bénéfice** : Gain de 3600 caractères tout en conservant l'essentiel

### Scénario 2 : Documentation technique (45000 caractères)
- **Action** : Appliquer compression "Moyenne" (50%)
- **Résultat** : ~22500 caractères
- **Bénéfice** : Rentre dans la limite de ChatGPT/Gemini

### Scénario 3 : Plusieurs URLs de tailles variables
- **Action** : Mode "Auto" pour toutes
- **Résultat** : Compression adaptée à chaque page
- **Bénéfice** : Optimisation automatique sans effort

## 🎨 Interface utilisateur

### Section de contrôle global
```
┌─────────────────────────────────────────────┐
│ 📚 Appliquer à toutes les URLs:            │
│ [Aucune] [Légère] [Moyenne] [Agressive] [Auto] │
└─────────────────────────────────────────────┘
```

### Contrôle individuel par URL
```
┌─────────────────────────────────────────────┐
│ 🌐 https://example.com/article             │
│ 15000 caractères                            │
│                                             │
│ 🗜️ Légère                                  │
│ 15000 → 10500 caractères (-30%)            │
│                                             │
│ 🗜️ Compression: [▼ Moyenne] [✓ Appliquer]  │
└─────────────────────────────────────────────┘
```

## ⚡ Conseils et bonnes pratiques

1. **Testez différents niveaux** : Commencez par "Moyenne" puis ajustez selon vos besoins
2. **Utilisez Auto pour débuter** : Le mode automatique choisit intelligemment
3. **Comparez avant/après** : Vérifiez que le contenu essentiel est conservé
4. **Compression progressive** : Pour les très longs textes, commencez par "Légère"
5. **Vérifiez le compteur** : Assurez-vous de rester sous la limite du modèle d'IA

## 🐛 Dépannage

### Le contenu semble tronqué
- Essayez un niveau de compression moins agressif
- Vérifiez que le contenu original n'était pas déjà très court

### La compression ne s'applique pas
- Assurez-vous de cliquer sur le bouton ✓
- Vérifiez que la page a bien été scrappée

### Les statistiques ne s'affichent pas
- Actualisez l'interface après compression
- Le contenu doit être scrappé au préalable

## 📝 API JavaScript (pour développeurs)

```javascript
import { 
  compressTextByLevel, 
  compressionSettings, 
  autoSelectCompression 
} from './js/services/compression.js';

// Compression avec niveau prédéfini
const compressed = compressTextByLevel(text, 'MEDIUM');

// Compression avec sélection automatique
const ratio = autoSelectCompression(text.length);
const compressed = compressTextByLevel(text, ratio);

// Accès aux niveaux
console.log(compressionSettings.LIGHT); // 0.7
```

## 🔄 Mises à jour futures possibles

- [ ] Aperçu avant/après compression
- [ ] Export des statistiques de compression
- [ ] Algorithmes de compression alternatifs
- [ ] Compression sélective par sections
- [ ] Historique des compressions

---

**Version** : 1.0.0  
**Date** : Novembre 2025  
**Auteur** : Prompt Saver Extension
