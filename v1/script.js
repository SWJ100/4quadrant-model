// Global State
const state = {
    s1: null, // { variables: {}, results: {} }
    s2: null,
    current: { // Current UI values
        variables: { E: 100, i: 0.05, delta: 0.05 },
        functions: {
            NE: "D(R, E) = E * (400 - 10*R)",
            NW: "P(R, i) = R/i",
            SW: "P(C) = 200 + 5*C",
            SE: "S = C/delta"
        }
    }
};

// DOM Elements
const els = {
    inputs: {
        NE: document.getElementById('func-NE'),
        NW: document.getElementById('func-NW'),
        SW: document.getElementById('func-SW'),
        SE: document.getElementById('func-SE'),
    },
    vars: {
        E: { slider: document.getElementById('slider-E'), val: document.getElementById('val-E') },
        i: { slider: document.getElementById('slider-i'), val: document.getElementById('val-i') },
        delta: { slider: document.getElementById('slider-delta'), val: document.getElementById('val-delta') }
    },
    errs: {
        NE: document.getElementById('err-NE'),
        NW: document.getElementById('err-NW'),
        SW: document.getElementById('err-SW'),
        SE: document.getElementById('err-SE'),
    },
    btns: {
        save1: document.getElementById('btn-save-1'),
        save2: document.getElementById('btn-save-2'),
        reset: document.getElementById('btn-reset'),
    },
    table: {
        s1: { R: document.getElementById('s1-R'), P: document.getElementById('s1-P'), C: document.getElementById('s1-C'), S: document.getElementById('s1-S') },
        s2: { R: document.getElementById('s2-R'), P: document.getElementById('s2-P'), C: document.getElementById('s2-C'), S: document.getElementById('s2-S') },
        diff: { R: document.getElementById('diff-R'), P: document.getElementById('diff-P'), C: document.getElementById('diff-C'), S: document.getElementById('diff-S') },
    },
    chart: 'chart-container'
};

// --- Initialization ---
function init() {
    setupListeners();
    // Pre-calculate initial state and save to S1 to show something on load
    saveState(1);
}

function setupListeners() {
    // Variable Inputs (Sync Slider & Text)
    ['E', 'i', 'delta'].forEach(key => {
        const { slider, val } = els.vars[key];

        slider.addEventListener('input', () => {
            val.value = slider.value;
            state.current.variables[key] = parseFloat(slider.value);
        });

        val.addEventListener('input', () => {
            slider.value = val.value;
            state.current.variables[key] = parseFloat(val.value);
        });
    });

    // Function Inputs
    Object.keys(els.inputs).forEach(key => {
        els.inputs[key].addEventListener('change', (e) => {
            state.current.functions[key] = e.target.value;
        });
    });

    // Buttons
    els.btns.save1.addEventListener('click', () => saveState(1));
    els.btns.save2.addEventListener('click', () => saveState(2));
    els.btns.reset.addEventListener('click', resetApp);
}

// --- Logic ---

/**
 * Parses a user equation string like "D(R, E) = ...".
 * Returns a compiled math.js node and the parameters it expects on the RHS.
 */
function parseEquation(inputStr, type) {
    try {
        if (!inputStr.includes('=')) throw new Error("Missing '=' sign.");
        const [lhs, rhs] = inputStr.split('=').map(s => s.trim());

        // Basic check of LHS
        let expectedLHS = "";
        if (type === 'NE') expectedLHS = "D";
        if (type === 'NW') expectedLHS = "P";
        if (type === 'SW') expectedLHS = "P";
        if (type === 'SE') expectedLHS = "S";

        if (!lhs.startsWith(expectedLHS)) throw new Error(`LHS must start with '${expectedLHS}'.`);

        const node = math.parse(rhs);
        const compiled = node.compile();
        return { compiled, rhs };
    } catch (e) {
        throw new Error(e.message);
    }
}

/**
 * Solves the equation f(x) = targetY for x, using binary search.
 * @param {Function} func - The function f(x)
 * @param {Number} targetY - The target value
 * @param {Number} min - Min x
 * @param {Number} max - Max x
 */
function solveNumerical(func, targetY, min = 0, max = 10000) {
    let lower = min;
    let upper = max;
    for (let i = 0; i < 50; i++) {
        const mid = (lower + upper) / 2;
        const y = func(mid);
        if (Math.abs(y - targetY) < 0.001) return mid;

        // Assuming monotonic functions (increasing or decreasing).
        // Check slope logic or simple difference.
        // Simple heuristic: check if f(lower) < f(upper) (increasing) or opposite.
        const yLower = func(lower);
        const yUpper = func(upper);

        const isIncreasing = yUpper > yLower;

        if (isIncreasing) {
            if (y < targetY) lower = mid;
            else upper = mid;
        } else {
            if (y < targetY) upper = mid;
            else lower = mid;
        }
    }
    return (lower + upper) / 2;
}

/**
 * Main Equilibrium Solver
 * Iterates R -> P -> C -> S -> R
 */
function solveSystem(vars, funcStrs) {
    try {
        // Parse equations
        const fNE = parseEquation(funcStrs.NE, 'NE');
        const fNW = parseEquation(funcStrs.NW, 'NW');
        const fSW = parseEquation(funcStrs.SW, 'SW');
        const fSE = parseEquation(funcStrs.SE, 'SE');

        // Wrappers for evaluation with current variables
        const D_RE = (R) => fNE.compiled.evaluate({ R, E: vars.E }); // Returns S (Demand)
        const P_Ri = (R) => fNW.compiled.evaluate({ R, i: vars.i }); // Returns P
        const P_C = (C) => fSW.compiled.evaluate({ C });            // Returns P (Cost)
        const S_Cd = (C) => fSE.compiled.evaluate({ C, delta: vars.delta }); // Returns S (Stock)

        // Iterative Solver
        let S = 1000; // Initial guess for Stock
        let R, P, C;

        for (let iter = 0; iter < 100; iter++) {
            // 1. NE: Given S, find R such that D(R, E) = S.
            // Inverse of D_RE. We need R where D(R) = S.
            R = solveNumerical((r) => D_RE(r), S, 0, 500);

            // 2. NW: P = P(R, i)
            P = P_Ri(R);

            // 3. SW: Given PVP, find C such that P(C) = P.
            // Inverse of P_C. We need C where P(C) = P.
            C = solveNumerical((c) => P_C(c), P, 0, 5000);

            // 4. SE: S_new = C / delta (or whatever the function is)
            const S_new = S_Cd(C);

            if (Math.abs(S_new - S) < 0.1) {
                S = S_new;
                break;
            }
            // Damping to prevent oscillation
            S = S * 0.7 + S_new * 0.3;
        }

        return { R, P, C, S, valid: true, funcs: { D_RE, P_Ri, P_C, S_Cd } };

    } catch (e) {
        console.error("Solver Error:", e);
        return { valid: false, error: e.message };
    }
}

function saveState(id) {
    // Clear errors
    Object.values(els.errs).forEach(e => e.innerText = "");

    // 1. Capture Inputs
    const currentVars = { ...state.current.variables };
    const currentFuncs = { ...state.current.functions };

    // 2. Solve
    const result = solveSystem(currentVars, currentFuncs);

    if (!result.valid) {
        alert("Could not solve equilibrium. Check console or equations.");
        return;
    }

    // 3. Update State
    const sObj = {
        variables: currentVars,
        functions: currentFuncs,
        results: result
    };

    if (id === 1) state.s1 = sObj;
    else state.s2 = sObj;

    // 4. Update UI
    updateTable();
    updateChart();
}

function updateTable() {
    const s1 = state.s1 ? state.s1.results : null;
    const s2 = state.s2 ? state.s2.results : null;

    const metrics = ['R', 'P', 'C', 'S'];

    metrics.forEach(m => {
        const v1 = s1 ? s1[m].toFixed(2) : '-';
        const v2 = s2 ? s2[m].toFixed(2) : '-';

        els.table.s1[m].innerText = v1;
        els.table.s2[m].innerText = v2;

        if (s1 && s2) {
            const diff = s2[m] - s1[m];
            const sign = diff > 0 ? '+' : '';
            els.table.diff[m].innerText = `${sign}${diff.toFixed(2)}`;
            els.table.diff[m].className = diff > 0 ? 'pos' : (diff < 0 ? 'neg' : '');
        } else {
            els.table.diff[m].innerText = '-';
        }
    });
}

function resetApp() {
    state.s1 = null;
    state.s2 = null;
    // Reset values to defaults? Maybe not strictly necessary if just clearing states.
    // Let's reload the page or just clear.
    location.reload();
}

// --- Visualization ---
function updateChart() {
    const data = [];

    // Helper to generate curve data
    // NE: x=S, y=R. Vary R.
    // NW: x=-P, y=R. Vary R.
    // SW: x=-P, y=-C. Vary C.
    // SE: x=S, y=-C. Vary C.

    const steps = 50;

    [state.s1, state.s2].forEach((s, idx) => {
        if (!s) return;

        const isS1 = idx === 0;
        const color = isS1 ? '#3498db' : '#e74c3c';
        const dash = isS1 ? 'solid' : 'dash';
        const name = isS1 ? 'State 1' : 'State 2';
        const res = s.results;
        const f = s.results.funcs;

        // Ranges for plotting centered around equilibrium
        const R_range = [0, res.R * 2];
        const C_range = [0, res.C * 2];

        // 1. NE Curve (D(R, E))
        const ne_x = [], ne_y = [];
        for (let r = 0; r <= R_range[1]; r += R_range[1] / steps) {
            ne_x.push(f.D_RE(r));
            ne_y.push(r);
        }
        data.push({ x: ne_x, y: ne_y, mode: 'lines', line: { color, dash }, name: `${name} Demand` });

        // 2. NW Curve (P(R, i))
        const nw_x = [], nw_y = [];
        for (let r = 0; r <= R_range[1]; r += R_range[1] / steps) {
            nw_x.push(-f.P_Ri(r)); // Negative P
            nw_y.push(r);
        }
        data.push({ x: nw_x, y: nw_y, mode: 'lines', line: { color, dash }, showlegend: false, hoverinfo: 'skip' });

        // 3. SW Curve (P(C))
        const sw_x = [], sw_y = [];
        for (let c = 0; c <= C_range[1]; c += C_range[1] / steps) {
            sw_x.push(-f.P_C(c)); // Negative P
            sw_y.push(-c);        // Negative C
        }
        data.push({ x: sw_x, y: sw_y, mode: 'lines', line: { color, dash }, showlegend: false, hoverinfo: 'skip' });

        // 4. SE Curve (S = C/d)
        // Note: Plotting S as x, -C as y. S is function of C.
        const se_x = [], se_y = [];
        for (let c = 0; c <= C_range[1]; c += C_range[1] / steps) {
            se_x.push(f.S_Cd(c));
            se_y.push(-c);
        }
        data.push({ x: se_x, y: se_y, mode: 'lines', line: { color, dash }, showlegend: false, hoverinfo: 'skip' });

        // 5. Equilibrium Box
        // (S, R) -> (-P, R) -> (-P, -C) -> (S, -C) -> (S, R)
        const box_x = [res.S, -res.P, -res.P, res.S, res.S];
        const box_y = [res.R, res.R, -res.C, -res.C, res.R];

        data.push({
            x: box_x,
            y: box_y,
            mode: 'lines',
            line: { color: color, width: 1, dash: 'dot' },
            name: `${name} Eq`,
            hoverinfo: 'text',
            text: [
                `NE Eq: R=${res.R.toFixed(1)}, S=${res.S.toFixed(1)}`,
                `NW Eq: P=${res.P.toFixed(1)}, R=${res.R.toFixed(1)}`,
                `SW Eq: C=${res.C.toFixed(1)}, P=${res.P.toFixed(1)}`,
                `SE Eq: C=${res.C.toFixed(1)}, S=${res.S.toFixed(1)}`,
                `NE Eq`
            ]
        });

        // Markers
        data.push({
            x: [res.S, -res.P, -res.P, res.S],
            y: [res.R, res.R, -res.C, -res.C],
            mode: 'markers',
            marker: { color: color, size: 8 },
            showlegend: false,
            hoverinfo: 'none'
        });
    });

    const layout = {
        title: '4-Quadrant Equilibrium',
        showlegend: true,
        xaxis: {
            title: 'Price ($)  <-- | -->  Stock (sq ft)',
            zeroline: true,
            zerolinewidth: 3,
            tickmode: 'array',
            tickvals: [-4000, -2000, -1000, -500, 0, 500, 1000, 2000, 4000], // Dynamic later?
            ticktext: ['4000', '2000', '1000', '500', '0', '500', '1000', '2000', '4000']
        },
        yaxis: {
            title: 'Construction (sq ft)  <-- | -->  Rent ($)',
            zeroline: true,
            zerolinewidth: 3,
            tickmode: 'array',
            tickvals: [-200, -100, -50, 0, 50, 100, 200],
            ticktext: ['200', '100', '50', '0', '50', '100', '200']
        },
        height: 700,
        margin: { t: 50, b: 50, l: 50, r: 50 },
        hovermode: 'closest'
    };

    // Dynamic Ticks Fix:
    // Simple way to handle ticks is to let Plotly do it but format the valid to be absolute
    layout.xaxis.tickformat = (v) => Math.abs(v); // This might not work directly in JS objects passed to plotly like this without d3-format
    // Better: Update ticks dynamically based on data range
    if (state.s1 || state.s2) {
        // Calculate max extent
        const vals = [state.s1, state.s2].filter(x => x).map(s => s.results);
        const maxP = Math.max(...vals.map(v => v.P)) * 1.5;
        const maxS = Math.max(...vals.map(v => v.S)) * 1.5;
        const maxR = Math.max(...vals.map(v => v.R)) * 1.5;
        const maxC = Math.max(...vals.map(v => v.C)) * 1.5;

        layout.xaxis.range = [-maxP, maxS];
        layout.yaxis.range = [-maxC, maxR];

        // Custom Ticks to show positive values on negative axes
        const genTicks = (min, max, count = 5) => {
            const step = (max - min) / count;
            const vals = [];
            const text = [];
            for (let v = min; v <= max; v += step) {
                vals.push(v);
                text.push(Math.abs(Math.round(v)).toString());
            }
            return { vals, text };
        };

        const xTicks = genTicks(-maxP, maxS, 8);
        layout.xaxis.tickvals = xTicks.vals;
        layout.xaxis.ticktext = xTicks.text;

        const yTicks = genTicks(-maxC, maxR, 8);
        layout.yaxis.tickvals = yTicks.vals;
        layout.yaxis.ticktext = yTicks.text;
    }

    Plotly.newPlot(els.chart, data, layout, { responsive: true });
}

// Start
init();
