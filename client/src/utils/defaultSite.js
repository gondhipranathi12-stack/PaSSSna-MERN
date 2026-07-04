export const defaultSiteContent = {
  hero: {
    titleTop: "Sri Lankan Soul.",
    titleAccent: "International Finish.",
    subtitle: "Crafted with island spice, plated with modern elegance. Discover dishes that feel like home and taste like a celebration.",
    leftImage: { url: "/home-special-platter.jpg", alt: "PaSSSna chef special platter" },
    rightImage: { url: "/home-beef-burger.jpg", alt: "PaSSSna burger special" },
    topLeftImage: { url: "/home-grilled-salmon.jpg", alt: "PaSSSna plated special" },
    topRightImage: { url: "/home-orange-juice.jpg", alt: "PaSSSna fresh drink" }
  },
  promiseCards: [
    { icon: "truck", title: "Fast Delivery", text: "Hot and fresh meals delivered to your doorstep within 45 minutes." },
    { icon: "shield", title: "Premium Quality", text: "Fresh ingredients and authentic recipes prepared by expert chefs." },
    { icon: "user", title: "Customer First", text: "Your satisfaction is our priority with exceptional service." }
  ],
  homeOffer: {
    label: "Offer",
    title: "PaSSSna Feast Deal",
    text: "Build a family meal with burgers, fries, drinks and Lankan bites, then use the offers below at checkout.",
    ctaLabel: "Order the deal",
    ctaHref: "/menu",
    image: { url: "/home-beef-burger.jpg", alt: "PaSSSna offer meal" }
  },
  homeSelections: {
    spotlightItemId: "",
    collectionItemIds: [],
    galleryItemIds: []
  },
  footer: {
    about: "Experience culinary excellence with authentic flavors and exceptional service.",
    address: "",
    phone: "",
    email: "",
    reservationPhone: "",
    hours: [
      { label: "Monday - Thursday", value: "11 AM - 10 PM" },
      { label: "Friday - Saturday", value: "11 AM - 11 PM" },
      { label: "Sunday", value: "12 PM - 9 PM" }
    ],
    socials: [
      { label: "f", url: "" },
      { label: "ig", url: "" },
      { label: "x", url: "" },
      { label: "yt", url: "" }
    ]
  },
  faqs: [
    { q: "Can I book a table online?", a: "Yes. Use the reservation flow and pick a time slot." },
    { q: "Do you support delivery and takeaway?", a: "Yes. Checkout supports delivery, takeaway, and dining." },
    { q: "Can I customize meals?", a: "Yes. Dining has a custom meal builder with base, protein, vegetables, and add-ons." }
  ],
  loyaltyRules: {
    pointsPerRupee: 0.05,
    pointsToRupeeRatio: 100,
    minimumRedemptionPoints: 500,
    defaultRewards: [
      { name: "LKR 250 Discount", description: "Use on any checkout order.", pointsCost: 500, type: "discount_amount", value: 250 },
      { name: "10% Loyalty Discount", description: "Percentage discount reward for your next meal.", pointsCost: 900, type: "discount_percent", value: 10 },
      { name: "Free Dessert Counter Treat", description: "Show this code to staff and claim a dessert reward.", pointsCost: 1200, type: "free_item", value: 1 }
    ]
  }
};
