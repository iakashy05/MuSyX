import { LogBox } from 'react-native';

// Suppress the known Expo Go media library warning from popping up on screen and in terminal
LogBox.ignoreLogs([
  'Due to changes in Androids permission requirements',
]);

const originalWarn = console.warn;
console.warn = (...args) => {
  if (
    typeof args[0] === 'string' &&
    args[0].includes('Due to changes in Androids permission requirements')
  ) {
    return;
  }
  originalWarn(...args);
};

import { registerRootComponent } from 'expo';
import App from './src/shell/App';

registerRootComponent(App);
