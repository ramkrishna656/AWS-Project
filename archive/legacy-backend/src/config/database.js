const mongoose = require('mongoose');

const getMongoUri = () => {
  let uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (typeof uri === 'string') {
    uri = uri.trim().replace(/^["']|["']$/g, '');
  }
  return uri;
};

const connectDB = async (customUri) => {
  const uri = customUri || getMongoUri();
  if (!uri) throw new Error('MONGODB_URI or MONGO_URI must be configured.');
  try {
    const conn = await mongoose.connect(uri, {
      autoIndex: true,
    });
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error('[Database Error] Connection failed. Check the configured database URI and availability.');
    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
    throw error;
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    console.log('[Database] MongoDB connection closed');
  } catch (error) {
    console.error(`[Database Error] Disconnection error: ${error.message}`);
  }
};

module.exports = {
  connectDB,
  disconnectDB,
  getMongoUri,
};
