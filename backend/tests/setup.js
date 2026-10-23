const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key_32_characters_long_min';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.FRONTEND_URL = 'http://localhost:5173,http://localhost:3000';

  let uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (uri) {
    uri = uri.trim().replace(/^["']|["']$/g, '');
    // Append or replace with test database
    if (uri.includes('/AWS')) {
      uri = uri.replace(/\/AWS(\?|$)/, '/AWS_TEST$1');
    }
  } else {
    uri = 'mongodb://localhost:27017/smart_campus_test';
  }

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 15000,
    });
  }
}, 30000);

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
    // Clean up test collections
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
    await mongoose.connection.close();
  }
}, 30000);
