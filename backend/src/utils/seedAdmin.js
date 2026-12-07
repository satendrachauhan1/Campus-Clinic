require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB...');

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminEmail || !adminPassword || adminPassword.length < 8) {
      throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 8 characters in backend/.env');
    }
    const existingAdmin = await User.findOne({ email: adminEmail });

    if (existingAdmin) {
      if (existingAdmin.role !== 'admin') {
        throw new Error('That email belongs to a non-admin account. Choose a different ADMIN_EMAIL.');
      }
      console.log('Admin account already exists. No changes made.');
      process.exit(0);
    }

    await User.create({
      name: 'Clinic Administrator',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });

    console.log('Initial Admin created successfully!');
    console.log(`Email: ${adminEmail}`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error.message);
    process.exit(1);
  }
};

seedAdmin();
