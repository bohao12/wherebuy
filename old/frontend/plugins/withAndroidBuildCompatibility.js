const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// RN 0.85.3 includes Foojay 0.5, which references IBM_SEMERU removed in Gradle 9.
// AGP 8.12 supports Gradle 8.13. Keep this reproducible across Expo prebuilds.
module.exports = config => withDangerousMod(config, ['android', async mod => {
  const file = path.join(mod.modRequest.platformProjectRoot, 'gradle', 'wrapper', 'gradle-wrapper.properties');
  const source = await fs.readFile(file, 'utf8');
  if (!/^distributionUrl=.*gradle-[\d.]+-bin\.zip$/m.test(source.replace(/\r/g, ''))) {
    throw new Error('Unexpected Gradle wrapper URL; review the Android compatibility pin.');
  }
  await fs.writeFile(file, source.replace(/gradle-[\d.]+-bin\.zip/, 'gradle-8.13-bin.zip'));
  return mod;
}]);
