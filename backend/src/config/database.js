const mongoose = require('mongoose');

const getMongoUri = () => {
  let uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/smart_campus';
  if (typeof uri === 'string') {
    uri = uri.trim().replace(/^["']|["']$/g, '');
  }
  return uri;
};

const connectDB = async (customUri) => {
  const uri = customUri || getMongoUri();
  try {
    const conn = await mongoose.connect(uri, {
      autoIndex: true,
    });
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`[Database Error] Connection failed: ${error.message}`);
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
