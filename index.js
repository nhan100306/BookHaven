import { registerRootComponent } from 'expo';
import { ExpoRoot } from 'expo-router';

// Keep this exported so Fast Refresh can update the route context.
export function App() {
  const context = require.context('./src/app');
  return <ExpoRoot context={context} />;
}

registerRootComponent(App);
