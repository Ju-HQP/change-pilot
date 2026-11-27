const path = require("path");

const ROOT = path.join(__dirname, "..", "sandbox");
const TARGETS_DIR = path.join(ROOT, "targets");
const SNAPSHOTS_DIR = path.join(ROOT, "snapshots");
const CONFIG_NAME = "service-config.json";
const ID_PATTERN = /^[a-z0-9-]{1,30}$/;

function targetFile(id) {
  if (!ID_PATTERN.test(id)) {
    throw new Error("invalid target id");
  }
  return path.join(TARGETS_DIR, id, CONFIG_NAME);
}

function snapshotFile(executionId, targetId) {
  return path.join(SNAPSHOTS_DIR, executionId, targetId + ".json");
}

module.exports = {
  SNAPSHOTS_DIR,
  CONFIG_NAME,
  targetFile,
  snapshotFile
};
