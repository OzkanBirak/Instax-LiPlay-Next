// SDK 58 uses the New Architecture unconditionally. Preserve the native identifier
// provided by the build environment when generating the iOS project.
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    bundleIdentifier: process.env.INSTAX_IOS_BUNDLE_ID || config.ios?.bundleIdentifier || config.android.package,
  },
});
