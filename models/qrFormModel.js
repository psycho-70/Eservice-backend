import { getDB } from "../Config/db.js";

// Initialize qrforms table
const initQRFormsTable = () => {
  const db = getDB();
  
  db.exec(`
    CREATE TABLE IF NOT EXISTS qrforms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referenceNumber TEXT NOT NULL UNIQUE,
      passportNumber TEXT NOT NULL,
      facility700 TEXT NOT NULL,
      facilityName TEXT DEFAULT '',
      roomName TEXT DEFAULT '',
      requestNumber TEXT DEFAULT '',
      applicantName TEXT DEFAULT '',
      requestType TEXT DEFAULT '',
      creationDate TEXT DEFAULT '',
      requestAmount TEXT DEFAULT '',
      expiryDate TEXT DEFAULT '',
      recordNumber TEXT DEFAULT '',
      requestStatus TEXT DEFAULT '',
      tradeRegister TEXT DEFAULT '',
      pdfFileFilename TEXT,
      pdfFileOriginalName TEXT,
      pdfFilePath TEXT,
      pdfFileSize INTEGER,
      qrCodeUrl TEXT DEFAULT '',
      isInitialFormComplete INTEGER DEFAULT 0,
      isVerificationComplete INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Create indexes for faster searches
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_qrforms_referenceNumber ON qrforms(referenceNumber)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_qrforms_passportNumber ON qrforms(passportNumber)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_qrforms_createdAt ON qrforms(createdAt DESC)
  `);
};

// Initialize table on import
let tableInitialized = false;
const ensureTableInitialized = () => {
  if (!tableInitialized) {
    try {
      initQRFormsTable();
      tableInitialized = true;
    } catch (error) {
      // Database might not be connected yet, will be initialized later
    }
  }
};

// QRForm model class
class QRForm {
  constructor(data = {}) {
    this.id = data.id;
    this.referenceNumber = data.referenceNumber;
    this.passportNumber = data.passportNumber;
    this.facility700 = data.facility700;
    this.facilityName = data.facilityName || "";
    this.roomName = data.roomName || "";
    this.requestNumber = data.requestNumber || "";
    this.applicantName = data.applicantName || "";
    this.requestType = data.requestType || "";
    this.creationDate = data.creationDate || "";
    this.requestAmount = data.requestAmount || "";
    this.expiryDate = data.expiryDate || "";
    this.recordNumber = data.recordNumber || "";
    this.requestStatus = data.requestStatus || "";
    this.tradeRegister = data.tradeRegister || "";
    
    // Handle pdfFile object
    if (data.pdfFile) {
      this.pdfFile = {
        filename: data.pdfFile.filename || data.pdfFileFilename,
        originalName: data.pdfFile.originalName || data.pdfFileOriginalName,
        path: data.pdfFile.path || data.pdfFilePath,
        size: data.pdfFile.size || data.pdfFileSize,
      };
    } else if (data.pdfFileFilename) {
      this.pdfFile = {
        filename: data.pdfFileFilename,
        originalName: data.pdfFileOriginalName,
        path: data.pdfFilePath,
        size: data.pdfFileSize,
      };
    } else {
      this.pdfFile = null;
    }
    
    this.qrCodeUrl = data.qrCodeUrl || "";
    this.isInitialFormComplete = data.isInitialFormComplete ? 1 : (data.isInitialFormComplete === false ? 0 : (data.isInitialFormComplete || 0));
    this.isVerificationComplete = data.isVerificationComplete ? 1 : (data.isVerificationComplete === false ? 0 : (data.isVerificationComplete || 0));
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  // Save form to database
  async save() {
    ensureTableInitialized();
    const db = getDB();
    
    // Ensure boolean fields are integers
    const isInitialFormComplete = typeof this.isInitialFormComplete === 'boolean' 
      ? (this.isInitialFormComplete ? 1 : 0) 
      : (this.isInitialFormComplete || 0);
    const isVerificationComplete = typeof this.isVerificationComplete === 'boolean'
      ? (this.isVerificationComplete ? 1 : 0)
      : (this.isVerificationComplete || 0);
    
    if (this.id) {
      // Update existing form
      const stmt = db.prepare(`
        UPDATE qrforms 
        SET 
          referenceNumber = ?, passportNumber = ?, facility700 = ?,
          facilityName = ?, roomName = ?, requestNumber = ?,
          applicantName = ?, requestType = ?, creationDate = ?,
          requestAmount = ?, expiryDate = ?, recordNumber = ?,
          requestStatus = ?, tradeRegister = ?,
          pdfFileFilename = ?, pdfFileOriginalName = ?, pdfFilePath = ?, pdfFileSize = ?,
          qrCodeUrl = ?, isInitialFormComplete = ?, isVerificationComplete = ?,
          updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      
      stmt.run(
        String(this.referenceNumber || ''),
        String(this.passportNumber || ''),
        String(this.facility700 || ''),
        String(this.facilityName || ''),
        String(this.roomName || ''),
        String(this.requestNumber || ''),
        String(this.applicantName || ''),
        String(this.requestType || ''),
        String(this.creationDate || ''),
        String(this.requestAmount || ''),
        String(this.expiryDate || ''),
        String(this.recordNumber || ''),
        String(this.requestStatus || ''),
        String(this.tradeRegister || ''),
        this.pdfFile?.filename ? String(this.pdfFile.filename) : null,
        this.pdfFile?.originalName ? String(this.pdfFile.originalName) : null,
        this.pdfFile?.path ? String(this.pdfFile.path) : null,
        this.pdfFile?.size ? Number(this.pdfFile.size) : null,
        String(this.qrCodeUrl || ''),
        Number(isInitialFormComplete),
        Number(isVerificationComplete),
        Number(this.id)
      );
      // Update instance properties to match saved values
      this.isInitialFormComplete = isInitialFormComplete;
      this.isVerificationComplete = isVerificationComplete;
      this.updatedAt = new Date().toISOString();
    } else {
      // Insert new form
      const stmt = db.prepare(`
        INSERT INTO qrforms (
          referenceNumber, passportNumber, facility700,
          facilityName, roomName, requestNumber,
          applicantName, requestType, creationDate,
          requestAmount, expiryDate, recordNumber,
          requestStatus, tradeRegister,
          pdfFileFilename, pdfFileOriginalName, pdfFilePath, pdfFileSize,
          qrCodeUrl, isInitialFormComplete, isVerificationComplete
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const result = stmt.run(
        String(this.referenceNumber || ''),
        String(this.passportNumber || ''),
        String(this.facility700 || ''),
        String(this.facilityName || ''),
        String(this.roomName || ''),
        String(this.requestNumber || ''),
        String(this.applicantName || ''),
        String(this.requestType || ''),
        String(this.creationDate || ''),
        String(this.requestAmount || ''),
        String(this.expiryDate || ''),
        String(this.recordNumber || ''),
        String(this.requestStatus || ''),
        String(this.tradeRegister || ''),
        this.pdfFile?.filename ? String(this.pdfFile.filename) : null,
        this.pdfFile?.originalName ? String(this.pdfFile.originalName) : null,
        this.pdfFile?.path ? String(this.pdfFile.path) : null,
        this.pdfFile?.size ? Number(this.pdfFile.size) : null,
        String(this.qrCodeUrl || ''),
        Number(isInitialFormComplete),
        Number(isVerificationComplete)
      );
      
      this.id = result.lastInsertRowid;
      // Update instance properties to match saved values
      this.isInitialFormComplete = isInitialFormComplete;
      this.isVerificationComplete = isVerificationComplete;
      
      // Get created timestamp
      const row = db.prepare("SELECT createdAt, updatedAt FROM qrforms WHERE id = ?").get(this.id);
      this.createdAt = row.createdAt;
      this.updatedAt = row.updatedAt;
    }
    
    return this;
  }

  // Find form by ID
  static findById(id) {
    ensureTableInitialized();
    const db = getDB();
    const stmt = db.prepare("SELECT * FROM qrforms WHERE id = ?");
    const row = stmt.get(id);
    return row ? new QRForm(row) : null;
  }

  // Find one form
  static findOne(conditions) {
    ensureTableInitialized();
    const db = getDB();
    
    if (conditions.referenceNumber) {
      const stmt = db.prepare("SELECT * FROM qrforms WHERE referenceNumber = ?");
      const row = stmt.get(conditions.referenceNumber);
      return row ? new QRForm(row) : null;
    }
    
    if (conditions.id || conditions._id) {
      const id = conditions.id || conditions._id;
      return QRForm.findById(id);
    }
    
    return null;
  }

  // Find multiple forms with query, sorting, pagination
  static find(query = {}) {
    ensureTableInitialized();
    const db = getDB();
    
    let sql = "SELECT * FROM qrforms";
    const params = [];
    
    // Handle search query
    if (query.$or) {
      const conditions = [];
      query.$or.forEach(condition => {
        if (condition.referenceNumber?.$regex) {
          conditions.push("referenceNumber LIKE ?");
          params.push(`%${condition.referenceNumber.$regex}%`);
        }
        if (condition.passportNumber?.$regex) {
          conditions.push("passportNumber LIKE ?");
          params.push(`%${condition.passportNumber.$regex}%`);
        }
        if (condition.facility700?.$regex) {
          conditions.push("facility700 LIKE ?");
          params.push(`%${condition.facility700.$regex}%`);
        }
        if (condition.applicantName?.$regex) {
          conditions.push("applicantName LIKE ?");
          params.push(`%${condition.applicantName.$regex}%`);
        }
      });
      
      if (conditions.length > 0) {
        sql += " WHERE " + conditions.join(" OR ");
      }
    }
    
    // Always sort by createdAt DESC
    sql += " ORDER BY createdAt DESC";
    
    const stmt = db.prepare(sql);
    const rows = stmt.all(...params);
    return rows.map(row => new QRForm(row));
  }

  // Count documents
  static countDocuments(query = {}) {
    ensureTableInitialized();
    const db = getDB();
    
    let sql = "SELECT COUNT(*) as count FROM qrforms";
    const params = [];
    
    // Handle search query
    if (query.$or) {
      const conditions = [];
      query.$or.forEach(condition => {
        if (condition.referenceNumber?.$regex) {
          conditions.push("referenceNumber LIKE ?");
          params.push(`%${condition.referenceNumber.$regex}%`);
        }
        if (condition.passportNumber?.$regex) {
          conditions.push("passportNumber LIKE ?");
          params.push(`%${condition.passportNumber.$regex}%`);
        }
        if (condition.facility700?.$regex) {
          conditions.push("facility700 LIKE ?");
          params.push(`%${condition.facility700.$regex}%`);
        }
        if (condition.applicantName?.$regex) {
          conditions.push("applicantName LIKE ?");
          params.push(`%${condition.applicantName.$regex}%`);
        }
      });
      
      if (conditions.length > 0) {
        sql += " WHERE " + conditions.join(" OR ");
      }
    }
    
    const stmt = db.prepare(sql);
    const result = stmt.get(...params);
    return result.count;
  }

  // Find by ID and update
  static async findByIdAndUpdate(id, updateData, options = {}) {
    ensureTableInitialized();
    
    const form = QRForm.findById(id);
    if (!form) {
      return null;
    }
    
    // Update form properties
    Object.keys(updateData).forEach(key => {
      if (key === "pdfFile" && typeof updateData[key] === "object") {
        form.pdfFile = updateData[key];
      } else if (key === "isInitialFormComplete" || key === "isVerificationComplete") {
        // Convert boolean to integer (0 or 1)
        form[key] = updateData[key] === true ? 1 : (updateData[key] === false ? 0 : form[key]);
      } else if (key !== "id" && key !== "_id") {
        form[key] = updateData[key];
      }
    });
    
    await form.save();
    
    return options.new !== false ? form : null;
  }

  // Find by ID and delete
  static findByIdAndDelete(id) {
    ensureTableInitialized();
    const db = getDB();
    const stmt = db.prepare("DELETE FROM qrforms WHERE id = ?");
    stmt.run(id);
    return { deletedCount: 1 };
  }

  // Convert to JSON (for compatibility with Mongoose)
  toJSON() {
    return {
      id: this.id,
      _id: this.id, // For compatibility
      referenceNumber: this.referenceNumber,
      passportNumber: this.passportNumber,
      facility700: this.facility700,
      facilityName: this.facilityName,
      roomName: this.roomName,
      requestNumber: this.requestNumber,
      applicantName: this.applicantName,
      requestType: this.requestType,
      creationDate: this.creationDate,
      requestAmount: this.requestAmount,
      expiryDate: this.expiryDate,
      recordNumber: this.recordNumber,
      requestStatus: this.requestStatus,
      tradeRegister: this.tradeRegister,
      pdfFile: this.pdfFile,
      qrCodeUrl: this.qrCodeUrl,
      isInitialFormComplete: this.isInitialFormComplete === 1,
      isVerificationComplete: this.isVerificationComplete === 1,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

// Export initialization function
QRForm.initTable = initQRFormsTable;

export default QRForm;