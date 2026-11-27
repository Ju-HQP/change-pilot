const targets = new Map();
const versions = new Map();
const changes = new Map();
const plans = new Map();
const executions = new Map();
const rollbacks = new Map();
const audit = [];
const locks = new Set();

const counters = {
  version: 0,
  change: 0,
  plan: 0,
  execution: 0,
  rollback: 0,
  audit: 0
};

function now() {
  return new Date().toISOString();
}

function nextId(kind, prefix) {
  counters[kind] += 1;
  return prefix + counters[kind];
}

module.exports = {
  targets,
  versions,
  changes,
  plans,
  executions,
  rollbacks,
  audit,
  locks,
  now,
  nextId
};
