const { getDefaultConfig } = require('expo/metro-config');

const configuration = getDefaultConfig(__dirname);

configuration.resolver.sourceExts = [
  ...configuration.resolver.sourceExts,
  'mjs',
];

module.exports = configuration;
