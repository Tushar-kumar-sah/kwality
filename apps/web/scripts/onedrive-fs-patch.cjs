const fs = require("fs");
const path = require("path");

/**
 * On Windows + OneDrive + Node 24, OneDrive placeholder files (-a---l / ReparsePoint)
 * cause libuv readdir({ withFileTypes: true }) to report Dirent.isSymbolicLink() === true,
 * triggering EINVAL when callers (like Next.js recursiveDelete or file tracing) invoke readlink().
 * Verify real symlinks via lstatSync on fs.Dirent.prototype.
 */
if (process.platform === "win32" && !fs.Dirent.prototype.__kwalityPatched) {
  const DirentProto = fs.Dirent.prototype;
  DirentProto.__kwalityPatched = true;

  const origIsSymlink = DirentProto.isSymbolicLink;
  const origIsFile = DirentProto.isFile;
  const origIsDirectory = DirentProto.isDirectory;

  const resolveRealStat = (dirent) => {
    if (dirent.__kwalityStat !== undefined) return dirent.__kwalityStat;
    let stat = null;
    const baseDir = dirent.parentPath || dirent.path;
    if (origIsSymlink.call(dirent) && baseDir && dirent.name) {
      try {
        stat = fs.lstatSync(path.join(baseDir, dirent.name));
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
