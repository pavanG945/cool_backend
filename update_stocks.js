require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/product');

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cool_couture')
  .then(async () => {
    console.log('Connected to MongoDB');
    const result = await Product.updateMany({}, { $set: { stock: 10 } });
    console.log(`Updated ${result.modifiedCount} products to have 10 stock.`);
    mongoose.disconnect();
  })
  .catch(err => {
    console.error('Error connecting to MongoDB:', err);
    process.exit(1);
  });
