"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const pool_1 = require("../db/pool");
async function runMigration() {
    const sqlPath = path_1.default.resolve(__dirname, "../../migrations/001_init.sql");
    const sql = fs_1.default.readFileSync(sqlPath, "utf8");
    console.log(`[Migrate] Applying ${sqlPath}...`);
    await pool_1.pool.query(sql);
    console.log("[Migrate] Schema applied successfully.");
    await pool_1.pool.end();
}
runMigration().catch((err) => {
    console.error("[Migrate] Failed:", err);
    process.exit(1);
});
//# sourceMappingURL=runMigration.js.map