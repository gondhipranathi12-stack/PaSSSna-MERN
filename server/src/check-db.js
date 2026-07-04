import { connectDb, disconnectDb } from "./db.js";
import { MenuItem, Review, Promotion, SiteContent, Category } from "./models.js";

async function main() {
  await connectDb();
  console.log("Categories count:", await Category.countDocuments());
  console.log("MenuItems count:", await MenuItem.countDocuments());
  console.log("Reviews count:", await Review.countDocuments());
  console.log("Promotions count:", await Promotion.countDocuments());
  console.log("SiteContent count:", await SiteContent.countDocuments());
  await disconnectDb();
}

main().catch(console.error);
