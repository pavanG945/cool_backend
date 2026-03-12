require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/user');

async function checkUsers() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cool_couture');
    console.log('Connected to MongoDB');

    const users = await User.find({});
    console.log(`Found ${users.length} users.`);
    for (const u of users) {
      console.log(`Email: ${u.email}, Name: ${u.name}, isAdmin: ${u.isAdmin}`);
      console.log(`Hashed Password: ${u.password}`);
      const isMatch = await u.comparePassword('admin123');
      console.log(`Password matches 'admin123'? : ${isMatch}`);
      console.log('---');
    }
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
}
checkUsers();
