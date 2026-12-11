const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Product = require('./models/Product');
const Order = require('./models/Order');
const Cart = require('./models/Cart');

const CATEGORIES = {
  P: 'Paper & Notebooks',
  W: 'Writing Materials',
  F: 'Files & Office',
  A: 'Art Materials',
  L: 'Lab Materials',
  G: 'Glue & Adhesives'
};

const INITIAL_PRODUCTS = [
  ['A4 Paper', 'P', [['1 sheet', 1]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873017/unimart/products/A4_paper.jpg'],
  ['A3 Paper', 'P', [['1 sheet', 2]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873019/unimart/products/A3_paper.jpg'],
  ['Graph Paper', 'P', [['1 sheet', 1]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873020/unimart/products/graph_paper.jpg'],
  ['Rough Notebook', 'P', [['60 pages', 10], ['120 pages', 20]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873021/unimart/products/rough_notebook_-_10Rs___20Rs.jpg'],
  ['Drawing Sheet', 'A', [['1 sheet', 10]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873023/unimart/products/Drawing_Sheet.jpg'],
  ['Drawing Book', 'A', [['1 book', 30]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873024/unimart/products/Drawing_book.jpg'],
  ['Gift Wrapper', 'A', [['1 sheet', 10]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873026/unimart/products/Gift_Wrapper.jpg'],
  ['Brush Pen', 'A', [['1 pack', 200]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873028/unimart/products/Brush_Pen.jpg'],
  ['Ball Pen', 'W', [['Black', 5], ['Blue', 5], ['Red', 5], ['Green', 5]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873030/unimart/products/Ball_Pen_-_Black_Blue_Red_Green.jpg'],
  ['Gel Pen', 'W', [['Regular', 10], ['Premium (Black/Blue)', 20]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873031/unimart/products/Gel_Pen___Black_blue_red_green_-_4Rs___5Rs___10Rs___20Rs.jpg'],
  ['Lead Pencil (0.5/0.7/0.9 mm)', 'W', [['Pencil', 10], ['Refill leads', 5]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873032/unimart/products/Lead_Pencil___0_5_mm_0_7mm_0_9mm_-_10Rs.jpg'],
  ['Dark Pencil', 'W', [['Standard', 5], ['6B', 6], ['Black Beauty', 10]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873034/unimart/products/Dark_Pencil.jpg'],
  ['Eraser', 'W', [['Doms', 3], ['Apsara', 5]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873035/unimart/products/Eraser_-3Rs___5Rs.jpg'],
  ['Sharpener', 'W', [['Apsara', 5]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873036/unimart/products/Sharpener_-_5Rs.jpg'],
  ['Permanent Marker', 'W', [['1 pc', 25]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873037/unimart/products/Permanent_Marker__-_25Rs.jpg'],
  ['CD Marker', 'W', [['1 pc', 10]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873038/unimart/products/CD_Marker_-_10Rs.jpg'],
  ['Scale', 'L', [['15 cm', 5], ['30 cm', 12]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873040/unimart/products/Scale_15_cm__30_cm_-_5Rs___12Rs.jpg'],
  ['Compass', 'L', [['1 pc', 20]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873041/unimart/products/Compass_-_20Rs.jpg'],
  ['Stick File', 'F', [['1 pc', 10]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873042/unimart/products/Stick_File.jpg'],
  ['Button File', 'F', [['Basic', 16], ['Medium', 25], ['Large', 30]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873043/unimart/products/Button_File.jpg'],
  ['Exam Pad', 'F', [['1 pad', 100]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873044/unimart/products/Exam_Pad.jpg'],
  ['Cloth Clips', 'F', [['1 pack', 65]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873046/unimart/products/Cloth_Clips.jpg'],
  ['Stapler', 'F', [['1 pc', 75]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873047/unimart/products/Stapler_-_75Rs.jpg'],
  ['Mini Stapler', 'F', [['1 pc', 78]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873048/unimart/products/Mini_Stapler_-_78Rs.jpg'],
  ['Stapler Pins (No. 10)', 'F', [['1 box', 12]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873050/unimart/products/No__10_Pins_-_12Rs.jpg'],
  ['Binder Clip', 'F', [['1 pc', 7]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873051/unimart/products/Binder_Clip_-_7Rs.jpg'],
  ['Brown Gum Tape', 'F', [['Small', 35], ['Large', 50]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873052/unimart/products/Brown_Gumtape_-_35Rs___50Rs.jpg'],
  ['Transparent Gum Tape', 'F', [['Small', 15], ['Medium', 35], ['Large', 50]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873053/unimart/products/Transparent_Gum_Tape_-_15Rs___35Rs___50Rs.jpg'],
  ['Fevi Bond', 'G', [['Small', 35], ['Large', 50]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873055/unimart/products/Fevi_Bond_-_35Rs___50Rs.jpg'],
  ['Fevicol', 'G', [['Small', 5], ['Medium', 10], ['Large', 25]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873056/unimart/products/Fevicol_-_5Rs___10Rs___25Rs.jpg'],
  ['Fevikwik', 'G', [['1 pc', 5]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873057/unimart/products/Fevikwik_-_5Rs.jpg'],
  ['Glue Stick', 'G', [['Small', 15], ['Large', 25]], 'https://res.cloudinary.com/jouaibpx/image/upload/v1796873058/unimart/products/Glue_Stick_-_15Rs___25Rs.jpg']
];

async function seedDatabase() {
  await Promise.all([
    User.collection.dropIndex('usn_1').catch(() => {}),
    Order.collection.dropIndex('orderId_1').catch(() => {}),
    Cart.collection.dropIndex('student_1').catch(() => {})
  ]);

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@sode-edu.in').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin@123';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: 'Administrator',
      email: adminEmail,
      passwordHash,
      role: 'admin'
    });
  } else {
    const matches = await bcrypt.compare(adminPassword, existingAdmin.passwordHash || '');
    if (!matches || existingAdmin.role !== 'admin') {
      existingAdmin.passwordHash = await bcrypt.hash(adminPassword, 10);
      existingAdmin.role = 'admin';
      await existingAdmin.save();
    }
  }

  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    const docs = INITIAL_PRODUCTS.map((d, i) => ({
      id: i + 1,
      name: d[0],
      cat: d[1],
      v: d[2],
      img: d[3],
      desc: `${d[0]} - ${CATEGORIES[d[1]]}`,
      stock: i % 9 === 8 ? 0 : i % 5 === 4 ? 4 : 20 + i
    }));
    await Product.insertMany(docs);
  }
}

module.exports = { seedDatabase };
