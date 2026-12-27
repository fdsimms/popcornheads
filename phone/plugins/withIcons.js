const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withXcodeProject } = require('@expo/config-plugins');

// Builds in the icons that match people's popcorn boxes (phone/icons, drawn by scripts/draw.mjs). iOS lets an app change its icon only to one that
// was there when it was built. Each goes beside the usual one in the Xcode project that prebuild makes, and Xcode does the rest.
const ICONS = path.join(__dirname, '..', 'icons');
const SCALES = ['2x', '3x'];

const withPictures = (config) =>
  withDangerousMod(config, ['ios', (mod) => {
    const assets = path.join(mod.modRequest.platformProjectRoot, mod.modRequest.projectName, 'Images.xcassets');
    const names = fs.readdirSync(ICONS).filter((file) => file.endsWith('@3x.png')).map((file) => file.slice(0, -'@3x.png'.length));
    for (const name of names) {
      const set = path.join(assets, `${name}.appiconset`);
      fs.mkdirSync(set, { recursive: true });
      for (const scale of SCALES) fs.copyFileSync(path.join(ICONS, `${name}@${scale}.png`), path.join(set, `${name}@${scale}.png`));
      const images = SCALES.map((scale) => ({ idiom: 'iphone', size: '60x60', scale, filename: `${name}@${scale}.png` }));
      fs.writeFileSync(path.join(set, 'Contents.json'), JSON.stringify({ images, info: { version: 1, author: 'expo' } }, null, 2));
    }
    return mod;
  }]);

module.exports = (config) =>
  withXcodeProject(withPictures(config), (mod) => {
    const project = mod.modResults;
    const [, app] = IOSConfig.Target.findFirstNativeTarget(project);
    for (const [, { buildSettings }] of IOSConfig.XcodeUtils.getBuildConfigurationsForListId(project, app.buildConfigurationList)) {
      buildSettings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = 'YES';
    }
    return mod;
  });
