require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/user');
const bcrypt = require('bcryptjs');

async function seedAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cool_couture');
    console.log('Connected to MongoDB');

    const email = 'admin@coolcouture.com';
    const password = 'admin123'; // Testing password
    const phone = '0000000000';
    
    // Check if admin already exists
    let admin = await User.findOne({ email });

    if (admin) {
      // Just update to ensure isAdmin is true and password is reset to 'admin'
      admin.isAdmin = true;
      admin.password = password; 
      await admin.save();
      console.log('Existing admin account updated to have isAdmin: true and password reset to "admin"');
    } else {
      admin = new User({
        name: 'Super Admin',
        email,
        phone,
        password,
        isAdmin: true
      });
      await admin.save();
      console.log(`New admin account created! Email: ${email}, Password: ${password}`);
    }

  } catch (err) {
    console.error('Error seeding admin:', err);
  } finally {
    mongoose.disconnect();
    console.log('Done.');
  }
}

seedAdmin();
