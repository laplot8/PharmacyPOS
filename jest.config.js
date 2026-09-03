module.exports = {
  preset: '@react-native/jest-preset',
  // The preset's own transformIgnorePatterns only allows-lists react-native/@react-native(-community)
  // itself; several deps this app uses ship untranspiled ESM and need to go through babel-jest too,
  // or Jest hits a raw `export`/`import` syntax error (see MEMORY.md's "pre-existing Jest/Babel gap").
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native' +
      '|@react-native(-community)?' +
      '|@react-navigation' +
      '|@react-native-async-storage' +
      '|react-native-gesture-handler' +
      '|react-native-screens' +
      '|react-native-safe-area-context' +
      '|react-native-svg' +
      '|react-native-vision-camera' +
      '|react-native-keychain)/)',
  ],
};
