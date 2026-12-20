const http = require('node:http');
const { Server } = require('socket.io');
const { clientOrigin, port } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const app = require('./app');
const createMultiplayer = require('./sockets');

let httpServer;
let io;
let multiplayer;
let isShuttingDown = false;

async function startServer() {
  await connectDatabase();
  httpServer = http.createServer(app);
  io = new Server(httpServer, {
    cors: {
      origin: clientOrigin,
      methods: ['GET', 'POST'],
    },
  });
  multiplayer = await createMultiplayer(io);

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ChessMate API listening on port ${port}`);
  });

  httpServer.on('error', (error) => {
    console.error(`ChessMate API failed to start: ${error.message}`);
    process.exitCode = 1;
    shutdown('SERVER_ERROR');
  });
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received; closing ChessMate API and Socket.IO.`);
  try {
    if (multiplayer) multiplayer.close();
    if (io) {
      await new Promise((resolve) => io.close(resolve));
    } else if (httpServer && httpServer.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await disconnectDatabase();
  } catch (error) {
    console.error(`Shutdown failed (${error.name || 'Error'}).`);
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
  shutdown('STARTUP_ERROR');
});
