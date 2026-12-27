const fs = require('fs');
const path = require('path');
const { withXcodeProject } = require('@expo/config-plugins');
const { addAppExtensionTarget } = require('./lib/nativeTarget');

// Adds the extension that draws tonight's card on the Lock Screen (targets/card/) to the Xcode project that prebuild makes.
const TARGET = 'PopcornheadsCard';
const CARD = path.join(__dirname, '..', 'targets', 'card');
const files = (dir, ending) => fs.readdirSync(dir).filter((name) => name.endsWith(ending)).sort().map((name) => ({ dir, name }));
const FONTS = files(path.join(CARD, 'fonts'), '.ttf');

// Every $(BUILD_SETTING) here needs its key present: Xcode fills it in but never adds one that's missing.
const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>$(DEVELOPMENT_LANGUAGE)</string>
	<key>CFBundleDisplayName</key>
	<string>Popcornheads</string>
	<key>CFBundleExecutable</key>
	<string>$(EXECUTABLE_NAME)</string>
	<key>CFBundleIdentifier</key>
	<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>$(PRODUCT_NAME)</string>
	<key>CFBundlePackageType</key>
	<string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
	<key>CFBundleShortVersionString</key>
	<string>$(MARKETING_VERSION)</string>
	<key>CFBundleVersion</key>
	<string>$(CURRENT_PROJECT_VERSION)</string>
	<key>UIAppFonts</key>
	<array>
${FONTS.map(({ name }) => `		<string>${name}</string>`).join('\n')}
	</array>
	<key>NSExtension</key>
	<dict>
		<key>NSExtensionPointIdentifier</key>
		<string>com.apple.widgetkit-extension</string>
	</dict>
</dict>
</plist>
`;
const entitlements = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict/>
</plist>
`;

/** Tells the build for TestFlight that there's a card to sign as well. It asks before there's an Xcode project to find it in. */
const signed = (config, bundleIdentifier) => {
  const extra = (config.extra ??= {});
  const ios = ['eas', 'build', 'experimental', 'ios'].reduce((at, key) => (at[key] ??= {}), extra);
  ios.appExtensions = [...(ios.appExtensions ?? []).filter((x) => x.targetName !== TARGET), { targetName: TARGET, bundleIdentifier, entitlements: {} }];
  return config;
};

module.exports = (config) => {
  const bundleIdentifier = `${config.ios.bundleIdentifier}.${TARGET}`;
  return withXcodeProject(signed(config, bundleIdentifier), (mod) => {
    addAppExtensionTarget({
      project: mod.modResults,
      platformProjectRoot: mod.modRequest.platformProjectRoot,
      targetName: TARGET,
      bundleIdentifier,
      deploymentTarget: config.ios.deploymentTarget,
      // The app's module has Card.swift too: see the top of it.
      sourceFiles: [...files(CARD, '.swift'), { dir: path.join(__dirname, '..', 'modules', 'card', 'ios'), name: 'Card.swift' }],
      resourceFolders: [...FONTS, ...files(path.join(CARD, 'boxes'), '.png')],
      infoPlist,
      entitlements,
      frameworks: ['WidgetKit.framework', 'SwiftUI.framework', 'AppIntents.framework', 'ActivityKit.framework'],
      // Apple wants these to be the app's own.
      extraBuildSettings: { MARKETING_VERSION: `"${config.version}"`, TARGETED_DEVICE_FAMILY: '"1"' },
    });
    return mod;
  });
};
