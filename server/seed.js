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
        location: { type: 'Point', coordinates: [77.6408, 12.9719] },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'Cornerstone Bakery',
        category: 'Bakery',
        address: '100 Feet Rd, Indiranagar, Bengaluru',
        location: { type: 'Point', coordinates: [77.6412, 12.9784] },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'CarePlus Pharmacy',
        category: 'Pharmacy',
        address: 'CMH Rd, Ulsoor, Bengaluru',
        location: { type: 'Point', coordinates: [77.6285, 12.9817] },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'PureMilk Dairy & Eggs',
        category: 'Dairy',
        address: '80 Feet Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
        location: { type: 'Point', coordinates: [77.6445, 12.9698] },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'SpiceRoute Essentials',
        category: 'Grocery',
        address: '6th Main Rd, Defence Colony, Indiranagar, Bengaluru',
        location: { type: 'Point', coordinates: [77.6382, 12.9746] },
      },
      {
        ownerId: vendorUser._id,
        shopName: 'QuickFix Home & Care',
        category: 'Household',
        address: 'Old Airport Rd, Domlur, Bengaluru',
        location: { type: 'Point', coordinates: [77.6365, 12.9609] },
      },
    ]);

    const [freshLeaf, bakery, pharmacy, pureMilk, spiceRoute, quickFix] = vendors;

    const products = await Product.insertMany([
      // FreshLeaf Greens (6)
      {
        vendorId: freshLeaf._id,
        name: 'Organic Tomatoes (1 kg)',
        category: 'Vegetables',
        price: 60,
        stock: 40,
        imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80',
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
        stock: 4, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=500&q=80',
      },
      {
        vendorId: freshLeaf._id,
        name: 'Baby Carrots (500 g)',
        category: 'Vegetables',
        price: 45,
        stock: 22,
        imageUrl: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=500&q=80',
      },
      {
        vendorId: freshLeaf._id,
        name: 'Robusta Bananas (6 pcs)',
        category: 'Fruits',
        price: 42,
        stock: 35,
        imageUrl: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&q=80',
      },

      // Cornerstone Bakery (6)
      {
        vendorId: bakery._id,
        name: 'Sourdough Loaf',
        category: 'Bread',
        price: 180,
        stock: 3, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=500&q=80',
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
      {
        vendorId: bakery._id,
        name: 'Classic French Baguette',
        category: 'Bread',
        price: 110,
        stock: 14,
        imageUrl: 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?w=500&q=80',
      },
      {
        vendorId: bakery._id,
        name: 'Blueberry Muffin (2 pcs)',
        category: 'Pastry',
        price: 130,
        stock: 12,
        imageUrl: 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=500&q=80',
      },
      {
        vendorId: bakery._id,
        name: 'Cinnamon Glazed Roll',
        category: 'Pastry',
        price: 115,
        stock: 4, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=500&q=80',
      },

      // CarePlus Pharmacy (5)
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
      {
        vendorId: pharmacy._id,
        name: 'Vitamin C Chewables (30 tabs)',
        category: 'Wellness',
        price: 165,
        stock: 4, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1550572017-edd951b55104?w=500&q=80',
      },
      {
        vendorId: pharmacy._id,
        name: 'Instant Hand Sanitizer (200 ml)',
        category: 'Healthcare',
        price: 99,
        stock: 28,
        imageUrl: 'https://images.unsplash.com/photo-1584483766114-2cea6facdf57?w=500&q=80',
      },

      // PureMilk Dairy & Eggs (5)
      {
        vendorId: pureMilk._id,
        name: 'Fresh A2 Milk (1 L)',
        category: 'Dairy',
        price: 88,
        stock: 24,
        imageUrl: 'https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?w=500&q=80',
      },
      {
        vendorId: pureMilk._id,
        name: 'Farm Brown Eggs (12 pcs)',
        category: 'Dairy',
        price: 120,
        stock: 19,
        imageUrl: 'https://images.unsplash.com/photo-1518569656558-1f25e69d93d7?w=500&q=80',
      },
      {
        vendorId: pureMilk._id,
        name: 'Artisan Paneer (250 g)',
        category: 'Dairy',
        price: 115,
        stock: 3, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500&q=80',
      },
      {
        vendorId: pureMilk._id,
        name: 'Greek Yogurt (400 g)',
        category: 'Dairy',
        price: 140,
        stock: 16,
        imageUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=500&q=80',
      },
      {
        vendorId: pureMilk._id,
        name: 'Salted Butter (200 g)',
        category: 'Dairy',
        price: 112,
        stock: 22,
        imageUrl: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500&q=80',
      },

      // SpiceRoute Essentials (5)
      {
        vendorId: spiceRoute._id,
        name: 'Aged Basmati Rice (5 kg)',
        category: 'Grocery',
        price: 540,
        stock: 15,
        imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80',
      },
      {
        vendorId: spiceRoute._id,
        name: 'Cold-Pressed Mustard Oil (1 L)',
        category: 'Grocery',
        price: 215,
        stock: 18,
        imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&q=80',
      },
      {
        vendorId: spiceRoute._id,
        name: 'Organic Toor Dal (1 kg)',
        category: 'Grocery',
        price: 175,
        stock: 4, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&q=80',
      },
      {
        vendorId: spiceRoute._id,
        name: 'Whole Garam Masala (100 g)',
        category: 'Grocery',
        price: 145,
        stock: 26,
        imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500&q=80',
      },
      {
        vendorId: spiceRoute._id,
        name: 'Himalayan Pink Salt (500 g)',
        category: 'Grocery',
        price: 75,
        stock: 30,
        imageUrl: 'https://images.unsplash.com/photo-1518110925495-5fe2fda0442c?w=500&q=80',
      },

      // QuickFix Home & Care (5)
      {
        vendorId: quickFix._id,
        name: 'Eco Dishwash Gel (750 ml)',
        category: 'Household',
        price: 160,
        stock: 20,
        imageUrl: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?w=500&q=80',
      },
      {
        vendorId: quickFix._id,
        name: 'Bamboo Paper Towels (4 rolls)',
        category: 'Household',
        price: 220,
        stock: 14,
        imageUrl: 'https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=500&q=80',
      },
      {
        vendorId: quickFix._id,
        name: 'Lavender Floor Cleaner (1 L)',
        category: 'Household',
        price: 190,
        stock: 3, // low stock
        imageUrl: 'https://images.unsplash.com/photo-1563453392212-326f5e854473?w=500&q=80',
      },
      {
        vendorId: quickFix._id,
        name: 'Laundry Pods (20 pack)',
        category: 'Household',
        price: 349,
        stock: 12,
        imageUrl: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=500&q=80',
      },
      {
        vendorId: quickFix._id,
        name: 'Reusable Microfiber Cloths (5 pcs)',
        category: 'Household',
        price: 185,
        stock: 25,
        imageUrl: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?w=500&q=80',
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
