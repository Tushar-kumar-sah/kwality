"use strict";
// =============================================================================
// Hungarian Algorithm (Kuhn-Munkres) — Minimum-Cost Bipartite Matching
// O(n^3) exact solver supporting rectangular matrices (riders != orders).
// =============================================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.solveHungarian = solveHungarian;
/**
 * Solves minimum-cost assignment for any rectangular cost matrix `matrix[rows][cols]`.
 *
 * Rows represent riders; columns represent orders.
 * Entries >= `infeasibleThreshold` are treated as blocked and excluded from the final
 * returned assignments (so an infeasible match is never forced).
 */
function solveHungarian(matrix, options) {
    const numRows = matrix.length;
    const numCols = numRows > 0 ? matrix[0].length : 0;
    if (numRows === 0 || numCols === 0) {
        return {
            assignments: [],
            totalCost: 0,
            unassignedRows: Array.from({ length: numRows }, (_, i) => i),
            unassignedCols: Array.from({ length: numCols }, (_, j) => j),
        };
    }
    const dummyCost = options?.dummyCost ?? 50_000;
    const infeasibleThreshold = options?.infeasibleThreshold ?? 900_000;
    // Pad to square n x n where n = max(numRows, numCols)
    // Using 1-indexed array convention for the standard Kuhn-Munkres potentials.
    const n = Math.max(numRows, numCols);
    const a = Array.from({ length: n + 1 }, () => Array(n + 1).fill(dummyCost));
    for (let i = 0; i < numRows; i++) {
        for (let j = 0; j < numCols; j++) {
            const val = matrix[i][j];
            a[i + 1][j + 1] = Number.isFinite(val) ? val : infeasibleThreshold;
        }
    }
    const u = new Array(n + 1).fill(0);
    const v = new Array(n + 1).fill(0);
    const p = new Array(n + 1).fill(0); // p[j] = assigned row for column j
    const way = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
        p[0] = i;
        let j0 = 0;
        const minv = new Array(n + 1).fill(Infinity);
        const used = new Array(n + 1).fill(false);
        do {
            used[j0] = true;
            const i0 = p[j0];
            let delta = Infinity;
            let j1 = 0;
            for (let j = 1; j <= n; j++) {
                if (used[j])
                    continue;
                const cur = a[i0][j] - u[i0] - v[j];
                if (cur < minv[j]) {
                    minv[j] = cur;
                    way[j] = j0;
                }
                if (minv[j] < delta) {
                    delta = minv[j];
                    j1 = j;
                }
            }
            for (let j = 0; j <= n; j++) {
                if (used[j]) {
                    u[p[j]] += delta;
                    v[j] -= delta;
                }
                else {
                    minv[j] -= delta;
                }
            }
            j0 = j1;
        } while (p[j0] !== 0);
        do {
            const j1 = way[j0];
            p[j0] = p[j1];
            j0 = j1;
        } while (j0 !== 0);
    }
    // Extract valid real-row to real-column matches
    const assignments = [];
    const matchedRows = new Set();
    const matchedCols = new Set();
    let totalCost = 0;
    for (let j = 1; j <= n; j++) {
        const i = p[j];
        const rowIdx = i - 1;
        const colIdx = j - 1;
        if (rowIdx >= 0 && rowIdx < numRows && colIdx >= 0 && colIdx < numCols) {
            const cost = matrix[rowIdx][colIdx];
            if (Number.isFinite(cost) && cost < infeasibleThreshold) {
                assignments.push({ row: rowIdx, col: colIdx, cost });
                matchedRows.add(rowIdx);
                matchedCols.add(colIdx);
                totalCost += cost;
            }
        }
    }
    assignments.sort((x, y) => x.row - y.row || x.col - y.col);
    const unassignedRows = Array.from({ length: numRows }, (_, i) => i).filter((r) => !matchedRows.has(r));
    const unassignedCols = Array.from({ length: numCols }, (_, j) => j).filter((c) => !matchedCols.has(c));
    return {
        assignments,
        totalCost: Math.round(totalCost * 100) / 100,
        unassignedRows,
        unassignedCols,
    };
}
//# sourceMappingURL=hungarian.js.map