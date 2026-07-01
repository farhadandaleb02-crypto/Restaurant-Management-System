require('dotenv').config({ quiet: true });

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../src/models/User');

async function seedOwner() {
  const { MONGODB_URI, OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is required in .env');
  }

  if (!OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
    throw new Error('OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD are required in .env');
  }

  await mongoose.connect(MONGODB_URI);

  const email = OWNER_EMAIL.toLowerCase();
  const existingOwner = await User.findOne({ email });

  if (existingOwner) {
    console.log(`Owner account already exists for ${email}. No duplicate was created.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(OWNER_PASSWORD, 10);

  await User.create({
    name: OWNER_NAME,
    email,
    password: hashedPassword,
    role: 'owner',
    isVerified: true,
  });

  console.log(`Owner account created for ${email}.`);
}

seedOwner()
  .catch((error) => {
    console.error(`Owner seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
