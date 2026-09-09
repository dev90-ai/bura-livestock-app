// Metro configured for an npm-workspaces monorepo.
//
// Without this, Metro resolves only `apps/mobile/node_modules` and fails on the
// hoisted copies at the workspace root, and it does not watch `packages/core`,
// so edits to the domain model would not trigger a reload.

const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole workspace so changes in packages/core hot-reload.
config.watchFolders = [workspaceRoot];

// Resolve from the app first, then the hoisted root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Hierarchical lookup stays ENABLED on purpose.
//
// Disabling it is the usual advice for pnpm monorepos, but it breaks npm
// workspaces: npm nests a dependency under a package whenever the hoisted
// version conflicts (react-native-reanimated carries its own `semver` for
// exactly this reason), and with hierarchical lookup off Metro cannot see
// those nested copies at all.
//
// The duplicate-React risk that the setting guards against is already handled
// here by npm hoisting a single copy to the workspace root; `npm ls react`
// verifies it.

module.exports = config;
