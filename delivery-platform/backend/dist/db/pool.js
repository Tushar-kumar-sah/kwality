"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.pingPostgres = pingPostgres;
const pg_1 = require("pg");
const env_1 = require("../config/env");
exports.pool = new pg_1.Pool({
    connectionString: env_1.env.databaseUrl,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
});
exports.pool.on("error", (err) => {
    console.error("[PG] Unexpected idle client error:", err.message);
});
async function pingPostgres() {
    try {
        await exports.pool.query("SELECT 1");
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=pool.js.map