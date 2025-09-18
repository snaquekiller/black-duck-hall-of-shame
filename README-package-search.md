# BlackDuck Package Search

Cette extension de l'API BlackDuck permet de rechercher les projets qui utilisent des packages spécifiques.

## Fonctionnalités

### 📦 Recherche de packages
- Recherche de projets utilisant des packages spécifiques
- Support de listes de packages personnalisées ou prédéfinies
- Filtrage avancé par projet, version, phase, etc.

### 📊 Rapport de synthèse
- Identification des packages critiques
- Analyse de popularité des packages
- Recommandations automatiques
- Statistiques détaillées

### ⚙️ Configuration flexible
- Liste de packages configurable dans `liste.js`
- Options de recherche avancées
- Support des filtres BlackDuck natifs

## Structure des fichiers

```
src/
├── blackDuck.js      # API BlackDuck étendue avec recherche de packages
├── liste.js          # Configuration des packages à surveiller
└── example-usage.js  # Exemples d'utilisation
```

## Configuration

### Packages à surveiller (`liste.js`)

```javascript
export const PACKAGES_TO_MONITOR = [
  'lodash',
  'express',
  'react',
  'vue',
  // ... ajoutez vos packages ici
];

export const MONITORING_CONFIG = {
  CRITICAL_PACKAGES: ['lodash', 'moment', 'jquery'],
  POPULARITY_THRESHOLD: 5,
  EXCLUDED_PROJECT_TYPES: ['test', 'demo', 'prototype'],
};
```

## Utilisation

### Recherche basique

```javascript
import BlackDuckAPI from './blackDuck';

const blackDuck = new BlackDuckAPI('https://your-instance.com/api', 'your-token');

// Authentification
await blackDuck.getBearer();

// Recherche avec les packages par défaut
const results = await blackDuck.findProjectsUsingPackages();
console.log(results);
```

### Recherche personnalisée

```javascript
// Packages spécifiques
const customPackages = ['express', 'react', 'vue'];

// Options avancées
const options = {
  projectQuery: 'name:my-project*',
  projectFilter: 'active:true',
  versionQuery: 'phase:RELEASED',
  includeVersionDetails: true,
};

const results = await blackDuck.findProjectsUsingPackages(customPackages, options);
```

### Génération de rapport

```javascript
const results = await blackDuck.findProjectsUsingPackages();
const report = BlackDuckAPI.generatePackageReport(results);

console.log('Packages critiques:', report.criticalPackages);
console.log('Packages populaires:', report.popularPackages);
console.log('Recommandations:', report.recommendations);
```

## Structure des résultats

```javascript
{
  packages: {
    "lodash": {
      projects: [
        {
          projectName: "Mon Projet",
          versionName: "1.0.0",
          components: [
            {
              name: "lodash",
              version: "4.17.21",
              origin: "npmjs"
            }
          ],
          foundAt: "2025-09-18T10:30:00.000Z"
        }
      ],
      totalOccurrences: 5,
      isCritical: true
    }
  },
  summary: {
    totalProjects: 150,
    totalVersions: 300,
    packagesFound: 8
  },
  errors: []
}
```

## Options de recherche

| Option | Type | Description |
|--------|------|-------------|
| `projectQuery` | string | Requête de recherche pour les projets |
| `projectFilter` | string | Filtre pour les projets |
| `versionQuery` | string | Requête pour les versions |
| `versionFilter` | string | Filtre pour les versions |
| `includeVersionDetails` | boolean | Inclure les détails des versions |

## Méthodes disponibles

### `findProjectsUsingPackages(packages, options)`
Recherche les projets utilisant des packages spécifiques.

**Paramètres:**
- `packages` (Array): Liste des packages à rechercher
- `options` (Object): Options de recherche

**Retour:** Promise\<Object\> - Résultats de la recherche

### `BlackDuckAPI.generatePackageReport(searchResults)`
Génère un rapport de synthèse des résultats.

**Paramètres:**
- `searchResults` (Object): Résultats de `findProjectsUsingPackages`

**Retour:** Object - Rapport de synthèse

### `getComponents(version, packageName)`
Récupère les composants d'une version de projet.

**Paramètres:**
- `version` (Object): Objet version BlackDuck
- `packageName` (string): Nom du package à filtrer (optionnel)

**Retour:** Promise\<Array\> - Liste des composants

## Exemples avancés

### Surveillance des packages critiques uniquement

```javascript
import { MONITORING_CONFIG } from './liste';

const criticalResults = await blackDuck.findProjectsUsingPackages(
  MONITORING_CONFIG.CRITICAL_PACKAGES,
  { includeVersionDetails: true }
);
```

### Recherche dans des projets spécifiques

```javascript
const results = await blackDuck.findProjectsUsingPackages(['react'], {
  projectQuery: 'name:frontend*',
  projectFilter: 'active:true',
  versionQuery: 'phase:RELEASED',
});
```

### Analyse de performance

```javascript
const startTime = Date.now();
const results = await blackDuck.findProjectsUsingPackages();
const duration = Date.now() - startTime;

console.log(`Analyse terminée en ${duration}ms`);
console.log(`${results.summary.totalProjects} projets analysés`);
```

## Notes techniques

- Les recherches sont effectuées en parallèle pour optimiser les performances
- Les erreurs sont collectées et retournées dans les résultats
- La méthode respecte les limites de l'API BlackDuck (1000 éléments par requête)
- Support des filtres et requêtes natives BlackDuck

## Gestion des erreurs

Les erreurs sont collectées dans le tableau `errors` des résultats :

```javascript
const results = await blackDuck.findProjectsUsingPackages();

if (results.errors.length > 0) {
  console.log('Erreurs rencontrées:');
  results.errors.forEach(error => console.log(`- ${error}`));
}
```
