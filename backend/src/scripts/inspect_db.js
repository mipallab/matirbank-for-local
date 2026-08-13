import mongoose from 'mongoose';

const MONGODB_URI = 'mongodb://localhost:27017/matir-bank';

async function inspect() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB matir-bank');

    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    console.log('\n=========================================');
    console.log('📦 COLLECTIONS LIST IN matir-bank DATABASE:');
    console.log('=========================================');
    collections.forEach(c => console.log(' - ' + c.name));

    // Users
    const users = await db.collection('users').find({}).toArray();
    console.log('\n=========================================');
    console.log(`👤 USERS TABLE (${users.length} Records):`);
    console.log('=========================================');
    users.forEach(u => {
      console.log(`• ID: ${u._id} | Name: ${u.name} | Role: ${u.role} | Email: ${u.email} | Phone: ${u.phone}`);
    });

    // Banks
    const banks = await db.collection('banks').find({}).toArray();
    console.log('\n=========================================');
    console.log(`🏦 BANKS TABLE (${banks.length} Records):`);
    console.log('=========================================');
    banks.forEach(b => {
      console.log(`• ID: ${b._id} | Owner: ${b.ownerName} | Status: ${b.status} | Phone: ${b.ownerPhone} | Email: ${b.ownerEmail}`);
    });

    // Collections
    const colls = await db.collection('collections').find({}).toArray();
    console.log('\n=========================================');
    console.log(`💰 COLLECTIONS (TRANSACTIONS) TABLE (${colls.length} Records):`);
    console.log('=========================================');
    colls.forEach(c => {
      console.log(`• ID: ${c._id} | BankId: ${c.bankId} | Date: ${c.collectionDate} | AI Confidence: ${c.aiConfidence}`);
    });

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Error inspecting DB:', err);
    process.exit(1);
  }
}

inspect();
