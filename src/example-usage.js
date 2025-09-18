import BlackDuckAPI from './blackDuck';
import { PACKAGES_TO_MONITOR, MONITORING_CONFIG } from './liste';

/**
 * Exemple d'utilisation de l'API BlackDuck pour rechercher des packages
 */
async function example() {
  // Configuration de l'API
  const api = 'https://your-blackduck-instance.com/api';
  const token = 'your-api-token';
  
  const blackDuck = new BlackDuckAPI(api, token);
  
  try {
    // Authentification
    console.log('Authentification...');
    await blackDuck.getBearer();
    console.log('Authentification réussie!');
    
    // Recherche avec tous les packages par défaut
    console.log('Recherche de packages par défaut...');
    const results = await blackDuck.findProjectsUsingPackages();
    
    console.log(`Projets analysés: ${results.summary.totalProjects}`);
    console.log(`Versions analysées: ${results.summary.totalVersions}`);
    console.log(`Packages trouvés: ${results.summary.packagesFound}`);
    
    // Affichage des résultats par package
    Object.entries(results.packages).forEach(([packageName, data]) => {
      if (data.projects.length > 0) {
        console.log(`\n📦 Package: ${packageName}`);
        console.log(`   Projets utilisant ce package: ${data.projects.length}`);
        console.log(`   Occurrences totales: ${data.totalOccurrences}`);
        console.log(`   Critique: ${data.isCritical ? '⚠️ OUI' : '✅ Non'}`);
        
        // Afficher quelques projets
        data.projects.slice(0, 3).forEach((project) => {
          console.log(`   - ${project.projectName} (${project.versionName})`);
        });
        
        if (data.projects.length > 3) {
          console.log(`   ... et ${data.projects.length - 3} autres projets`);
        }
      }
    });
    
    // Génération du rapport de synthèse
    console.log('\n📊 Génération du rapport de synthèse...');
    const report = BlackDuckAPI.generatePackageReport(results);
    
    console.log('\n🔴 PACKAGES CRITIQUES:');
    report.criticalPackages.forEach((pkg) => {
      console.log(`- ${pkg.name}: ${pkg.projectCount} projets`);
    });
    
    console.log('\n📈 PACKAGES POPULAIRES:');
    report.popularPackages.forEach((pkg) => {
      console.log(`- ${pkg.name}: ${pkg.projectCount} projets`);
    });
    
    console.log('\n📋 RECOMMANDATIONS:');
    report.recommendations.forEach((rec) => {
      console.log(`- ${rec}`);
    });
    
    // Recherche ciblée sur des packages spécifiques
    console.log('\n🎯 Recherche ciblée sur lodash et react...');
    const targetedResults = await blackDuck.findProjectsUsingPackages(
      ['lodash', 'react'],
      {
        includeVersionDetails: true,
      },
    );
    
    console.log('Résultats de la recherche ciblée:');
    console.log(JSON.stringify(targetedResults, null, 2));
    
  } catch (error) {
    console.error('Erreur:', error);
  }
}

/**
 * Exemple de recherche avec configuration personnalisée
 */
async function exampleWithCustomConfig() {
  const api = 'https://your-blackduck-instance.com/api';
  const token = 'your-api-token';
  
  const blackDuck = new BlackDuckAPI(api, token);
  
  try {
    await blackDuck.getBearer();
    
    // Packages personnalisés à rechercher
    const customPackages = ['express', 'vue', 'angular'];
    
    // Options de recherche avancées
    const options = {
      projectQuery: 'name:my-project*', // Rechercher seulement les projets commençant par "my-project"
      projectFilter: 'active:true',      // Seulement les projets actifs
      versionQuery: 'phase:RELEASED',    // Seulement les versions publiées
      includeVersionDetails: true,       // Inclure les détails des versions
    };
    
    console.log('Recherche avec configuration personnalisée...');
    const results = await blackDuck.findProjectsUsingPackages(customPackages, options);
    
    console.log('Résultats:', results);
    
    // Affichage personnalisé des erreurs
    if (results.errors.length > 0) {
      console.log('\n❌ ERREURS RENCONTRÉES:');
      results.errors.forEach((error) => {
        console.log(`- ${error}`);
      });
    }
    
  } catch (error) {
    console.error('Erreur:', error);
  }
}

// Exemple d'utilisation avec les constantes définies
console.log('Packages à surveiller:', PACKAGES_TO_MONITOR);
console.log('Configuration:', MONITORING_CONFIG);

// Décommentez pour exécuter les exemples
// example();
// exampleWithCustomConfig();

export { example, exampleWithCustomConfig };
