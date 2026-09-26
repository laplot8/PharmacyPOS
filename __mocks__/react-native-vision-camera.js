// Manual Jest mock — the real package touches a native module (`NativeModules.CameraView`) at
// import time, which doesn't exist in the Jest/Node test environment (no device, no autolinking).
// Mirrors just the exports this app actually imports (see src/screens/pos/BarcodeScannerScreen.tsx).
module.exports = {
  Camera: () => null,
  useCameraDevice: () => undefined,
  useCameraPermission: () => ({ hasPermission: false, requestPermission: jest.fn() }),
  useCodeScanner: (options) => options,
};
