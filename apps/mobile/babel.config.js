// `react-native-worklets/plugin` must stay LAST in the plugin list -- it
// rewrites worklet functions and needs to run after every other transform.
// It replaces the old `react-native-reanimated/plugin` from Reanimated 3.

module.exports = function babelConfig(api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'react' }]],
    plugins: ['react-native-worklets/plugin'],
  };
};
