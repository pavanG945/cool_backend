require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/user');
const bcrypt = require('bcryptjs');

async function resetAllPasswords() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cool_couture');
    console.log('Connected to MongoDB');

    const users = await User.find({});
    for (const u of users) {
      if (u.isAdmin) {
        // Leave admin alone, or reset to admin123 explicitly
        u.password = 'admin123';
      } else {
        u.password = 'password123';
      }
      await u.save();
      console.log(`Reset password for ${u.email}`);
    }
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
    console.log('Done.');
  }
}

resetAllPasswords();
