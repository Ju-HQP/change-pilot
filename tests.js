const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const fs = require("fs/promises");
const path = require("path");
const app = require("./app");
const services = require("./services");

// FICHIER DE TESTS UNITAIRES

const KEYS = {
  lecteur: "key-lecteur",
  operateur: "key-operateur",
  admin: "key-admin"
};

const DEV_FILE = path.join(__dirname, "sandbox", "targets", "dev-01", "service-config.json");

let server;
let base;
let initialDev;
let versionId;
let changeId;
let executionId;

async function call(method, url, key, body, raw) {
  const headers = {};
  let payload;
  if (key) {
    headers["X-Admin-Key"] = key;
  }
  if (raw !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = raw;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(base + url, { method: method, headers: headers, body: payload });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
}

describe("ChangePilot", () => {
  before(async () => {
    await services.initSandbox();
    server = await new Promise((resolve) => {
      const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
    });
    base = "http://127.0.0.1:" + server.address().port;
    initialDev = await fs.readFile(DEV_FILE);
  });

  after(() => {
    server.close();
    server.closeAllConnections();
  });

  it("GET /health repond 200 sans cle", async () => {
    const res = await call("GET", "/health");
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { status: "ok" });
  });

  it("refuse une requete sans cle (401)", async () => {
    const res = await call("GET", "/api/targets");
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error, "unauthorized");
  });

  it("refuse une cle inconnue (401)", async () => {
    const res = await call("GET", "/api/targets", "inconnuecle");
    assert.strictEqual(res.status, 401);
  });

  it("liste les trois cibles de demonstration", async () => {
    const res = await call("GET", "/api/targets", KEYS.lecteur);
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body.items.map((t) => t.id), ["dev-01", "test-01", "preprod-01"]);
    const test01 = res.body.items.find((t) => t.id === "test-01");
    assert.strictEqual(test01.status, "unavailable");
  });

  it("renvoie 404 pour une cible inconnue", async () => {
    const res = await call("GET", "/api/targets/inconnue", KEYS.lecteur);
    assert.strictEqual(res.status, 404);
  });

  it("refuse la creation d'une cible a un operateur (403)", async () => {
    const res = await call("POST", "/api/targets", KEYS.operateur, {
      id: "autre-01",
      name: "Autre",
      environment: "dev"
    });
    assert.strictEqual(res.status, 403);
  });

  it("refuse un identifiant de cible qui remonte dans l'arborescence (400)", async () => {
    const res = await call("POST", "/api/targets", KEYS.admin, {
      id: "../evil",
      name: "Evil",
      environment: "dev"
    });
    assert.strictEqual(res.status, 400);
  });

  it("refuse un JSON invalide (400)", async () => {
    const res = await call("POST", "/api/config-versions", KEYS.operateur, undefined, "{pas du json");
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "invalid_json");
  });

  it("refuse la creation d'une version a un lecteur (403)", async () => {
    const res = await call("POST", "/api/config-versions", KEYS.lecteur, {
      serviceName: "demo-service",
      port: 4000,
      logLevel: "DEBUG"
    });
    assert.strictEqual(res.status, 403);
  });

  it("refuse un port hors plage (400)", async () => {
    const res = await call("POST", "/api/config-versions", KEYS.operateur, {
      serviceName: "demo-service",
      port: 99,
      logLevel: "DEBUG"
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "invalid_config");
  });

  it("refuse un niveau de journalisation inconnu (400)", async () => {
    const res = await call("POST", "/api/config-versions", KEYS.operateur, {
      serviceName: "demo-service",
      port: 4000,
      logLevel: "TRACE"
    });
    assert.strictEqual(res.status, 400);
  });

  it("cree une version de configuration (201 + Location)", async () => {
    const res = await call("POST", "/api/config-versions", KEYS.operateur, {
      serviceName: "demo-service",
      port: 4000,
      logLevel: "DEBUG"
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.headers.get("location").startsWith("/api/config-versions/"));
    versionId = res.body.id;
    const read = await call("GET", "/api/config-versions/" + versionId, KEYS.lecteur);
    assert.strictEqual(read.status, 200);
    assert.strictEqual(read.body.content.port, 4000);
  });

  it("refuse un changement sur une cible inconnue (404)", async () => {
    const res = await call("POST", "/api/changes", KEYS.operateur, {
      versionId: versionId,
      targets: ["dev-01", "fantome-01"],
      justification: "test"
    });
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error, "target_not_found");
  });

  it("refuse un changement sans justification (400)", async () => {
    const res = await call("POST", "/api/changes", KEYS.operateur, {
      versionId: versionId,
      targets: ["dev-01"]
    });
    assert.strictEqual(res.status, 400);
  });

  it("cree un changement sur dev-01 et test-01 (201, draft)", async () => {
    const res = await call("POST", "/api/changes", KEYS.operateur, {
      versionId: versionId,
      targets: ["dev-01", "test-01"],
      justification: "Passage du port 3000 a 4000"
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.status, "draft");
    changeId = res.body.id;
  });

  it("la previsualisation n'ecrit rien sur le disque", async () => {
    const res = await call("POST", "/api/changes/" + changeId + "/plans", KEYS.operateur);
    assert.strictEqual(res.status, 201);
    const dev = res.body.files.find((f) => f.target === "dev-01");
    const fields = dev.changes.map((c) => c.field).sort();
    assert.deepStrictEqual(fields, ["logLevel", "port"]);
    const after = await fs.readFile(DEV_FILE);
    assert.ok(after.equals(initialDev));
  });

  it("refuse l'execution avant approbation (409)", async () => {
    const res = await call("POST", "/api/changes/" + changeId + "/executions", KEYS.admin);
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.error, "not_approved");
    const after = await fs.readFile(DEV_FILE);
    assert.ok(after.equals(initialDev));
  });

  it("refuse l'approbation a un operateur (403)", async () => {
    const res = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.operateur);
    assert.strictEqual(res.status, 403);
  });

  it("approuve le changement (201) et refuse une deuxième approbation (409)", async () => {
    const first = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.admin);
    assert.strictEqual(first.status, 201);
    assert.strictEqual(first.body.status, "approved");
    const second = await call("POST", "/api/changes/" + changeId + "/approvals", KEYS.admin);
    assert.strictEqual(second.status, 409);
    assert.strictEqual(second.body.error, "invalid_transition");
  });

  it("refuse un deploiement tant qu'une cible est verrouillee (409)", async () => {
    const other = await call("POST", "/api/changes", KEYS.operateur, {
      versionId: versionId,
      targets: ["dev-01"],
      justification: "Changement concurrent"
    });
    assert.strictEqual(other.status, 201);
    const approval = await call("POST", "/api/changes/" + other.body.id + "/approvals", KEYS.admin);
    assert.strictEqual(approval.status, 201);
    services.locks.add("dev-01");
    try {
      const res = await call("POST", "/api/changes/" + other.body.id + "/executions", KEYS.admin);
      assert.strictEqual(res.status, 409);
      assert.strictEqual(res.body.error, "target_locked");
    } finally {
      services.locks.delete("dev-01");
    }
  });

  it("deploie : dev-01 reussit, test-01 echoue (partially_failed)", async () => {
    const res = await call("POST", "/api/changes/" + changeId + "/executions", KEYS.admin);
    assert.strictEqual(res.status, 201);
    assert.ok(res.headers.get("location").startsWith("/api/executions/"));
    assert.strictEqual(res.body.status, "partially_failed");
    const dev = res.body.targets.find((t) => t.id === "dev-01");
    const test = res.body.targets.find((t) => t.id === "test-01");
    assert.strictEqual(dev.status, "succeeded");
    assert.strictEqual(test.status, "failed");
    assert.strictEqual(test.reason, "target_unavailable");
    executionId = res.body.id;
  });

  it("le fichier de dev-01 a reellement change sur le disque", async () => {
    const content = JSON.parse(await fs.readFile(DEV_FILE, "utf8"));
    assert.strictEqual(content.port, 4000);
    assert.strictEqual(content.logLevel, "DEBUG");
  });

  it("test-01 n'a pas ete modifie", async () => {
    const file = path.join(__dirname, "sandbox", "targets", "test-01", "service-config.json");
    const content = JSON.parse(await fs.readFile(file, "utf8"));
    assert.strictEqual(content.port, 3000);
  });

  it("consulte l'execution (200) et refuse un id inconnu (404)", async () => {
    const ok = await call("GET", "/api/executions/" + executionId, KEYS.lecteur);
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.targets.length, 2);
    const ko = await call("GET", "/api/executions/exec-inconnue", KEYS.lecteur);
    assert.strictEqual(ko.status, 404);
  });

  it("le changement n'est plus executable apres son deploiement (409)", async () => {
    const res = await call("POST", "/api/changes/" + changeId + "/executions", KEYS.admin);
    assert.strictEqual(res.status, 409);
  });

  it("refuse le retour arriere a un lecteur (403)", async () => {
    const res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.lecteur);
    assert.strictEqual(res.status, 403);
  });

  it("restaure dev-01 a l'identique, octet pour octet", async () => {
    const res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.operateur);
    assert.strictEqual(res.status, 201);
    assert.ok(res.headers.get("location").startsWith("/api/rollbacks/"));
    assert.strictEqual(res.body.status, "succeeded");
    assert.deepStrictEqual(res.body.targets, [{ id: "dev-01", status: "restored" }]);
    const after = await fs.readFile(DEV_FILE);
    assert.ok(after.equals(initialDev));
  });
// test du rollback GET pour constater de la bonne exécution
  it("expose le retour arriere via Location et GET /api/rollbacks/{id}", async () => {
    const rollbackId = Array.from(services.rollbacks.keys())[0];
    const ok = await call("GET", "/api/rollbacks/" + rollbackId, KEYS.lecteur);
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.executionId, executionId);
    assert.strictEqual(ok.body.status, "succeeded");
    const ko = await call("GET", "/api/rollbacks/rollback-inconnu", KEYS.lecteur);
    assert.strictEqual(ko.status, 404);
    const noKey = await call("GET", "/api/rollbacks/" + rollbackId);
    assert.strictEqual(noKey.status, 401);
  });

  it("refuse une seconde restauration de la meme execution (409)", async () => {
    const res = await call("POST", "/api/executions/" + executionId + "/rollbacks", KEYS.operateur);
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.error, "already_rolled_back");
  });

  it("le changement passe a l'etat rolled_back", async () => {
    const res = await call("GET", "/api/changes/" + changeId, KEYS.lecteur);
    assert.strictEqual(res.body.status, "rolled_back");
  });

  it("refuse l'audit a un operateur (403)", async () => {
    const res = await call("GET", "/api/audit-events", KEYS.operateur);
    assert.strictEqual(res.status, 403);
  });

  it("l'audit retrace les actions sensibles", async () => {
    const res = await call("GET", "/api/audit-events", KEYS.admin);
    assert.strictEqual(res.status, 200);
    const actions = res.body.items.map((e) => e.action);
    assert.ok(actions.includes("approve_change"));
    assert.ok(actions.includes("execute_change"));
    assert.ok(actions.includes("rollback_execution"));
    const denied = res.body.items.filter((e) => e.result === "denied");
    assert.ok(denied.length > 0);
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes("key-admin"));
    assert.ok(!text.includes("key-operateur"));
  });

  it("renvoie 404 sur une route inconnue", async () => {
    const res = await call("GET", "/api/nimporte-quoi", KEYS.lecteur);
    assert.strictEqual(res.status, 404);
  });
});
