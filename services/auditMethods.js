const store = require("./store");

function record(actor, action, target, result) {
  store.audit.push({
    id: store.nextId("audit", "audit-"),
    actor: actor,
    action: action,
    target: target,
    result: result,
    date: store.now()
  });
}

module.exports = { record };
