import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./Config/db.js";
import userRoutes from "./routes/userRoutes.js";
import qrFormRoutes from "./routes/qrFormRoutes.js";
import User from "./models/userModel.js";
import QRForm from "./models/qrFormModel.js";

dotenv.config();

// Connect to SQLite database (synchronous)
connectDB();

// Initialize database tables
User.initTable();
QRForm.initTable();

// Create default admin user if it doesn't exist
const createDefaultAdmin = async () => {
  try {
    const adminEmail = "adminsdk@gmail.com";
    const existingAdmin = await User.findOne({ email: adminEmail });
    
    if (!existingAdmin) {
      const adminUser = new User({
        email: adminEmail,
        password: "123456",
        name: "Admin"
      });
      await adminUser.save();
      console.log("✅ Default admin user created successfully");
    } else {
      console.log("ℹ️  Admin user already exists");
    }
  } catch (error) {
    console.error("❌ Error creating admin user:", error.message);
  }
};

const app = express();
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/users", userRoutes);
app.use("/api/qr-forms", qrFormRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  // Create default admin user after server starts
  await createDefaultAdmin();
});
