const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;
const LOCAL_MONGOD = 'C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key_32_characters_long_min';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.FRONTEND_URL = 'http://localhost:5173,http://localhost:3000';

  const options = fs.existsSync(LOCAL_MONGOD)
    ? { binary: { systemBinary: LOCAL_MONGOD }, instance: { launchTimeout: 30000 } }
    : { instance: { launchTimeout: 30000 } };
  mongoServer = await MongoMemoryServer.create(options);
  await mongoose.connect(mongoServer.getUri(), { autoIndex: true, serverSelectionTimeoutMS: 15000 });
}, 60000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    for (const collection of Object.values(mongoose.connection.collections)) {
      await collection.deleteMany({});
    }
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.close();
  if (mongoServer) await mongoServer.stop();
}, 30000);
