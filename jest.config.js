module.exports = {
  preset: '@react-native/jest-preset',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-documents|@react-native-async-storage|react-native-reanimated|react-native-worklets|react-native-gesture-handler|react-native-safe-area-context|react-native-fs)/)',
  ],
};
