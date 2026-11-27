const fs = require("fs/promises");
const path = require("path");
const store = require("./store");
const { SNAPSHOTS_DIR, targetFile } = require("./paths");

async function writeDefaultConfig(id, overwrite) {
  const content = { serviceName: "demo-service", port: 3000, logLevel: "INFO" };
  await fs.mkdir(path.dirname(targetFile(id)), { recursive: true });
  try {
    await fs.writeFile(targetFile(id), JSON.stringify(content, null, 2) + "\n", {
      flag: overwrite ? "w" : "wx"
    });
  } catch (e) {
    if (e.code !== "EEXIST") {
      throw e;
    }
  }
}

async function addTarget(data, overwrite) {
  await writeDefaultConfig(data.id, overwrite === true);
  const target = {
    id: data.id,
    name: data.name,
    environment: data.environment,
    location: "sandbox/targets/" + data.id,
    status: data.status || "available"
  };
  store.targets.set(target.id, target);
  return target;
}

async function initSandbox() {
  await fs.rm(SNAPSHOTS_DIR, { recursive: true, force: true });
  await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
  await addTarget({ id: "dev-01", name: "Machine dev", environment: "dev" }, true);
  await addTarget({ id: "test-01", name: "Machine test", environment: "test", status: "unavailable" }, true);
  await addTarget({ id: "preprod-01", name: "Machine preprod", environment: "preprod" }, true);
}

module.exports = { addTarget, initSandbox };
