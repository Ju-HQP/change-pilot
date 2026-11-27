const store = require("./store");

function createVersion(content, author) {
  const version = Object.freeze({
    id: store.nextId("version", "config-v"),
    content: Object.freeze(content),
    createdAt: store.now(),
    author: author
  });
  store.versions.set(version.id, version);
  return version;
}

module.exports = { createVersion };
