import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/userModel.js";

const router = express.Router();

// Helper to sign JWT with 2 days expiry
const signToken = (userId) => {
  const secret = process.env.JWT_SECRET || "dev_secret_change_me";
  return jwt.sign({ id: userId }, secret, { expiresIn: "2d" });
};

// Register
router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: "Email already in use" });
    }

    const user = new User({ email, password, name });
    await user.save();

    const token = signToken(user.id);
    return res.status(201).json({
      user: { id: user.id, email: user.email, name: user.name },
      token,
      expiresIn: "2d",
    });
  } catch (err) {
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = signToken(user.id);
    return res.json({
      user: { id: user.id, email: user.email, name: user.name },
      token,
      expiresIn: "2d",
    });
  } catch (err) {
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Change Password (using old password verification)
router.post("/change-password", async (req, res) => {
  try {
    const { email, oldPassword, newPassword } = req.body;
    
    console.log("Change password request received:", { email, oldPassword: !!oldPassword, newPassword: !!newPassword });
    
    if (!email || !oldPassword || !newPassword) {
      return res.status(400).json({ 
        message: "Email, old password and new password are required" 
      });
    }

    // Validate new password strength
    if (newPassword.length < 6) {
      return res.status(400).json({ 
        message: "New password must be at least 6 characters long" 
      });
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Verify old password
    const isOldPasswordValid = await user.comparePassword(oldPassword);
    if (!isOldPasswordValid) {
      return res.status(401).json({ message: "Old password is incorrect" });
    }

    // Check if new password is same as old password
    const isSamePassword = await user.comparePassword(newPassword);
    if (isSamePassword) {
      return res.status(400).json({ 
        message: "New password cannot be the same as old password" 
      });
    }

    // Update to new password
    user.password = newPassword;
    await user.save();

    console.log("Password changed successfully for user:", email);
    
    return res.json({ 
      message: "Password changed successfully",
      user: { id: user.id, email: user.email, name: user.name }
    });
    
  } catch (err) {
    console.error("Change password error:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

export default router;