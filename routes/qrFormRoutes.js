import express from "express";
import QRForm from "../models/qrFormModel.js";
import upload from "../middleware/upload.js";
import QRCode from "qrcode";
import path from "path";
import fs from "fs";
import { createCanvas, loadImage } from "canvas";
// import path from "path";
import { fileURLToPath } from 'url';

const router = express.Router();

// Generate QR Code

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Generate QR Code with Logo
const generateQRCode = async (data) => {
  try {
    // Create the URL that will be encoded in QR code
    const qrData = `${process.env.FRONTEND_URL}/${data.id || data._id}`;
    
    // First generate the QR code as a canvas
    const qrSize = 300;
    const canvas = createCanvas(qrSize, qrSize);
    
    // Generate QR code on canvas
    await QRCode.toCanvas(canvas, qrData, {
      width: qrSize,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
      errorCorrectionLevel: 'H' // High error correction to allow logo overlay
    });

    const ctx = canvas.getContext('2d');
    
    // Load your logo image
    // Place your logo in a 'public' or 'assets' folder
    const logoPath = path.join(__dirname, '../assets/logo.png'); // Update this path
    const logo = await loadImage(logoPath);
    
    // Reduced logo size by additional 15% (from 15% to about 12.75% of QR code size)
    const logoSize = qrSize * 0.15 * 0.85; // 15% reduced by another 15%
    const logoX = (qrSize - logoSize) / 2;
    const logoY = (qrSize - logoSize) / 2;
    
    // Optional: Add white background behind logo for better visibility
    const padding = 6; // Reduced padding to match smaller logo
    ctx.fillStyle = 'white';
    ctx.fillRect(
      logoX - padding, 
      logoY - padding, 
      logoSize + padding * 2, 
      logoSize + padding * 2
    );
    
    // Draw the logo
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    
    // Convert canvas to data URL
    const qrCodeUrl = canvas.toDataURL('image/png');
    
    return qrCodeUrl;
  } catch (error) {
    console.error("QR Code generation error:", error);
    return null;
  }
};


// 1. Create initial QR form (POST /api/qr-forms)
router.post("/", async (req, res) => {
  try {
    const { referenceNumber, passportNumber, facility700 } = req.body;

    if (!referenceNumber || !passportNumber || !facility700) {
      return res.status(400).json({ 
        message: "Reference number, passport number, and facility 700 are required" 
      });
    }

    // Check if reference number already exists
    const existingForm = await QRForm.findOne({ referenceNumber });
    if (existingForm) {
      return res.status(409).json({ 
        message: "Form with this reference number already exists" 
      });
    }

    const qrForm = new QRForm({
      referenceNumber,
      passportNumber,
      facility700,
      isInitialFormComplete: true,
    });

    await qrForm.save();

    // Generate QR code
    const qrCodeUrl = await generateQRCode(qrForm);
    if (qrCodeUrl) {
      qrForm.qrCodeUrl = qrCodeUrl;
      await qrForm.save();
    }

    res.status(201).json({
      message: "Initial QR form created successfully",
      form: qrForm,
      qrCodeUrl: qrCodeUrl,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 2. Get all QR forms (GET /api/qr-forms)
router.get("/", async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    
    const query = search 
      ? {
          $or: [
            { referenceNumber: { $regex: search, $options: "i" } },
            { passportNumber: { $regex: search, $options: "i" } },
            { facility700: { $regex: search, $options: "i" } },
            { applicantName: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    // Get all forms matching query (already sorted by createdAt DESC in model)
    const allForms = await QRForm.find(query);
    
    // Apply pagination manually
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const forms = allForms.slice(startIndex, endIndex);
    
    const total = await QRForm.countDocuments(query);

    res.json({
      forms,
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
      total,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 3. Get single QR form by ID (GET /api/qr-forms/:id)
router.get("/:id", async (req, res) => {
  try {
    const form = await QRForm.findById(req.params.id);
    
    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    res.json(form);
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 4. Update verification data (PUT /api/qr-forms/:id/verification)
router.put("/:id/verification", upload.single("pdfFile"), async (req, res) => {
  try {
    const formId = req.params.id;
    const updateData = req.body;

    // Handle PDF file upload
    if (req.file) {
      updateData.pdfFile = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        path: req.file.path,
        size: req.file.size,
      };
    }

    updateData.isVerificationComplete = true;

    const form = await QRForm.findByIdAndUpdate(
      formId,
      updateData,
      { new: true, runValidators: true }
    );

    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    res.json({
      message: "Verification data updated successfully",
      form,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});
// Search form by reference number
router.get("/search/:referenceNumber", async (req, res) => {
  try {
    const form = await QRForm.findOne({ referenceNumber: req.params.referenceNumber });
    if (!form) {
      return res.status(404).json({ message: "Document not found" });
    }
    res.json(form);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// 5. Update QR form (PUT /api/qr-forms/:id)
router.put("/:id", async (req, res) => {
  try {
    const form = await QRForm.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    res.json({
      message: "Form updated successfully",
      form,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 6. Delete QR form (DELETE /api/qr-forms/:id)
router.delete("/:id", async (req, res) => {
  try {
    const form = await QRForm.findById(req.params.id);
    
    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    // Delete PDF file if exists
    if (form.pdfFile && form.pdfFile.path) {
      const filePath = path.join(process.cwd(), form.pdfFile.path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await QRForm.findByIdAndDelete(req.params.id);

    res.json({ message: "Form deleted successfully" });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 7. Download PDF file (GET /api/qr-forms/:id/download)
router.get("/:id/download", async (req, res) => {
  try {
    const form = await QRForm.findById(req.params.id);
    
    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    if (!form.pdfFile || !form.pdfFile.path) {
      return res.status(404).json({ message: "No PDF file found" });
    }

    const filePath = path.join(process.cwd(), form.pdfFile.path);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "PDF file not found on server" });
    }

    res.download(filePath, form.pdfFile.originalName);
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

// 8. Generate new QR code (POST /api/qr-forms/:id/qr-code)
router.post("/:id/qr-code", async (req, res) => {
  try {
    const form = await QRForm.findById(req.params.id);
    
    if (!form) {
      return res.status(404).json({ message: "Form not found" });
    }

    const qrCodeUrl = await generateQRCode(form);
    
    if (!qrCodeUrl) {
      return res.status(500).json({ message: "Failed to generate QR code" });
    }

    form.qrCodeUrl = qrCodeUrl;
    await form.save();

    res.json({
      message: "QR code generated successfully",
      qrCodeUrl,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Server error", 
      error: error.message 
    });
  }
});

export default router;
