const fs = require("fs/promises");
const store = require("./store");
const { CONFIG_NAME, targetFile } = require("./paths");

function createChange(versionId, targetIds, justification, author) {
  const change = {
    id: store.nextId("change", "change-"),
    versionId: versionId,
    targets: targetIds,
    justification: justification,
    status: "draft",
    createdBy: author,
    approvedBy: null,
    createdAt: store.now()
  };
  store.changes.set(change.id, change);
  return change;
}

async function readCurrentConfig(id) {
  try {
    return JSON.parse(await fs.readFile(targetFile(id), "utf8"));
  } catch (e) {
    return null;
  }
}

async function makePlan(change) {
  const version = store.versions.get(change.versionId);
  const files = [];
  for (const id of change.targets) {
    const current = await readCurrentConfig(id);
    const differences = [];
    for (const key of Object.keys(version.content)) {
      const oldValue = current && current[key] !== undefined ? current[key] : null;
      if (oldValue !== version.content[key]) {
        differences.push({ field: key, old: oldValue, new: version.content[key] });
      }
    }
    files.push({
      target: id,
      file: "sandbox/targets/" + id + "/" + CONFIG_NAME,
      available: store.targets.get(id).status === "available",
      changes: differences
    });
  }
  const plan = {
    id: store.nextId("plan", "plan-"),
    changeId: change.id,
    versionId: version.id,
    createdAt: store.now(),
    files: files
  };
  store.plans.set(plan.id, plan);
  return plan;
}

module.exports = { createChange, makePlan };
