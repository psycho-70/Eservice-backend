import { getDB } from "../Config/db.js";
import bcrypt from "bcryptjs";

// Initialize users table
const initUsersTable = () => {
  const db = getDB();
  
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Create index on email for faster lookups
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
  `);
};

// Initialize table on import
let tableInitialized = false;
const ensureTableInitialized = () => {
  if (!tableInitialized) {
    try {
      initUsersTable();
      tableInitialized = true;
    } catch (error) {
      // Database might not be connected yet, will be initialized later
    }
  }
};

// User model class
class User {
  constructor(data) {
    this.id = data.id;
    this.name = data.name || null;
    this.email = data.email;
    this.password = data.password;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  // Hash password before saving
  static async hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  // Compare password
  async comparePassword(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
  }

  // Save user to database
  async save() {
    ensureTableInitialized();
    const db = getDB();
    
    // Only hash password if it's not already hashed (bcrypt hashes start with $2)
    let passwordToSave = this.password;
    if (this.password && !this.password.startsWith('$2')) {
      passwordToSave = await User.hashPassword(this.password);
    }
    
    if (this.id) {
      // Update existing user
      const stmt = db.prepare(`
        UPDATE users 
        SET name = ?, email = ?, password = ?, updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      stmt.run(this.name, this.email, passwordToSave, this.id);
      this.password = passwordToSave; // Update instance password
      this.updatedAt = new Date().toISOString();
    } else {
      // Insert new user
      const stmt = db.prepare(`
        INSERT INTO users (name, email, password)
        VALUES (?, ?, ?)
      `);
      const result = stmt.run(this.name, this.email, passwordToSave);
      this.id = result.lastInsertRowid;
      this.password = passwordToSave; // Update instance password
      
      // Get created timestamp
      const row = db.prepare("SELECT createdAt, updatedAt FROM users WHERE id = ?").get(this.id);
      this.createdAt = row.createdAt;
      this.updatedAt = row.updatedAt;
    }
    
    return this;
  }

  // Find user by email
  static findOne(conditions) {
    ensureTableInitialized();
    const db = getDB();
    
    if (conditions.email) {
      const stmt = db.prepare("SELECT * FROM users WHERE email = ?");
      const row = stmt.get(conditions.email);
      return row ? new User(row) : null;
    }
    
    if (conditions.id || conditions._id) {
      const id = conditions.id || conditions._id;
      const stmt = db.prepare("SELECT * FROM users WHERE id = ?");
      const row = stmt.get(id);
      return row ? new User(row) : null;
    }
    
    return null;
  }

  // Find user by ID
  static findById(id) {
    return User.findOne({ id });
  }

  // Convert to JSON (for compatibility with Mongoose)
  toJSON() {
    return {
      id: this.id,
      _id: this.id, // For compatibility
      name: this.name,
      email: this.email,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

// Export initialization function
User.initTable = initUsersTable;

export default User;