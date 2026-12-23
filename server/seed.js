const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const connectDB = require('./config/db');
const User = require('./models/User');
const Vendor = require('./models/Vendor');
const Product = require('./models/Product');
const Order = require('./models/Order');

const seed = async () => {
  try {
    await connectDB();

    await Promise.all([
      Order.deleteMany({}),
      Product.deleteMany({}),
      Vendor.deleteMany({}),
      User.deleteMany({}),
    ]);

    const [vendorPassword, customerPassword] = await Promise.all([
      bcrypt.hash('vendor123', 10),
      bcrypt.hash('customer123', 10),
    ]);

    const vendorUser = await User.create({
      name: 'Rohan Mehta',
      email: 'vendor@vendorpulse.local',
      password: vendorPassword,
      role: 'vendor',
    });

    const customerUser = await User.create({
      name: 'Priya Sharma',
      email: 'customer@vendorpulse.local',
      password: customerPassword,
      role: 'customer',
    });

    const vendors = await Vendor.insertMany([
      {
        ownerId: vendorUser._id,
        shopName: 'FreshLeaf Greens',
        category: 'Groceries',
        address: '12th Main Rd, Indiranagar, Bengaluru',
        location: {
          type: 'Point',
          coordinates: [77.6408, 12.9719],
        },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'Cornerstone Bakery',
        category: 'Bakery',
        address: '100 Feet Rd, Indiranagar, Bengaluru',
        location: {
          type: 'Point',
          coordinates: [77.6412, 12.9784],
        },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'CarePlus Pharmacy',
        category: 'Pharmacy',
        address: 'CMH Rd, Ulsoor, Bengaluru',
        location: {
          type: 'Point',
          coordinates: [77.6285, 12.9817],
        },
      },
    ]);

    const [freshLeaf, bakery, pharmacy] = vendors;

    const products = await Product.insertMany([
      // FreshLeaf Greens (4)
      {
        vendorId: freshLeaf._id,
        name: 'Organic Tomatoes (1 kg)',
        category: 'Vegetables',
        price: 60,
        stock: 40,
        imageUrl: 'https://images.unsplash.com/photo-1546470427-e26264be0b11?w=500&q=80',
      },
      {
        vendorId: freshLeaf._id,
        name: 'Farm Fresh Spinach (250 g)',
        category: 'Vegetables',
        price: 30,
        stock: 25,
        imageUrl: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=500&q=80',
      },
      {
        vendorId: freshLeaf._id,
        name: 'Whole Milk (1 L)',
        category: 'Dairy',
        price: 68,
        stock: 30,
        imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500&q=80',
      },
      {
        vendorId: freshLeaf._id,
        name: 'Free-Range Eggs (12 pcs)',
        category: 'Dairy',
        price: 110,
        stock: 18,
        imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=500&q=80',
      },
      // Cornerstone Bakery (3)
      {
        vendorId: bakery._id,
        name: 'Sourdough Loaf',
        category: 'Bread',
        price: 180,
        stock: 12,
        imageUrl: 'https://images.unsplash.com/photo-1585478259715-876acc5be8eb?w=500&q=80',
      },
      {
        vendorId: bakery._id,
        name: 'Butter Croissant',
        category: 'Pastry',
        price: 95,
        stock: 20,
        imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=500&q=80',
      },
      {
        vendorId: bakery._id,
        name: 'Multigrain Sandwich Bread',
        category: 'Bread',
        price: 85,
        stock: 16,
        imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&q=80',
      },
      // CarePlus Pharmacy (3)
      {
        vendorId: pharmacy._id,
        name: 'Paracetamol 500mg (10 tabs)',
        category: 'Medicine',
        price: 25,
        stock: 60,
        imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&q=80',
      },
      {
        vendorId: pharmacy._id,
        name: 'Digital Thermometer',
        category: 'Healthcare',
        price: 249,
        stock: 14,
        imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=500&q=80',
      },
      {
        vendorId: pharmacy._id,
        name: 'Electrolyte Hydration Pack',
        category: 'Wellness',
        price: 35,
        stock: 50,
        imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&q=80',
      },
    ]);

    console.log('Seed completed successfully:');
    console.log(`- Users: 2 (vendor: ${vendorUser.email}, customer: ${customerUser.email})`);
    console.log(`- Vendors: ${vendors.length}`);
    console.log(`- Products: ${products.length}`);
    console.log('Demo credentials:');
    console.log('  Vendor   -> vendor@vendorpulse.local / vendor123');
    console.log('  Customer -> customer@vendorpulse.local / customer123');
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seed();
