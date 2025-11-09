# Intégration de la gestion des fichiers locaux

## Résumé des modifications

Cette mise à jour ajoute la possibilité d'uploader et d'utiliser des fichiers textuels locaux dans les prompts, de la même manière que les URLs scrapées.

## Fichiers créés

1. **js/services/fileManager.js**
   - Module de gestion des fichiers
   - Validation des types de fichiers (texte uniquement)
   - Lecture du contenu avec FileReader API
   - Formatage de la taille et icônes par extension
   - Extensions autorisées : .txt, .csv, .c, .cpp, .java, .py, .js, .html, .css, .json, .md, .xml, .yaml, etc.
   - Limite : 10MB par fichier

2. **test-file-upload.html**
   - Page de test pour valider le système d'upload
   - Test de l'UI et des fonctionnalités

## Fichiers modifiés

### HTML

1. **html/usage.html**
   - Ajout d'une section "Fichiers locaux" avec input de fichier
   - Bouton "Ajouter des fichiers"
   - Zone d'affichage de la liste des fichiers
   - Mise à jour du placeholder reminder pour inclure [FILE1], [FILE2], etc.

2. **html/sources.html**
   - Ajout d'un onglet "Fichiers locaux"
   - Section de résumé des fichiers
   - Liste de gestion des fichiers uploadés

3. **html/tutorial.html**
   - Nouvelle section documentant l'utilisation des fichiers
   - Mise à jour de la FAQ

### CSS

1. **css/styles.css**
   - Styles pour les sections de fichiers (.file-list, .file-item, etc.)
   - Styles pour les boutons d'ajout de fichiers
   - Styles pour l'affichage des fichiers dans la page sources
   - Styles pour les icônes et métadonnées des fichiers
   - Styles pour les modes RAW/SUMMARY

### JavaScript

1. **js/popup/index.js**
   - Import du module fileManager
   - Ajout des éléments DOM pour les fichiers (fileInput, addFileBtn, fileList)
   - Ajout de l'état `files` dans le data bridge
   - Fonctions `addFiles()` et `removeFile()`
   - Mise à jour de `restoreState()` pour charger les fichiers
   - Mise à jour de `saveState()` pour sauvegarder les fichiers
   - Ajout des callbacks dans wireEvents

2. **js/popup/ui.js**
   - Import des fonctions formatFileSize et getFileIcon
   - Ajout de fileList dans les éléments destructurés
   - Fonction `updateFileList()` pour afficher les fichiers
   - Mise à jour de `updateCharCounter()` pour inclure la longueur des fichiers
   - Export de updateFileList

3. **js/popup/events.js**
   - Ajout des éléments de fichier dans la destructuration
   - Ajout des callbacks addFiles et removeFile
   - Event listeners pour addFileBtn et fileInput
   - Mise à jour du submitBtn pour remplacer les placeholders [FILE1], [FILE2]

## Fonctionnalités implémentées

### Page principale (usage.html)

1. **Upload de fichiers**
   - Bouton "Ajouter des fichiers" ouvre un sélecteur
   - Support de sélection multiple
   - Validation automatique (type et taille)
   - Messages d'erreur explicites

2. **Liste des fichiers**
   - Affichage avec numéro, icône, nom, taille et nombre de caractères
   - Bouton de suppression pour chaque fichier
   - Design cohérent avec les URLs

3. **Placeholders**
   - [FILE1], [FILE2], etc. utilisables dans les prompts
   - Remplacement automatique lors de l'envoi
   - Compteur de caractères inclut le contenu des fichiers

### Page Gestion des sources (sources.html)

1. **Onglet Fichiers locaux**
   - Liste des fichiers uploadés
   - Prévisualisation du contenu
   - Boutons pour résumer chaque fichier
   - Toggle RAW/SUMMARY pour choisir le mode d'utilisation
   - Pas de compression (fichiers seulement en RAW ou SUMMARY)

2. **Résumé des fichiers**
   - Section dédiée pour résumer les fichiers
   - Sélection du prompt de résumé
   - Bouton "Tout résumer" pour traiter tous les fichiers
   - Affichage des résumés générés

## Contraintes techniques

1. **Types de fichiers acceptés**
   - Uniquement fichiers textuels
   - Extensions whitelistées
   - Vérification MIME type
   - Détection de caractères null (binaires)

2. **Limitations**
   - Taille maximale : 10MB par fichier
   - Pas de limite sur le nombre de fichiers
   - Lecture côté client (pas d'upload serveur)
   - Encodage UTF-8 pour la lecture

3. **Persistance**
   - Fichiers sauvegardés dans chrome.storage.local
   - Restaurés au rechargement de l'extension
   - Inclus dans l'export/import des données

## Workflow utilisateur

1. **Ajout de fichiers**
   - Aller dans "Utilisation"
   - Cliquer sur "Ajouter des fichiers"
   - Sélectionner un ou plusieurs fichiers textuels
   - Les fichiers apparaissent dans la liste avec [FILE1], [FILE2], etc.

2. **Utilisation dans un prompt**
   - Écrire le prompt avec [FILE1], [FILE2], etc.
   - Le contenu du fichier remplacera le placeholder
   - Le compteur de caractères inclut automatiquement les fichiers

3. **Gestion avancée**
   - Aller dans "Gestion des sources" > "Fichiers locaux"
   - Résumer un fichier avec l'IA
   - Choisir entre contenu brut (RAW) ou résumé (SUMMARY)
   - Le mode choisi affecte [FILEX] dans le prompt

## Avantages

- Interface cohérente avec les URLs
- Pas de backend nécessaire (lecture locale)
- Sécurisé (validation stricte des types)
- Flexible (RAW ou SUMMARY)
- Intégré avec le système de résumé existant
- Persistant (sauvegardé automatiquement)

## Tests recommandés

1. Upload d'un fichier .txt valide
2. Upload d'un fichier binaire (devrait être refusé)
3. Upload d'un fichier > 10MB (devrait être refusé)
4. Utilisation de [FILE1] dans un prompt
5. Résumé d'un fichier dans Gestion des sources
6. Persistance après fermeture/réouverture de l'extension
7. Export/import incluant les fichiers

## Notes de développement

- Le module fileManager est réutilisable et modulaire
- Les styles CSS sont cohérents avec l'existant
- Le code est commenté et suit les conventions du projet
- Pas de dépendances externes ajoutées
- Compatible avec tous les navigateurs supportant FileReader API
