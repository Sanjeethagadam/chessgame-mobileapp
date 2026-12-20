const mongoose = require('mongoose');
const { mongoUri } = require('./env');
const HttpError = require('../utils/HttpError');

const DATABASE_NAME = 'ChessMateDB';
let connectionPromise = null;

async function connectDatabase() {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured. The API server was not started.');
  }
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;

  connectionPromise = mongoose.connect(mongoUri, { dbName: DATABASE_NAME })
    .then((connection) => {
      console.log(`Connected to MongoDB database "${DATABASE_NAME}".`);
      return connection;
    })
    .catch((error) => {
      connectionPromise = null;
      const errorCode = error.code ? ` ${error.code}` : '';
      console.error(
        `MongoDB connection failed (${error.name}${errorCode}). Check the Atlas IP access list, database user, and MONGODB_URI.`,
      );
      throw new Error('MongoDB connection failed. The API server was not started.');
    });

  return connectionPromise;
}

function requireDatabaseConnection() {
  if (mongoose.connection.readyState !== 1) {
    throw new HttpError(503, 'MongoDB is temporarily unavailable.');
  }
}

async function disconnectDatabase() {
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  requireDatabaseConnection,
};
