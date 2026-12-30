const { createAppServer } = require('./app');
const config = require('./config');

const server = createAppServer();
server.listen(config.port, '0.0.0.0', () => {
  console.log(`[PortOps Backend] v${config.version} berjalan di http://localhost:${config.port}`);
  console.log(`[PortOps Backend] Dokumentasi API: http://localhost:${config.port}/api/docs`);
  console.log(`[PortOps Backend] ${config.simulationNotice}`);
});
