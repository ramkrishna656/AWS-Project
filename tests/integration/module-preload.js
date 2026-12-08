const path = require('path');
const Module = require('module');
const workspaceRoot = path.resolve(__dirname, '../..').toLowerCase();
const rootNodeModules = path.resolve(__dirname, '../../node_modules');

const origNodeModulePaths = Module._nodeModulePaths;
Module._nodeModulePaths = function (from) {
  const paths = origNodeModulePaths.call(this, from);
  const filtered = paths.filter((p) => p.toLowerCase().startsWith(workspaceRoot));
  if (!filtered.includes(rootNodeModules)) {
    filtered.push(rootNodeModules);
  }
  return filtered;
};
