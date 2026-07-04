import mongoose from "mongoose";
import { Review, MenuItem, AuditLog } from "./src/models.js";
import { updateResource } from "./src/controllers/admin.js";

mongoose.connect("mongodb://localhost:27017/passsna").then(async () => {
    console.log("Connected to local DB");
    
    // Create dummy MenuItem
    const menuItem = await MenuItem.create({
        name: "Test item",
        slug: "test-item-1",
        basePrice: 100,
        category: "main_course"
    });

    // Create dummy Review
    const review = await Review.create({
        menuItem: menuItem._id,
        rating: 4,
        comment: "Great",
        status: "pending",
        isCustomerSubmitted: true
    });

    // Fake req and res
    const req = {
        params: { id: review._id.toString() },
        body: { status: "approved" },
        user: { _id: new mongoose.Types.ObjectId() },
        ip: "127.0.0.1",
        method: "PUT",
        originalUrl: "/api/admin/reviews"
    };
    
    const res = {
        status: (code) => {
            console.log("RES.STATUS called with", code);
            return res;
        },
        json: (data) => {
            console.log("RES.JSON called with", JSON.stringify(data, null, 2));
        }
    };

    global.io = { emit: () => {} };

    try {
        await updateResource(req, res, "reviews", Review);
    } catch (err) {
        console.error("ERROR CAUGHT in script:", err);
    }

    process.exit(0);
}).catch(console.error);
