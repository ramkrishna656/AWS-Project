const mongoose = require('mongoose');

const getMongoUri = () => {
  let uri =
    process.env.ANNOUNCEMENT_MONGODB_URI ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URI;
  if (typeof uri === 'string') uri = uri.trim().replace(/^["']|["']$/g, '');
  return uri;
};

const connectDB = async (customUri) => {
  const uri = customUri || getMongoUri();
  if (!uri) throw new Error('ANNOUNCEMENT_MONGODB_URI or MONGODB_URI must be configured.');
  try {
    const conn = await mongoose.connect(uri, { autoIndex: true });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[announcement-service] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    }
    return conn;
  } catch (error) {
    console.error('[announcement-service] MongoDB connection failed. Check the configured database URI and availability.');
    if (process.env.NODE_ENV !== 'test') process.exit(1);
    throw error;
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
  } catch (error) {
    console.error(`[announcement-service] MongoDB disconnection error: ${error.message}`);
  }
};

module.exports = { connectDB, disconnectDB, getMongoUri };
