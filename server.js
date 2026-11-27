const app = require("./app");
const services = require("./services");

const PORT = process.env.PORT || 8080;
const HOST = "127.0.0.1";

services.initSandbox().then(() => {
  app.listen(PORT, HOST, () => {
    console.log("API ouverte sur http://" + HOST + ":" + PORT);
  });
});
