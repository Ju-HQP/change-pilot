const store = require("./store");
const auth = require("./authMethods");
const audit = require("./auditMethods");
const targetMethods = require("./targetMethods");
const versionMethods = require("./versionMethods");
const changeMethods = require("./changeMethods");
const executionMethods = require("./executionMethods");

// les méthodes sont séparés dans les fichiers pour + de lisibilité
// elles sont toutes accessibles depuis services.{method}
module.exports = {
  targets: store.targets,
  versions: store.versions,
  changes: store.changes,
  executions: store.executions,
  rollbacks: store.rollbacks,
  audit: store.audit,
  locks: store.locks,
  authenticate: auth.authenticate,
  hasRole: auth.hasRole,
  record: audit.record,
  addTarget: targetMethods.addTarget,
  initSandbox: targetMethods.initSandbox,
  createVersion: versionMethods.createVersion,
  createChange: changeMethods.createChange,
  makePlan: changeMethods.makePlan,
  anyLocked: executionMethods.anyLocked,
  deploy: executionMethods.deploy,
  rollback: executionMethods.rollback
};
