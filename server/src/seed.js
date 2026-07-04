import bcrypt from "bcryptjs";
import { env } from "./config.js";
import logger from "./logger.js";
import { connectDb, disconnectDb } from "./db.js";
import {
  Category,
  ContactMessage,
  CustomIngredient,
  Inventory,
  LoyaltyReward,
  MediaAsset,
  MenuItem,
  Promotion,
  Reservation,
  Review,
  SiteContent,
  Staff,
  Table,
  User,
  Order,
  DiningSession,
  Notification
} from "./models.js";
import { makeOrderNumber, makeReservationNumber, restaurantDate, slugify } from "./utils.js";
import { defaultSiteContent } from "./routes/helpers.js";

const starterImages = {
  appetizer: "/home-special-platter.jpg",
  main: "/home-beef-burger.jpg",
  special: "/home-grilled-salmon.jpg",
  dessert: "/home-special-platter.jpg",
  drink: "/home-orange-juice.jpg",
  food: "/home-beef-burger.jpg"
};

const imageFor = (name, category = "food") => ({
  url: starterImages[category] || starterImages.food,
  publicId: `seed/${slugify(name)}`,
  alt: name
});

const categories = [
  ["Appetizers", "appetizer", "Crispy bites, Lankan starters and share plates", "pepper-hot"],
  ["Main Course", "main", "Rice, curry, kottu, pasta, grills and signatures", "utensils"],
  ["Desserts", "dessert", "Sweet PaSSSna finishes", "ice-cream"],
  ["Beverages", "drink", "Fresh juices, Ceylon tea, coolers and shakes", "glass-water"],
  ["Specials", "special", "Chef specials and limited deals", "crown"]
];

const menuSeed = [
  ["Fish Cutlet", "Crispy fish and potato cutlets with chili sauce.", 450, "appetizer", "non_vegetarian"],
  ["Isso Vadai", "Prawn fritters with curry leaves and green chili.", 520, "appetizer", "non_vegetarian"],
  ["Pol Roti Trio", "Coconut roti with lunu miris and seeni sambol.", 450, "appetizer", "vegetarian"],
  ["Hot Butter Cuttlefish", "Crispy cuttlefish tossed in hot butter sauce.", 900, "appetizer", "non_vegetarian"],
  ["Cheese Kottu Bites", "Bite-sized roti with cheese and spice.", 580, "appetizer", "vegetarian"],
  ["Rice & Curry - Chicken", "Steamed rice with chicken curry and three veggie sides.", 1250, "main", "non_vegetarian"],
  ["Rice & Curry - Vegetable", "Rice with dhal, jackfruit and seasonal vegetable curries.", 980, "main", "vegan"],
  ["Lamprais", "Banana leaf wrapped rice with meat, egg and sambol.", 1750, "main", "non_vegetarian"],
  ["Chicken Biriyani", "Fragrant basmati with spiced chicken and raita.", 1650, "main", "non_vegetarian"],
  ["Seafood Fried Rice", "Wok fried rice with prawns, cuttlefish and fish.", 1650, "main", "non_vegetarian"],
  ["Chicken Kottu Roti", "Signature chopped roti with chicken and vegetables.", 1450, "main", "non_vegetarian"],
  ["Cheese Kottu Roti", "Creamy cheese kottu with vegetables.", 1400, "main", "vegetarian"],
  ["Jaffna Spicy Prawn Curry", "Northern style prawn curry with steamed rice.", 1750, "main", "non_vegetarian"],
  ["Crab Curry & Rice", "Rich Jaffna crab curry with rice and sambol.", 2200, "main", "non_vegetarian"],
  ["Black Pork Curry", "Slow cooked pork curry with roasted spices.", 1550, "main", "non_vegetarian"],
  ["Classic Beef Burger", "Juicy beef patty with cheese and house sauce.", 1500, "main", "non_vegetarian"],
  ["Margherita Pizza", "Classic pizza with mozzarella and basil.", 1800, "main", "vegetarian"],
  ["Chicken Alfredo Pasta", "Creamy pasta with grilled chicken.", 1650, "main", "non_vegetarian"],
  ["Grilled Salmon", "Salmon with herb butter and vegetables.", 2450, "special", "non_vegetarian"],
  ["Sri Lankan Seafood Platter", "Mixed seafood with rice and house sides.", 2300, "special", "non_vegetarian"],
  ["Watalappan", "Coconut custard pudding with jaggery and spices.", 520, "dessert", "vegetarian"],
  ["Kiri Pani", "Curd and kithul treacle.", 420, "dessert", "vegetarian"],
  ["Chocolate Biscuit Pudding", "Classic Lankan chocolate dessert.", 520, "dessert", "vegetarian"],
  ["Brownie Sundae", "Warm brownie, ice cream and chocolate sauce.", 720, "dessert", "vegetarian"],
  ["King Coconut", "Fresh thambili served chilled.", 380, "drink", "vegan"],
  ["Woodapple Juice", "Creamy woodapple juice with jaggery.", 420, "drink", "vegetarian"],
  ["Faluda", "Rose syrup, basil seeds, ice cream and jelly.", 650, "drink", "vegetarian"],
  ["Ceylon Iced Tea", "Brewed black tea with citrus.", 340, "drink", "vegan"],
  ["Mango Lassi", "Creamy yogurt mango lassi.", 520, "drink", "vegetarian"],
  ["Passion Fruit Mojito", "Passion fruit mojito with mint.", 580, "drink", "vegan"]
];

export async function seed() {
  await connectDb();
  await Promise.all([
    User.deleteMany({}),
    MediaAsset.deleteMany({}),
    SiteContent.deleteMany({}),
    Category.deleteMany({}),
    MenuItem.deleteMany({}),
    Table.deleteMany({}),
    Inventory.deleteMany({}),
    Staff.deleteMany({}),
    Promotion.deleteMany({}),
    Review.deleteMany({}),
    CustomIngredient.deleteMany({}),
    LoyaltyReward.deleteMany({}),
    ContactMessage.deleteMany({}),
    Reservation.deleteMany({}),
    Order.deleteMany({}),
    DiningSession.deleteMany({}),
    Notification.deleteMany({})
  ]);

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  const admin = await User.create({
    name: "PaSSSna Admin",
    email: env.adminEmail,
    passwordHash,
    role: "admin",
    phone: "+94 77 000 0000",
    address: "PaSSSna HQ",
    emailVerifiedAt: new Date()
  });

  const defaultPasswordHash = await bcrypt.hash("password123", 10);
  let customers = [];
  if (true) {
    const demoCustomerHash = await bcrypt.hash(env.adminPassword, 10);
    customers = await User.insertMany([
      {
        name: "Anush",
        email: "customer@gmail.com",
        passwordHash: demoCustomerHash,
        role: "customer",
        phone: "0778699004",
        address: "10, Colombo",
        loyaltyPoints: 1200,
        emailVerifiedAt: new Date()
      },
      ...["Kasun Perera", "Chamika Bandara", "Nimali Silva", "Dilshan Jayasuriya", "Shenali Fernando", "Kavindu Lakshan", "Dinuka Malshan"].map((name, idx) => ({
        name,
        email: `${slugify(name)}@gmail.com`,
        passwordHash: defaultPasswordHash,
        role: "customer",
        phone: `+94 77 ${111 + idx} 223${idx}`,
        address: ["45/B, High Level Rd, Nugegoda", "12, Dalada Veediya, Kandy", "88, Rosmead Place, Colombo 07", "102, Galle Road, Dehiwala", "5, Hotel Rd, Mt Lavinia", "14, Kottawa Rd, Maharagama", "9, Parliament Rd, Rajagiriya"][idx],
        loyaltyPoints: 600 + idx * 250
      }))
    ]);
  }

  await Category.insertMany(
    categories.map(([name, slug, description, icon], index) => ({
      name,
      slug,
      description,
      icon,
      sortOrder: index + 1
    }))
  );

  await SiteContent.create({
    key: "main",
    content: defaultSiteContent
  });

  const menuItems = await MenuItem.insertMany(
    menuSeed.map(([name, description, basePrice, category, foodType], index) => ({
      name,
      slug: slugify(name),
      description,
      shortDescription: description,
      basePrice,
      category,
      foodType,
      preparationTime: 12 + (index % 4) * 5,
      isFastMoving: index % 5 === 0,
      isRecommended: index % 4 === 0,
      isCustomizable: ["main", "drink"].includes(category),
      image: imageFor(name, category),
      flavors:
        category === "drink"
          ? [
              { name: "Classic", price: 0, color: "#DC2626" },
              { name: "Mint Splash", price: 50, color: "#10B981" },
              { name: "Lime Twist", price: 60, color: "#22C55E" }
            ]
          : [
              { name: "Mild", price: 0, color: "#FBBF24" },
              { name: "Spicy", price: 80, color: "#DC2626" }
            ],
      sizes: [
        { name: "Regular", price: basePrice, priceModifier: 0 },
        { name: "Large", price: Math.round(basePrice * 1.35), priceModifier: Math.round(basePrice * 0.35) }
      ],
      extraToppings: [
        { name: "Cheese", price: 180 },
        { name: "Extra Sambol", price: 120 }
      ],
      ingredients: ["house spice", "fresh herbs"],
      allergens: category === "drink" ? [] : ["may contain gluten"],
      offerPrice: index % 7 === 0 ? Math.round(basePrice * 0.85) : undefined,
      offerValidUntil: index % 7 === 0 ? new Date(Date.now() + 14 * 86400000) : undefined,
      sortOrder: index + 1,
      totalOrders: 10 + index * 3
    }))
  );

  await Table.insertMany(
    Array.from({ length: 14 }, (_, index) => ({
      tableNumber: index + 1,
      capacity: index % 4 === 0 ? 6 : index % 3 === 0 ? 4 : 2,
      type: index > 10 ? "outdoor" : "indoor",
      location: index > 10 ? "Garden Terrace" : "Main Hall",
      floor: "Main",
      position: { x: 80 + (index % 5) * 120, y: 80 + Math.floor(index / 5) * 120 }
    }))
  );

  const inventoryItems = await Inventory.insertMany([
    ["Basmati Rice", "grains", 80, 20, "kg", 550],
    ["Chicken", "meat", 45, 12, "kg", 1250],
    ["Prawns", "seafood", 18, 8, "kg", 2800],
    ["Coconut Milk", "pantry", 55, 20, "l", 420],
    ["Ceylon Tea", "beverage", 20, 5, "kg", 1800],
    ["Cheese", "dairy", 12, 5, "kg", 2200],
    ["Vegetables", "produce", 70, 25, "kg", 360],
    ["Spice Mix", "pantry", 14, 6, "kg", 1600]
  ].map(([name, category, currentQuantity, minimumQuantity, unit, costPerUnit]) => ({
    name,
    category,
    currentQuantity,
    minimumQuantity,
    maxStock: currentQuantity * 2,
    unit,
    costPerUnit,
    supplierName: "PaSSSna Suppliers",
    supplierContact: "+94 11 222 3333",
    status: currentQuantity <= minimumQuantity ? "low_stock" : "in_stock"
  })));
  const inventoryByName = new Map(inventoryItems.map((item) => [item.name, item]));
  await MenuItem.updateOne(
    { _id: menuItems[20]._id },
    {
      $set: {
        inventoryRecipe: [
          { inventory: inventoryByName.get("Coconut Milk")?._id, name: "Coconut Milk", quantity: 0.08, unit: "l" },
          { inventory: inventoryByName.get("Spice Mix")?._id, name: "Spice Mix", quantity: 0.02, unit: "kg" }
        ].filter((entry) => entry.inventory)
      }
    }
  );

  const staffUsers = await User.insertMany(
    ["Nimal Chef", "Asha Manager", "Kamal Waiter", "Suren Cashier"].map((name, index) => ({
      name,
      email: `${slugify(name)}@passsna.local`,
      passwordHash: defaultPasswordHash,
      role: "staff",
      phone: "+94 77 222 1000",
      emailVerifiedAt: new Date(),
      isActive: true,
      loyaltyPoints: 0,
      address: "Staff Quarters"
    }))
  );

  await Staff.insertMany(
    staffUsers.map((user, index) => ({
      user: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: ["chef", "manager", "waiter", "cashier"][index],
      department: ["Kitchen", "Operations", "Service", "Finance"][index],
      hourlyRate: [900, 1200, 650, 750][index],
      hireDate: new Date(Date.now() - (index + 30) * 86400000),
      status: "active"
    }))
  );

  await Promotion.insertMany([
    {
      promoCode: "PASSION10",
      name: "Taste the Passion",
      description: "10% off your next order.",
      type: "percentage",
      discountValue: 10,
      minimumOrderAmount: 1000,
      maximumUses: 500,
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(Date.now() + 30 * 86400000)
    },
    {
      promoCode: "LKR500",
      name: "Family Dinner Saver",
      description: "LKR 500 off large orders.",
      type: "fixed",
      discountValue: 500,
      minimumOrderAmount: 3500,
      maximumUses: 200,
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(Date.now() + 20 * 86400000)
    },
    {
      promoCode: "WEEKEND25",
      name: "Weekend Chef Special",
      description: "25% off qualifying weekend orders.",
      type: "percentage",
      discountValue: 25,
      minimumOrderAmount: 2000,
      maximumUses: 150,
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(Date.now() + 18 * 86400000)
    }
  ]);

  await CustomIngredient.insertMany([
    ["Steamed Rice", "base", 350],
    ["Noodles", "base", 420],
    ["Chicken", "protein", 550],
    ["Prawns", "protein", 850],
    ["Mixed Vegetables", "vegetable", 260],
    ["Mushrooms", "vegetable", 280],
    ["Cheese", "addon", 220],
    ["Extra Gravy", "addon", 160]
  ].map(([name, type, price]) => ({ name, type, price, image: imageFor(name, type) })));

  await LoyaltyReward.insertMany([
    { name: "LKR 250 Discount", description: "Use on any order.", pointsCost: 500, type: "discount_amount", value: 250 },
    { name: "10% Loyalty Discount", description: "Percentage discount reward.", pointsCost: 900, type: "discount_percent", value: 10 },
    { name: "Free Dessert", description: "Redeem a dessert on your next order.", pointsCost: 1200, type: "free_item", value: 1, menuItem: menuItems[20]._id }
  ]);

  if (customers.length > 0) {
    await Review.insertMany(
      customers.map((user, index) => ({
        user: user._id,
        menuItem: menuItems[index]._id,
        name: user.name,
        rating: 5 - (index % 2),
        comment: ["Patta kottu eka! Miris hodata thibba, ikmanata awa.", "Watalappan eka maru, colombo wala kaapu best ma eka.", "Packaging harima lassanai, beef burger eka juicy.", "Rice & curry eka gedara kema wage supiriyata thibba.", "Bonne jathi tika fari fresh, staff ekath maru."][index % 5],
        isCustomerSubmitted: true,
        status: "approved"
      }))
    );
    const seededRatings = await Review.aggregate([
      { $match: { status: "approved", isCustomerSubmitted: true } },
      { $group: { _id: "$menuItem", averageRating: { $avg: "$rating" }, ratingCount: { $sum: 1 } } }
    ]);
    const ratingsByItem = new Map(seededRatings.map((rating) => [String(rating._id), rating]));
    await MenuItem.bulkWrite(menuItems.map((item) => {
      const rating = ratingsByItem.get(String(item._id));
      return {
        updateOne: {
          filter: { _id: item._id },
          update: { $set: { averageRating: Number((rating?.averageRating || 0).toFixed(2)), ratingCount: rating?.ratingCount || 0 } }
        }
      };
    }));

    await ContactMessage.insertMany([
      {
        name: "Kasun Perera",
        email: "kasun@gmail.com",
        phone: "+94 77 112 2334",
        subject: "Office party order",
        message: "Ape office eke party ekakata kottu 25k order karanna puluwanda? Discount ekak ganna barida?",
        preferredContactMethod: "phone"
      }
    ]);

    await Reservation.insertMany([
      {
        reservationNumber: makeReservationNumber(),
        user: customers[0]._id,
        customerName: customers[0].name,
        customerEmail: customers[0].email,
        customerPhone: customers[0].phone,
        reservationDate: restaurantDate(new Date(Date.now() + 86400000)),
        reservationTime: "19:00",
        numberOfPeople: 4,
        tableNumbers: [3],
        status: "confirmed",
        specialRequests: "Ganga pena patte table ekak danna"
      },
      {
        reservationNumber: makeReservationNumber(),
        user: customers[1]?._id || customers[0]._id,
        customerName: "Kasun Perera",
        customerEmail: "kasun@gmail.com",
        customerPhone: "+94 77 111 2230",
        reservationDate: restaurantDate(new Date(Date.now() + 2 * 86400000)),
        reservationTime: "20:30",
        numberOfPeople: 8,
        tableNumbers: [5, 6],
        status: "confirmed",
        specialRequests: "Birthday party ekak nisa cake thiyanna table ekak one"
      },
      {
        reservationNumber: makeReservationNumber(),
        user: customers[2]?._id || customers[0]._id,
        customerName: "Chamika Bandara",
        customerEmail: "chamika@gmail.com",
        customerPhone: "+94 77 111 2231",
        reservationDate: restaurantDate(new Date(Date.now() + 3 * 86400000)),
        reservationTime: "13:00",
        numberOfPeople: 2,
        tableNumbers: [1],
        status: "pending",
        specialRequests: "Quiet corner table for anniversary lunch"
      }
    ]);

    const tableSessions = await DiningSession.insertMany([
      {
        tableNumber: 2,
        sessionCode: "DIN-TBL02",
        status: "active",
        startedAt: new Date(Date.now() - 3600000),
        expiresAt: new Date(Date.now() + 10800000),
        totalAmount: 3740,
        cart: [
          { menuItem: menuItems[10]?._id, name: "Chicken Kottu Roti", quantity: 2, price: 1450, subtotal: 2900 },
          { menuItem: menuItems[26]?._id, name: "Woodapple Juice", quantity: 2, price: 420, subtotal: 840 }
        ]
      },
      {
        tableNumber: 7,
        sessionCode: "DIN-TBL07",
        status: "payment_pending",
        startedAt: new Date(Date.now() - 7200000),
        expiresAt: new Date(Date.now() + 7200000),
        totalAmount: 4260,
        cart: [
          { menuItem: menuItems[8]?._id, name: "Lamprais", quantity: 2, price: 1750, subtotal: 3500 },
          { menuItem: menuItems[25]?._id, name: "King Coconut", quantity: 2, price: 380, subtotal: 760 }
        ]
      }
    ]);

    await Order.insertMany([
      {
        orderNumber: makeOrderNumber(),
        user: customers[0]._id,
        customerName: customers[0].name,
        customerPhone: customers[0].phone,
        customerEmail: customers[0].email,
        deliveryAddress: customers[0].address,
        orderType: "delivery",
        status: "delivered",
        paymentStatus: "paid",
        paymentMethod: "cash_on_delivery",
        items: [
          { menuItem: menuItems[10]?._id, name: "Chicken Kottu Roti", quantity: 2, price: 1450, subtotal: 2900 },
          { menuItem: menuItems[26]?._id, name: "Woodapple Juice", quantity: 2, price: 420, subtotal: 840 }
        ],
        totals: { subtotal: 3740, deliveryCharge: 350, total: 4090 },
        timeline: [{ status: "delivered", note: "Delivered on time", at: new Date(Date.now() - 3600000) }]
      },
      {
        orderNumber: makeOrderNumber(),
        user: customers[1]?._id || customers[0]._id,
        customerName: "Kasun Perera",
        customerPhone: "+94 77 111 2230",
        customerEmail: "kasun@gmail.com",
        deliveryAddress: "45/B, High Level Rd, Nugegoda",
        orderType: "delivery",
        status: "out_for_delivery",
        paymentStatus: "pending",
        paymentMethod: "cash_on_delivery",
        items: [
          { menuItem: menuItems[16]?._id, name: "Classic Beef Burger", quantity: 2, price: 1500, subtotal: 3000 },
          { menuItem: menuItems[27]?._id, name: "Faluda", quantity: 2, price: 650, subtotal: 1300 }
        ],
        totals: { subtotal: 4300, deliveryCharge: 400, total: 4700 },
        timeline: [{ status: "out_for_delivery", note: "Rider Ruwan dispatched", at: new Date() }]
      },
      {
        orderNumber: makeOrderNumber(),
        user: customers[2]?._id || customers[0]._id,
        customerName: "Chamika Bandara",
        customerPhone: "+94 77 111 2231",
        customerEmail: "chamika@gmail.com",
        deliveryAddress: "12, Dalada Veediya, Kandy",
        orderType: "takeaway",
        status: "preparing",
        paymentStatus: "paid",
        paymentMethod: "online",
        items: [
          { menuItem: menuItems[6]?._id, name: "Rice & Curry - Chicken", quantity: 4, price: 1250, subtotal: 5000 },
          { menuItem: menuItems[21]?._id, name: "Watalappan", quantity: 4, price: 520, subtotal: 2080 }
        ],
        totals: { subtotal: 7080, deliveryCharge: 0, total: 7080 },
        timeline: [{ status: "preparing", note: "Kitchen packing banana leaf meals", at: new Date() }]
      },
      {
        orderNumber: makeOrderNumber(),
        user: customers[3]?._id || customers[0]._id,
        customerName: "Nimali Silva",
        customerPhone: "+94 77 111 2232",
        customerEmail: "nimali@gmail.com",
        deliveryAddress: "88, Rosmead Place, Colombo 07",
        orderType: "delivery",
        status: "pending",
        paymentStatus: "paid",
        paymentMethod: "card",
        items: [
          { menuItem: menuItems[8]?._id, name: "Lamprais", quantity: 2, price: 1750, subtotal: 3500 },
          { menuItem: menuItems[25]?._id, name: "King Coconut", quantity: 2, price: 380, subtotal: 760 }
        ],
        totals: { subtotal: 4260, deliveryCharge: 300, total: 4560 },
        timeline: [{ status: "pending", note: "Order received online", at: new Date() }]
      },
      {
        orderNumber: makeOrderNumber(),
        user: customers[4]?._id || customers[0]._id,
        customerName: "Dilshan Jayasuriya",
        customerPhone: "+94 77 111 2233",
        customerEmail: "dilshan@gmail.com",
        deliveryAddress: "102, Galle Road, Dehiwala",
        orderType: "delivery",
        status: "delivered",
        paymentStatus: "paid",
        paymentMethod: "cash",
        items: [
          { menuItem: menuItems[15]?._id, name: "Black Pork Curry", quantity: 1, price: 1550, subtotal: 1550 },
          { menuItem: menuItems[1]?._id, name: "Fish Cutlet", quantity: 6, price: 450, subtotal: 2700 }
        ],
        totals: { subtotal: 4250, deliveryCharge: 350, total: 4600 },
        timeline: [{ status: "delivered", note: "Delivered safely", at: new Date(Date.now() - 86400000) }]
      },
      {
        orderNumber: makeOrderNumber(),
        orderType: "dine_in",
        tableNumber: 2,
        diningSession: tableSessions[0]._id,
        status: "served",
        paymentStatus: "pending",
        paymentMethod: "cash",
        customerName: "Table 2 Guest",
        items: tableSessions[0].cart,
        totals: { subtotal: 3740, total: 3740 }
      },
      {
        orderNumber: makeOrderNumber(),
        orderType: "dine_in",
        tableNumber: 7,
        diningSession: tableSessions[1]._id,
        status: "served",
        paymentStatus: "pending",
        paymentMethod: "card",
        customerName: "Table 7 Family Group",
        items: tableSessions[1].cart,
        totals: { subtotal: 4260, total: 4260 }
      }
    ]);

    await Notification.insertMany([
      {
        user: customers[0]._id,
        title: "Order Delivered! 🍔",
        message: "Oyage Chicken Kottu ha Woodapple Juice order eka rider Ruwan visin bara dila thaibe.",
        type: "order",
        priority: "high"
      },
      {
        user: customers[0]._id,
        title: "Table Reservation Confirmed 🪑",
        message: "Hetata Table 3 booking eka confirm wela thiyenawa. Welcome to PaSSSna!",
        type: "reservation",
        priority: "medium"
      },
      {
        user: admin._id,
        title: "Aluth Office Party Order ekak! 🎉",
        message: "Kasun Perera visin kottu 25ka loku party order ekak sadaha contact message ekak ewala thiyenawa.",
        type: "system",
        priority: "urgent"
      }
    ]);
  }

  logger.info("Seed complete");
}

if (process.argv[1]?.endsWith("seed.js")) {
  seed().then(() => disconnectDb()).catch(async (error) => {
    console.error(error);
    await disconnectDb();
    process.exit(1);
  });
}
