# 📁 Nouvelle fonctionnalité : Fichiers locaux

## 🎯 Vue d'ensemble

Vous pouvez maintenant **uploader des fichiers textuels** directement dans l'extension et les utiliser dans vos prompts, exactement comme les URLs scrapées !

## ✨ Fonctionnalités

### Dans la page "Utilisation"

- **Bouton "Ajouter des fichiers"** : Upload de fichiers textuels (multi-sélection possible)
- **Liste des fichiers** : Affichage avec numéro, nom, taille et nombre de caractères
- **Placeholders** : Utilisez `[FILE1]`, `[FILE2]`, etc. dans vos prompts
- **Suppression facile** : Bouton ✕ pour retirer un fichier
- **Compteur de caractères** : Inclut automatiquement le contenu des fichiers

### Dans "Gestion des sources" > "Fichiers locaux"

- **Prévisualisation** : Voir le contenu de chaque fichier
- **Résumé IA** : Résumer un fichier avec l'IA
- **Mode RAW/SUMMARY** : Choisir entre contenu brut ou résumé
- **Gestion avancée** : Interface complète pour gérer vos fichiers

## 📝 Utilisation

### Étape 1 : Ajouter des fichiers

```
1. Allez dans "Utilisation"
2. Cliquez sur "Ajouter des fichiers"
3. Sélectionnez un ou plusieurs fichiers textuels
4. Les fichiers apparaissent dans la liste avec [FILE1], [FILE2], etc.
```

### Étape 2 : Utiliser dans un prompt

```
Exemple de prompt :
"Analyse ce code Python : [FILE1]
Compare-le avec cette documentation : [FILE2]"
```

Le contenu des fichiers remplacera automatiquement les placeholders !

### Étape 3 (Optionnel) : Résumer un fichier

```
1. Allez dans "Gestion des sources" > "Fichiers locaux"
2. Sélectionnez un prompt de résumé
3. Cliquez sur "Résumer" pour un fichier spécifique
4. Choisissez "SUMMARY" pour utiliser le résumé au lieu du contenu brut
```

## ✅ Fichiers acceptés

### Extensions autorisées

- **Code** : .py, .js, .ts, .java, .c, .cpp, .go, .rs, .php, .rb, etc.
- **Web** : .html, .css, .jsx, .tsx
- **Documentation** : .txt, .md, .markdown, .rst, .adoc
- **Données** : .json, .csv, .xml, .yaml, .yml
- **Config** : .ini, .conf, .config, .env, .toml
- **Logs** : .log, .lst
- **Scripts** : .sh, .bash, .sql

### ⚠️ Fichiers refusés

- **Binaires** : .exe, .dll, .so
- **Documents** : .pdf, .docx, .odt
- **Images** : .jpg, .png, .gif, .svg
- **Vidéos** : .mp4, .avi, .mov
- **Archives** : .zip, .rar, .tar

### Limitations

- **Taille maximale** : 10 MB par fichier
- **Type** : Uniquement fichiers textuels
- **Encodage** : UTF-8

## 🔒 Sécurité & Confidentialité

✅ **Tout est local** : Les fichiers sont lus côté navigateur  
✅ **Pas d'upload** : Aucune donnée n'est envoyée sur un serveur  
✅ **Validation stricte** : Seuls les fichiers textuels sont acceptés  
✅ **Persistance** : Fichiers sauvegardés dans le stockage local Chrome  

## 💡 Cas d'usage

### 1. Analyse de code
```
Upload : main.py, utils.py
Prompt : "Analyse ces fichiers : [FILE1] [FILE2] et propose des améliorations"
```

### 2. Documentation
```
Upload : README.md, API.md
Prompt : "Génère un guide utilisateur à partir de : [FILE1] et [FILE2]"
```

### 3. Configuration
```
Upload : config.json
Prompt : "Explique cette configuration : [FILE1]"
```

### 4. Logs d'erreur
```
Upload : error.log
Prompt : "Analyse ce log et identifie les problèmes : [FILE1]"
```

### 5. Données CSV
```
Upload : data.csv
Prompt : "Analyse ces données et génère un rapport : [FILE1]"
```

## 🎨 Interface

### Liste des fichiers (page Utilisation)
```
┌─────────────────────────────────────────┐
│ 🔵 1  📄  main.py                       │
│        📦 2.5 KB  📝 1,234 car.       ✕ │
├─────────────────────────────────────────┤
│ 🔵 2  📄  config.json                   │
│        📦 512 B   📝 512 car.         ✕ │
└─────────────────────────────────────────┘
```

### Gestion des sources (onglet Fichiers)
```
┌─────────────────────────────────────────┐
│ 📄 main.py                              │
│ 📦 2.5 KB  📝 1,234 car.                │
│                                         │
│ [ RAW ] [ SUMMARY ]                     │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ def main():                         │ │
│ │     print("Hello World")            │ │
│ │     ...                             │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ [ 🔮 Résumer ] [ 🗑️ Effacer résumé ]    │
└─────────────────────────────────────────┘
```

## 🔄 Sauvegarde & Restauration

Les fichiers uploadés sont **automatiquement inclus** dans :
- ✅ Le stockage persistant de l'extension
- ✅ L'export de données (Préférences > Général)
- ✅ La restauration sur un autre PC/navigateur

## 📚 FAQ

**Q : Mes fichiers sont-ils envoyés quelque part ?**  
R : Non, tout est lu localement dans votre navigateur. Aucun upload distant.

**Q : Puis-je uploader un PDF ?**  
R : Non, uniquement des fichiers textuels. Utilisez des convertisseurs pour extraire le texte.

**Q : Quelle est la limite de taille ?**  
R : 10 MB par fichier. Pas de limite sur le nombre de fichiers.

**Q : Comment résumer un gros fichier ?**  
R : Allez dans "Gestion des sources" > "Fichiers locaux", et utilisez la fonction de résumé.

**Q : Puis-je utiliser RAW et SUMMARY ensemble ?**  
R : Non, c'est soit l'un soit l'autre par fichier. Vous pouvez uploader le même fichier 2 fois si besoin.

**Q : Les fichiers sont-ils persistants ?**  
R : Oui, ils sont sauvegardés automatiquement et restaurés à chaque ouverture de l'extension.

## 🧪 Test

Un fichier de test est disponible : `test-file-upload.html`

Ouvrez-le dans le navigateur pour tester l'upload et l'affichage des fichiers.

## 📖 Documentation complète

Voir le tutoriel intégré dans l'extension : "Tutoriel" > "Fichiers locaux"

---

**Note** : Cette fonctionnalité est entièrement compatible avec les URLs scrapées. Vous pouvez utiliser à la fois `[URL1]` et `[FILE1]` dans le même prompt !
