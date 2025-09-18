import { readFileSync } from 'fs';

// Lire le fichier nettoyé
const packages = readFileSync('temp_packages.txt', 'utf8')
  .split('\n')
  .filter(line => line.trim() !== '')
  .map(line => line.trim());

console.log('// Packages compromis détectés (', packages.length, 'packages)');
console.log('export const COMPROMISED_PACKAGES = [');

packages.forEach((pkg, index) => {
  const isLast = index === packages.length - 1;
  console.log(`  '${pkg}'${isLast ? '' : ','}`);
});

console.log('];');
