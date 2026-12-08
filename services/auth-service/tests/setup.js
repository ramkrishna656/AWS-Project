const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;
const LOCAL_MONGOD = 'C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key_32_characters_long_min';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.INTERNAL_SERVICE_SECRET = 'test_internal_service_secret_12345';

  const opts = fs.existsSync(LOCAL_MONGOD)
    ? { binary: { systemBinary: LOCAL_MONGOD }, instance: { launchTimeout: 30000 } }
    : { instance: { launchTimeout: 30000 } };
  mongoServer = await MongoMemoryServer.create(opts);
  const uri = mongoServer.getUri();

  await mongoose.connect(uri, { autoIndex: true });
}, 60000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);
