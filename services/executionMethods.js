const fs = require("fs/promises");
const path = require("path");
const store = require("./store");
const { record } = require("./auditMethods");
const { targetFile, snapshotFile } = require("./paths");

function anyLocked(ids) {
  return ids.some((id) => store.locks.has(id));
}
// Déploiement d'uen nouvelle config et création d'un fichier de sauvegarde
async function deployOne(execution, id, version) {
  const target = store.targets.get(id);
  if (!target || target.status !== "available") {
    return { id: id, status: "failed", reason: "target_unavailable" };
  }
  try {
    const file = targetFile(id);
    // lecture du fichier actuel
    const before = await fs.readFile(file);
    const snapshot = snapshotFile(execution.id, id);
    await fs.mkdir(path.dirname(snapshot), { recursive: true });
    // création du fichier en snapshot
    await fs.writeFile(snapshot, before);
    // réécriture du fichier pour la nouvelle config
    await fs.writeFile(file, JSON.stringify(version.content, null, 2) + "\n");
    return { id: id, status: "succeeded" };
  } catch (e) {
    return { id: id, status: "failed", reason: "write_error" };
  }
}

function globalStatus(results) {
  const succeeded = results.filter((t) => t.status === "succeeded").length;
  if (succeeded === results.length) {
    return "succeeded";
  }
  if (succeeded === 0) {
    return "failed";
  }
  return "partially_failed";
}

async function deploy(change, actor) {
  const version = store.versions.get(change.versionId);
  const execution = {
    id: store.nextId("execution", "exec-"),
    changeId: change.id,
    status: "running",
    startedAt: store.now(),
    finishedAt: null,
    rolledBack: false,
    targets: []
  };
  store.executions.set(execution.id, execution);
  change.status = "running";
  change.targets.forEach((id) => store.locks.add(id));

  try {
    for (const id of change.targets) {
      execution.targets.push(await deployOne(execution, id, version));
    }
  } finally {
    change.targets.forEach((id) => store.locks.delete(id));
  }

  execution.status = globalStatus(execution.targets);
  execution.finishedAt = store.now();
  change.status = execution.status;
  record(actor, "execute_change", change.id, execution.status);
  return execution;
}
// pour le rollback
async function restoreOne(execution, id) {
  try {
    // lecture du fichier de version dans les snapshots
    const saved = await fs.readFile(snapshotFile(execution.id, id));
    const file = targetFile(id);
    await fs.writeFile(file, saved);
    const after = await fs.readFile(file);
    // vérif fichier bien restauré
    if (after.equals(saved)) {
      return { id: id, status: "restored" };
    }
    return { id: id, status: "failed", reason: "restore_mismatch" };
  } catch (e) {
    return { id: id, status: "failed", reason: "restore_error" };
  }
}
// action de retour en arrière
async function rollback(execution, actor) {
  const result = {
    id: store.nextId("rollback", "rollback-"),
    executionId: execution.id,
    status: "running",
    startedAt: store.now(),
    finishedAt: null,
    targets: []
  };
  store.rollbacks.set(result.id, result);

  const ids = execution.targets.filter((t) => t.status === "succeeded").map((t) => t.id);
  ids.forEach((id) => store.locks.add(id));

  try {
    for (const id of ids) {
      result.targets.push(await restoreOne(execution, id));
    }
  } finally {
    ids.forEach((id) => store.locks.delete(id));
  }

  const allRestored = result.targets.every((t) => t.status === "restored");
  result.status = allRestored ? "succeeded" : "failed";
  result.finishedAt = store.now();
  if (allRestored) {
    execution.rolledBack = true;
    store.changes.get(execution.changeId).status = "rolled_back";
  }
  record(actor, "rollback_execution", execution.id, result.status);
  return result;
}

module.exports = { anyLocked, deploy, rollback };
