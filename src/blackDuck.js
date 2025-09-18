import debug from 'debug';
import lodash from 'lodash';
// eslint-disable-next-line import/no-unresolved
import got from 'got';
import { COMPROMISED_PACKAGES, SECURITY_MONITORING_CONFIG } from './liste.js';

const log = debug('index.js');

log('loading...');

export default class BlackDuckAPI {
  constructor(api, token) {
    this.api = api;
    this.token = token;
    this.bearer = '';
  }

  /**
   * Get the bearer
   * @returns {Promise<String>} json bearer
   */
  async getBearer() {
    try {
      const result = await got.post(`${this.api}/tokens/authenticate`, {
        headers: {
          Authorization: `token ${this.token}`,
          Accept: 'application/vnd.blackducksoftware.user-4+json',
        },
        https: {
          rejectUnauthorized: false,
        },
      });

      const json = JSON.parse(result.body);

      log('bearer', json);
      this.bearer = json.bearerToken;

      return json;
    } catch (error) {
      log('error', error);
      return null;
    }
  }

  /**
   * Get all projects inside BlackDuck
   * @param {String} query query of the BlackDuck
   * @param {String} filter string representing the filter of BlackDuck
   * @returns {Promise<String>} Json of all of items
   */
  async getProjects(query, filter) {
    const url = `${this.api}/projects`;
    log('url', url);

    try {
      const result = await got.get(`${url}?limit=1000&q=${query}&filter=${filter}`, {
        headers: {
          Authorization: `Bearer ${this.bearer}`,
          Accept: 'application/vnd.blackducksoftware.project-detail-4+json',
        },
        https: {
          rejectUnauthorized: false,
        },
      });

      const json = JSON.parse(result.body);
      if (json === undefined) {
        log('projects', 0);
        return [];
      }
      log('projects', json.totalCount);
      return json.items;
    } catch (error) {
      log('error', error);
      return null;
    }
  }

  /**
   * Get all Versions of the all projects passed
   * @param {Object} projectObject Project object from BlackDuck
   * @param {String} query query for BlackDuck
   * @param {string} filter filter
   * @returns {Promise<String>} The result of all items
   */
  async getVersions(projectObject, query, filter) {
    // eslint-disable-next-line no-underscore-dangle
    const url = lodash.filter(projectObject._meta.links, (x) => x.rel === 'versions')[0].href;
    log('url', url);

    try {
      const result = await got.get(`${url}?limit=1000&q=${query}&filter=${filter}`, {
        headers: {
          Authorization: `Bearer ${this.bearer}`,
          Accept: '*/*',
          'Content-Type': 'application/vnd.blackducksoftware.project-detail-4+json',
        },
        https: {
          rejectUnauthorized: false,
        },
      });

      const json = JSON.parse(result.body);
      if (json === undefined) {
        log('versions', 0);
        return [];
      }
      log('versions', json.totalCount);
      return json.items;
    } catch (error) {
      log('error', error);
      return null;
    }
  }

  /**
   * Recherche les composants/packages dans une version de projet
   * @param {Object} versionObject Version object from BlackDuck
   * @param {string} packageName Nom du package à rechercher
   * @returns {Promise<Array>} Liste des composants trouvés
   */
  async getComponents(versionObject, packageName = null) {
    // eslint-disable-next-line no-underscore-dangle
    const url = lodash.filter(versionObject._meta.links, (x) => x.rel === 'components')[0].href;
    log('url', url);

    try {
      const searchQuery = packageName ? `name:${packageName}` : '';
      const result = await got.get(`${url}?limit=1000&q=${searchQuery}`, {
        headers: {
          Authorization: `Bearer ${this.bearer}`,
          Accept: 'application/vnd.blackducksoftware.bill-of-materials-6+json',
        },
        https: {
          rejectUnauthorized: false,
        },
      });

      const json = JSON.parse(result.body);
      if (json === undefined) {
        log('components', 0);
        return [];
      }
      log('components', json.totalCount);
      return json.items;
    } catch (error) {
      log('error', error);
      return null;
    }
  }

  /**
   * Recherche d'urgence des projets utilisant des packages compromis
   * @param {Array} packagesToSearch Liste des packages compromis à rechercher
   * @param {Object} options Options de recherche
   * @returns {Promise<Object>} Rapport de sécurité urgent
   */
  async findCompromisedPackages(packagesToSearch = COMPROMISED_PACKAGES, options = {}) {
    const {
      projectQuery = '',
      projectFilter = '',
      versionQuery = '',
      versionFilter = '',
      includeVersionDetails = false,
    } = options;

    log('🚨 RECHERCHE D\'URGENCE - Packages compromis:', packagesToSearch);

    const results = {
      packages: {},
      summary: {
        totalProjects: 0,
        totalVersions: 0,
        compromisedPackagesFound: 0,
        securityLevel: 'CRITICAL',
        scanTimestamp: new Date().toISOString(),
      },
      securityAlerts: [],
      errors: [],
    };

    try {
      // Initialiser les résultats pour chaque package compromis
      packagesToSearch.forEach((packageName) => {
        results.packages[packageName] = {
          projects: [],
          totalOccurrences: 0,
          securityRisk: 'HIGH', // Tous les packages de cette liste sont à risque élevé
          patchingUrgency: 'IMMEDIATE',
        };
      });

      // Récupérer tous les projets
      const projects = await this.getProjects(projectQuery, projectFilter);
      if (!projects) {
        throw new Error('Impossible de récupérer la liste des projets');
      }

      results.summary.totalProjects = projects.length;
      log(`Analyse de ${projects.length} projets...`);

      // Analyser chaque projet avec Promise.all pour éviter les boucles await
      await Promise.all(projects.map(async (project) => {
        log(`Analyse du projet: ${project.name}`);

        try {
          // Récupérer les versions du projet
          const versions = await this.getVersions(project, versionQuery, versionFilter);
          if (!versions) {
            results.errors.push(`Erreur versions pour ${project.name}`);
            return;
          }

          results.summary.totalVersions += versions.length;

          // Analyser chaque version
          await Promise.all(versions.map(async (version) => {
            log(`Analyse de la version: ${version.versionName}`);

            // Chercher chaque package dans cette version
            await Promise.all(packagesToSearch.map(async (packageName) => {
              const components = await this.getComponents(version, packageName);

              if (components && components.length > 0) {
                // Filtrer les composants qui correspondent au package recherché
                const matchingComponents = components.filter((component) => component.componentName
                  && component.componentName.toLowerCase().includes(packageName.toLowerCase()));

                if (matchingComponents.length > 0) {
                  const projectData = {
                    projectName: project.name,
                    projectId: project.name,
                    versionName: version.versionName,
                    versionId: version.versionName,
                    components: matchingComponents.map((comp) => ({
                      name: comp.componentName,
                      version: comp.componentVersionName,
                      origin: (comp.origins && comp.origins[0] && comp.origins[0].name) || 'unknown',
                    })),
                    foundAt: new Date().toISOString(),
                  };

                  if (includeVersionDetails) {
                    projectData.versionDetails = {
                      phase: version.phase,
                      distribution: version.distribution,
                      createdAt: version.createdAt,
                      updatedAt: version.updatedAt,
                    };
                  }

                  results.packages[packageName].projects.push(projectData);
                  results.packages[packageName].totalOccurrences += matchingComponents.length;
                }
              }
            }));
          }));
        } catch (error) {
          results.errors.push(`Erreur pour le projet ${project.name}: ${error.message}`);
        }
      }));

      // Calculer les statistiques finales
      results.summary.compromisedPackagesFound = Object.values(results.packages)
        .filter((pkg) => pkg.projects.length > 0).length;

      // Générer des alertes de sécurité pour chaque package trouvé
      Object.entries(results.packages).forEach(([packageName, data]) => {
        if (data.projects.length > 0) {
          results.securityAlerts.push({
            packageName,
            affectedProjects: data.projects.length,
            totalOccurrences: data.totalOccurrences,
            severity: 'CRITICAL',
            recommendedAction: 'PATCH_IMMEDIATELY',
            maxDelayDays: SECURITY_MONITORING_CONFIG.MAX_PATCHING_DELAY_DAYS,
            contacts: SECURITY_MONITORING_CONFIG.SECURITY_CONTACTS,
          });
        }
      });

      log('🚨 Analyse de sécurité terminée:', results.summary);
      return results;
    } catch (error) {
      log('Erreur lors de la recherche:', error);
      results.errors.push(error.message);
      return results;
    }
  }

  /**
   * Génère un rapport de sécurité urgente pour les packages compromis
   * @param {Object} securityResults Résultats de findCompromisedPackages
   * @returns {Object} Rapport de sécurité avec actions recommandées
   */
  static generateSecurityReport(securityResults) {
    const report = {
      executedAt: new Date().toISOString(),
      securityLevel: 'CRITICAL',
      summary: securityResults.summary,
      criticalFindings: [],
      immediateActions: [],
      affectedProjects: new Set(),
      patchingPlan: [],
    };

    Object.entries(securityResults.packages).forEach(([packageName, data]) => {
      if (data.projects.length > 0) {
        // Ajouter aux découvertes critiques
        const finding = {
          packageName,
          affectedProjectsCount: data.projects.length,
          totalOccurrences: data.totalOccurrences,
          securityRisk: data.securityRisk,
          projects: data.projects.map((p) => ({
            name: p.projectName,
            version: p.versionName,
            componentsCount: p.components.length,
            lastSeen: p.foundAt,
          })),
        };
        report.criticalFindings.push(finding);

        // Collecter tous les projets affectés
        data.projects.forEach((project) => {
          report.affectedProjects.add(project.projectName);
        });

        // Créer le plan de patching
        const maxDelayMs = SECURITY_MONITORING_CONFIG.MAX_PATCHING_DELAY_DAYS * 24 * 60 * 60 * 1000;
        const deadlineMs = Date.now() + maxDelayMs;
        report.patchingPlan.push({
          packageName,
          priority: 'P0-CRITICAL',
          estimatedEffort: `${data.projects.length} projet(s) à patcher`,
          deadline: new Date(deadlineMs).toISOString(),
          responsibleTeams: SECURITY_MONITORING_CONFIG.SECURITY_CONTACTS,
        });
      }
    });

    // Convertir Set en Array pour la sérialisation
    report.affectedProjects = Array.from(report.affectedProjects);

    // Actions immédiates recommandées
    if (report.criticalFindings.length > 0) {
      report.immediateActions = [
        '🚨 BLOQUER tous les déploiements des projets affectés',
        '📧 NOTIFIER immédiatement les équipes de sécurité',
        '🔍 AUDITER les logs d\'accès pour détecter une exploitation',
        '⚡ PRIORISER le patching sous 24h maximum',
        '📊 CRÉER des tickets de correction avec priorité P0',
      ];
    }

    return report;
  }
}
