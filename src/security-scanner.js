/* eslint-disable import/extensions */
import dotenv from 'dotenv';
import BlackDuckAPI from './blackDuck.js';
import { COMPROMISED_PACKAGES, SECURITY_MONITORING_CONFIG } from './liste.js';

// Charger les variables d'environnement
dotenv.config();

// Configuration de l'API depuis les variables d'environnement
const apiToken = process.env.API_TOKEN;
const blackDuckUrl = process.env.BLACKDUCK_URL;
const searchString = process.env.SEARCH_STRING;
const prefix = process.env.PREFIX;

// Vérification des variables d'environnement requises
let exit = false;
// eslint-disable-next-line no-console
const printError = console.error;

if (!apiToken) {
  printError('🚨 ERREUR: Veuillez définir API_TOKEN dans le fichier .env');
  exit = true;
}
if (!blackDuckUrl) {
  printError('🚨 ERREUR: Veuillez définir BLACKDUCK_URL dans le fichier .env');
  exit = true;
}
if (!searchString) {
  printError('⚠️  ATTENTION: SEARCH_STRING non défini, tous les projets seront analysés');
}
if (!prefix) {
  printError('⚠️  ATTENTION: PREFIX non défini, pas de filtrage par préfixe');
}
if (exit) {
  process.exit(1);
}

/**
 * Script de détection d'urgence des packages compromis
 * À exécuter immédiatement en cas d'alerte sécurité
 */
async function emergencySecurityScan() {
  // Initialisation de l'API BlackDuck avec les variables d'environnement
  const blackDuck = new BlackDuckAPI(blackDuckUrl, apiToken);

  try {
    console.log('🚨 SCAN DE SÉCURITÉ D\'URGENCE - PACKAGES COMPROMIS');
    console.log('='.repeat(60));
    console.log(`🔗 BlackDuck URL: ${blackDuckUrl}`);
    console.log(`🔍 Recherche: ${searchString ? decodeURIComponent(searchString) : 'Tous les projets'}`);
    console.log(`🏷️  Préfixe: ${prefix || 'Aucun'}`);

    // Authentification
    console.log('\\n🔐 Authentification...');
    await blackDuck.getBearer();
    console.log('✅ Authentification réussie');

    // Afficher la liste des packages à analyser
    console.log(`\\n🎯 ${COMPROMISED_PACKAGES.length} packages compromis à rechercher:`);
    if (COMPROMISED_PACKAGES.length <= 10) {
      COMPROMISED_PACKAGES.forEach((pkg, index) => {
        console.log(`   ${index + 1}. ${pkg}`);
      });
    } else {
      COMPROMISED_PACKAGES.slice(0, 5).forEach((pkg, index) => {
        console.log(`   ${index + 1}. ${pkg}`);
      });
      console.log(`   ... et ${COMPROMISED_PACKAGES.length - 5} autres packages`);
    }

    console.log('\\n🔍 Lancement du scan...');
    const startTime = Date.now();

    // Options de recherche basées sur les variables d'environnement
    const searchOptions = {};
    if (searchString) {
      searchOptions.projectQuery = `name:${searchString}`;
    }
    if (prefix) {
      searchOptions.projectFilter = `name:${prefix}*`;
    }

    // Recherche des packages compromis
    const results = await blackDuck.findCompromisedPackages(COMPROMISED_PACKAGES, searchOptions);
    
    const scanDuration = Date.now() - startTime;
    console.log(`⏱️  Scan terminé en ${Math.round(scanDuration / 1000)}s`);
    
    // Affichage des résultats critiques
    console.log('\\n📊 RÉSULTATS DU SCAN:');
    console.log(`   Projets analysés: ${results.summary.totalProjects}`);
    console.log(`   Versions analysées: ${results.summary.totalVersions}`);
    console.log(`   Packages compromis trouvés: ${results.summary.compromisedPackagesFound}`);
    
    if (results.summary.compromisedPackagesFound > 0) {
      console.log('\\n🚨 ALERTE SÉCURITÉ CRITIQUE ! 🚨');
      console.log('=' .repeat(40));
      
      // Affichage détaillé de chaque package compromis trouvé
      Object.entries(results.packages).forEach(([packageName, data]) => {
        if (data.projects.length > 0) {
          console.log(`\\n📦 PACKAGE COMPROMIS: ${packageName}`);
          console.log(`   🎯 Projets affectés: ${data.projects.length}`);
          console.log(`   🔢 Occurrences totales: ${data.totalOccurrences}`);
          console.log(`   ⚠️  Niveau de risque: ${data.securityRisk}`);
          console.log(`   ⚡ Urgence patching: ${data.patchingUrgency}`);
          
          console.log('   📋 Projets à patcher:');
          data.projects.forEach((project, index) => {
            console.log(`      ${index + 1}. ${project.projectName} (${project.versionName})`);
            project.components.forEach((comp) => {
              console.log(`         └─ ${comp.name}@${comp.version} [${comp.origin}]`);
            });
          });
        }
      });
      
      // Génération du rapport de sécurité
      console.log('\\n📋 GÉNÉRATION DU RAPPORT DE SÉCURITÉ...');
      const securityReport = BlackDuckAPI.generateSecurityReport(results);
      
      console.log('\\n🚨 ACTIONS IMMÉDIATES REQUISES:');
      securityReport.immediateActions.forEach((action, index) => {
        console.log(`   ${index + 1}. ${action}`);
      });
      
      console.log('\\n📅 PLAN DE PATCHING:');
      securityReport.patchingPlan.forEach((plan, index) => {
        console.log(`   ${index + 1}. ${plan.packageName}`);
        console.log(`      Priorité: ${plan.priority}`);
        console.log(`      Effort: ${plan.estimatedEffort}`);
        console.log(`      Deadline: ${new Date(plan.deadline).toLocaleString('fr-FR')}`);
        console.log(`      Équipes: ${plan.responsibleTeams.join(', ')}`);
      });
      
      console.log('\\n📧 CONTACTS À NOTIFIER:');
      SECURITY_MONITORING_CONFIG.SECURITY_CONTACTS.forEach((contact) => {
        console.log(`   📧 ${contact}`);
      });
      
      // Sauvegarde du rapport
      const reportFileName = `security-report-${new Date().toISOString().split('T')[0]}.json`;
      console.log(`\\n💾 Sauvegarde du rapport: ${reportFileName}`);
      
      // En production, sauvegarder le fichier
      // require('fs').writeFileSync(reportFileName, JSON.stringify(securityReport, null, 2));
      
    } else {
      console.log('\\n✅ AUCUN PACKAGE COMPROMIS DÉTECTÉ');
      console.log('Tous les projets analysés semblent sécurisés.');
    }
    
    // Affichage des erreurs éventuelles
    if (results.errors.length > 0) {
      console.log('\\n⚠️  ERREURS RENCONTRÉES:');
      results.errors.forEach((error, index) => {
        console.log(`   ${index + 1}. ${error}`);
      });
    }
    
    console.log('\\n' + '='.repeat(60));
    console.log('FIN DU SCAN DE SÉCURITÉ');
    
    return results;
    
  } catch (error) {
    console.error('❌ ERREUR CRITIQUE lors du scan de sécurité:', error);
    throw error;
  }
}

/**
 * Scan ciblé sur un seul package compromis (pour tests ou investigations)
 */
async function scanSpecificCompromisedPackage(packageName) {
  // Utilisation des variables d'environnement
  const blackDuck = new BlackDuckAPI(blackDuckUrl, apiToken);
  
  try {
    console.log(`🔍 Scan ciblé pour le package: ${packageName}`);
    
    await blackDuck.getBearer();
    
    // Options de recherche basées sur les variables d'environnement
    const searchOptions = {};
    if (searchString) {
      searchOptions.projectQuery = `name:${searchString}`;
    }
    if (prefix) {
      searchOptions.projectFilter = `name:${prefix}*`;
    }
    searchOptions.includeVersionDetails = true;
    
    const results = await blackDuck.findCompromisedPackages([packageName], searchOptions);
    
    console.log('Résultats détaillés:');
    console.log(JSON.stringify(results, null, 2));
    
    return results;
  } catch (error) {
    console.error('Erreur lors du scan ciblé:', error);
    throw error;
  }
}

/**
 * Surveillance continue (à programmer via cron par exemple)
 */
async function continuousMonitoring() {
  console.log(`🕐 Surveillance continue - ${new Date().toISOString()}`);
  console.log(`🔗 BlackDuck: ${blackDuckUrl}`);
  console.log(`🔍 Filtrage: ${searchString ? decodeURIComponent(searchString) : 'Tous les projets'}`);
  
  try {
    const results = await emergencySecurityScan();
    
    // En cas de détection, envoyer des alertes
    if (results.summary.compromisedPackagesFound > 0) {
      console.log('🚨 ALERTE: Packages compromis détectés - Envoi des notifications');
      // Ici: intégration avec Slack, Teams, Email, PagerDuty, etc.
    }
    
    return results;
  } catch (error) {
    console.error('Erreur dans la surveillance continue:', error);
    return null;
  }
}

// Affichage de la configuration au démarrage
console.log('🛡️  Configuration de sécurité chargée:');
console.log(`   🔗 BlackDuck URL: ${blackDuckUrl}`);
console.log(`   🔑 Token configuré: ${apiToken ? '✅ Oui' : '❌ Non'}`);
console.log(`   🔍 Recherche: ${searchString ? decodeURIComponent(searchString) : 'Tous les projets'}`);
console.log(`   🏷️  Préfixe: ${prefix || 'Aucun'}`);
console.log(`   📦 Packages surveillés: ${COMPROMISED_PACKAGES.length}`);
console.log(`   ⏰ Délai max patching: ${SECURITY_MONITORING_CONFIG.MAX_PATCHING_DELAY_DAYS} jour(s)`);
console.log(`   📧 Contacts sécurité: ${SECURITY_MONITORING_CONFIG.SECURITY_CONTACTS.length}`);

// Décommentez pour exécuter
// emergencySecurityScan();
// scanSpecificCompromisedPackage('event-stream');
// continuousMonitoring();

export { emergencySecurityScan, scanSpecificCompromisedPackage, continuousMonitoring };
