// config/db.js
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let db = null;

const connectDB = () => {
  try {
    const dbPath = process.env.DB_PATH || path.join(__dirname, "../database.db");
    db = new Database(dbPath);
    
    // Enable foreign keys
    db.pragma("foreign_keys = ON");
    
    // Enable WAL mode for better concurrency
    db.pragma("journal_mode = WAL");
    
    console.log(`✅ SQLite Connected: ${dbPath}`);
    return db;
  } catch (error) {
    console.error(`❌ Error connecting to database: ${error.message}`);
    process.exit(1);
  }
};

const getDB = () => {
  if (!db) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return db;
};

export { connectDB, getDB };
export default connectDB;
