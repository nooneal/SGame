/* global jest */

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    interpolateColor: (_value, _range, colors) => colors[0],
    useAnimatedStyle: factory => factory(),
    useSharedValue: value => ({ value }),
    withSpring: value => value,
    withTiming: value => value,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');
  const gesture = () => {
    const value = {};
    for (const method of [
      'minDuration', 'maxDuration', 'maxDistance', 'activeOffsetX', 'activeOffsetY',
      'onStart', 'onEnd', 'runOnJS',
    ]) value[method] = () => value;
    return value;
  };
  return {
    Gesture: {
      LongPress: gesture,
      Pan: gesture,
      Tap: gesture,
      Exclusive: (...gestures) => ({ gestures }),
    },
    GestureDetector: ({ children }) => React.createElement(View, null, children),
    GestureHandlerRootView: ({ children }) => React.createElement(View, null, children),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(() => Promise.resolve(null)), setItem: jest.fn(() => Promise.resolve()) },
}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  keepLocalCopy: jest.fn(),
  types: {
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
    csv: ['text/csv', 'text/comma-separated-values'],
    json: 'application/json',
    plainText: 'text/plain',
  },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: () => false,
}));
jest.mock('react-native-fs', () => ({ readFile: jest.fn(), unlink: jest.fn() }));
