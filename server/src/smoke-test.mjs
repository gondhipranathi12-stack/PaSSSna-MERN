import { connectDb, disconnectDb } from "./db.js";
import { seed } from "./seed.js";
import {
  Category, MenuItem, Table, Inventory, Staff, Promotion, CustomIngredient,
  User, Reservation, Order, Review, ShiftSchedule, ContactMessage
} from "./models.js";

let passed = 0;
let failed = 0;

function assert(label, ok, detail) {
  if (ok) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`); }
}

async function main() {
  console.log("PaSSSna MERN — Seed & Smoke Test");
  console.log("================================\n");

  // Connect and seed (seed disconnects when done)
  await connectDb();
  console.log("Seeding database...");
  await seed();
  await connectDb(); // reconnect after seed disconnects
  console.log("");

  // ── Data Verification ──
  console.log("Data verification:");

  const catCount = await Category.countDocuments();
  assert("Categories created", catCount === 5, `got ${catCount}`);

  const menuCount = await MenuItem.countDocuments();
  assert("Menu items created", menuCount === 30, `got ${menuCount}`);

  const tableCount = await Table.countDocuments();
  assert("Tables created", tableCount === 14, `got ${tableCount}`);

  const inventoryCount = await Inventory.countDocuments();
  assert("Inventory items created", inventoryCount === 8, `got ${inventoryCount}`);

  const staffCount = await Staff.countDocuments();
  assert("Staff records created", staffCount === 4, `got ${staffCount}`);

  const promoCount = await Promotion.countDocuments();
  assert("Promotions created", promoCount === 3, `got ${promoCount}`);

  const ingredientCount = await CustomIngredient.countDocuments();
  assert("Custom ingredients created", ingredientCount === 8, `got ${ingredientCount}`);

  const adminCount = await User.countDocuments({ role: "admin" });
  assert("Admin user created", adminCount === 1, `got ${adminCount}`);

  const customerCount = await User.countDocuments({ role: "customer" });
  assert("Customer accounts created", customerCount >= 1, `got ${customerCount}`);

  const reviewCount = await Review.countDocuments();
  assert("Reviews created", reviewCount >= 5, `got ${reviewCount}`);

  // ── Data Integrity ──
  console.log("\nData integrity:");

  const availableItems = await MenuItem.countDocuments({ isAvailable: true });
  assert("All menu items available by default", availableItems === menuCount);

  const validCategories = await MenuItem.distinct("category");
  const definedCategories = new Set(["appetizer", "main", "dessert", "drink", "special"]);
  assert("All menu items have valid categories", validCategories.every((c) => definedCategories.has(c)),
    `found: ${validCategories.filter((c) => !definedCategories.has(c)).join(", ")}`);

  const itemsWithFlavors = await MenuItem.countDocuments({ flavors: { $exists: true, $not: { $size: 0 } } });
  assert("Menu items have flavors configured", itemsWithFlavors === menuCount, `got ${itemsWithFlavors}`);

  const itemsWithSizes = await MenuItem.countDocuments({ sizes: { $exists: true, $not: { $size: 0 } } });
  assert("Menu items have sizes configured", itemsWithSizes === menuCount, `got ${itemsWithSizes}`);

  const allStock = await Inventory.countDocuments({ status: { $in: ["low_stock", "in_stock"] } });
  assert("All inventory items have valid status", allStock === inventoryCount, `got ${allStock}`);

  const totalTables = await Table.countDocuments({ capacity: { $gte: 2 } });
  assert("All tables have valid capacity", totalTables === tableCount);

  // ── Business Logic Flows ──
  console.log("\nBusiness logic flows:");

  // Verify menu items have prices
  const priceCheck = await MenuItem.find({ basePrice: { $lte: 0 } }).limit(1).lean();
  assert("All menu items have positive prices", priceCheck.length === 0, `found ${priceCheck.length} items with no price`);

  // Verify promotions have valid date ranges
  const now = new Date();
  const activePromos = await Promotion.countDocuments({ startDate: { $lte: now }, endDate: { $gte: now } });
  assert("All seeded promotions are currently active", activePromos === promoCount, `got ${activePromos}`);

  // Verify custom ingredients have valid types
  const validTypes = await CustomIngredient.distinct("type");
  const definedTypes = new Set(["base", "protein", "vegetable", "addon"]);
  assert("Custom ingredients have valid types", validTypes.every((t) => definedTypes.has(t)),
    `found: ${validTypes.filter((t) => !definedTypes.has(t)).join(", ")}`);

  // Verify admin user has verified email
  const admin = await User.findOne({ role: "admin" }).lean();
  assert("Admin email is verified", !!admin.emailVerifiedAt);

  // Verify tables have positions
  const tablesWithoutPosition = await Table.countDocuments({ position: { $exists: false } });
  assert("All tables have positions assigned", tablesWithoutPosition === 0, `got ${tablesWithoutPosition}`);

  // Verify menu image URLs are set
  const itemsWithoutImage = await MenuItem.countDocuments({ "image.url": { $exists: false } });
  assert("All menu items have images", itemsWithoutImage === 0, `got ${itemsWithoutImage}`);

  // Check verified customers
  const verifiedCustomers = await User.countDocuments({ role: "customer", emailVerifiedAt: { $ne: null } });
  assert("Demo customer is email-verified", verifiedCustomers >= 1, `got ${verifiedCustomers}`);

  // ── Summary ──
  console.log(`\n================================`);
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} checks`);
  console.log(`================================`);

  await disconnectDb();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (err) => {
  console.error("Smoke test failed:", err);
  await disconnectDb();
  process.exit(1);
});
