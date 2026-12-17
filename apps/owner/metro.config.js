const fs = require("fs");
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

// On Windows + OneDrive + Node 24, OneDrive placeholder files (-a---l) report
// Dirent.isSymbolicLink() === true in libuv readdir, causing @expo/metro-file-map
// to call readlink() and crash with EINVAL. Verify real symlinks via lstatSync on
// Dirent.prototype so even cached fs imports inside @expo/metro-file-map work cleanly.
if (process.platform === "win32" && !fs.Dirent.prototype.__kwalityPatched) {
  const DirentProto = fs.Dirent.prototype;
  DirentProto.__kwalityPatched = true;

  const origIsSymlink = DirentProto.isSymbolicLink;
  const origIsFile = DirentProto.isFile;
  const origIsDirectory = DirentProto.isDirectory;

  const resolveRealStat = (dirent) => {
    if (dirent.__kwalityStat !== undefined) return dirent.__kwalityStat;
    let stat = null;
    if (origIsSymlink.call(dirent) && dirent.parentPath && dirent.name) {
      try {
        stat = fs.lstatSync(path.join(dirent.parentPath, dirent.name));
      } catch {
        stat = null;
      }
    }
    dirent.__kwalityStat = stat;
    return stat;
  };

  DirentProto.isSymbolicLink = function isSymbolicLink() {
    if (!origIsSymlink.call(this)) return false;
    const stat = resolveRealStat(this);
    return stat ? stat.isSymbolicLink() : true;
  };

  DirentProto.isFile = function isFile() {
    if (origIsFile.call(this)) return true;
    const stat = resolveRealStat(this);
    return stat ? !stat.isSymbolicLink() && stat.isFile() : false;
  };

  DirentProto.isDirectory = function isDirectory() {
    if (origIsDirectory.call(this)) return true;
    const stat = resolveRealStat(this);
    return stat ? !stat.isSymbolicLink() && stat.isDirectory() : false;
  };
}

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");
const sharedDir = path.resolve(monorepoRoot, "packages/shared");
const sharedSrcDir = path.resolve(sharedDir, "src");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [
  projectRoot,
  sharedDir,
  path.resolve(monorepoRoot, "node_modules"),
];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];
config.resolver.extraNodeModules = {
  "@kwality/shared": sharedDir,
};
config.resolver.unstable_enableSymlinks = true;
config.resolver.unstable_enablePackageExports = true;

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@kwality/shared") {
    return {
      filePath: path.resolve(sharedSrcDir, "index.ts"),
      type: "sourceFile",
    };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
