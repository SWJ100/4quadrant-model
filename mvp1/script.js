// 4-Quadrant Model Logic

// State
let state = {
    functions: {
        ne: "E - 0.5 * S", // R = ...
        nw: "R / i",       // P = ...
        sw: "50 + 0.1 * C", // P = ... (Wait, prompt says C(P) but example P(C). Let's handle both or stick to example)
        // Prompt Example: P(C) = ... (Inverse cost function).
        // Let's assume the user enters P(C) for SW, or C(P). Ideally explicit.
        // The Prompt example says: "SW: P(C) = 50 + 0.1*C". 
        // We need C as function of P for the cycle P -> C.
        // So we need to parse this. 
        // Actually, the prompt says "Cost function C(P) ... (or inverse: P(C))".
        // To support arbitrary expressions, we should ask user to input the expression that gives the *next* variable in the chain.
        // Chain: S -> R -> P -> C -> deltaS.
        // NE: Input expression for R given S, E. (Prompt: D(S,E) usually returns Rent?? No D(S,E) = Stock is equilibrium. 
        // Let's look at DW model. 
        // NE Quadrant: Demand Curve `D = f(R, Economy)`. Eq: D = S. => `S = f(R, E)`.
        // Inverse Demand: `R = f(S, E)`.
        // The example "D(S, E) = E - 0.5*S" looks like it returns Rent? E=100, S=100 => 50. Reasonable Rent.
        // So NE input should evaluate to Rent (R).

        // NW: Price P(R, i). Example "R/i". Returns Price. Correct.

        // SW: Construction. Prompt says "Cost function C(P)".
        // Example "P(C) = 50 + 0.1*C". This returns Price given Construction.
        // But the cycle is P -> C. So we need C(P).
        // If user enters "50 + 0.1 * C", we can't easily invert it symbolically in specific cases without a CAS.
        // EASIER: Ask user to enter formula for C given P.
        // OR: Use root finding for this step too?
        // Let's ask user to enter "C = ..." i.e. expression for C.
        // BUT the Example "P(C) = ..." suggests the curve is P vs C.
        // Let's assume for the INPUT field, the user should enter the expression that computes the output of that quadrant.
        // NE: Returns R.
        // NW: Returns P.
        // SW: Returns C.
        // SE: Returns delta S.

        // Let's check the default text in index.html, I put "(P - 50) / 0.1". 
        // This corresponds to solving P = 50 + 0.1C for C.
        // So I will stick to: SW input calculates C given P.
        sw: "(P - 50) / 0.1",

        se: "C - 0.05 * S" // Returns delta S.
    },
    variables: {
        E: 100,
        i: 0.05,
        delta: 0.05
    },
    results: {
        state1: null, // Baseline
        state2: null  // Current
    }
};

// MathJS setup
const parser = math.parser();

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    // Calculate initial state
    const initialEq = calculateEquilibrium(state.functions, state.variables);
    if (initialEq) {
        state.results.state1 = initialEq;
        state.results.state2 = initialEq;
        updateUI();
    }
});

function initEventListeners() {
    // Variable Inputs
    ['e', 'i', 'delta'].forEach(key => {
        const slider = document.getElementById('slider-' + key);
        const input = document.getElementById('input-' + key);

        const update = (val) => {
            val = parseFloat(val);
            if (isNaN(val)) return;
            state.variables[key === 'e' ? 'E' : key] = val; // Handle 'e' vs 'E' case mapping

            // On interaction, we update State 2.
            const newEq = calculateEquilibrium(state.functions, state.variables);
            if (newEq) {
                state.results.state2 = newEq;
                updateUI();
            }
        };

        slider.addEventListener('input', (e) => {
            input.value = e.target.value;
            update(e.target.value);
        });

        input.addEventListener('change', (e) => {
            slider.value = e.target.value;
            update(e.target.value);
        });
    });

    // Function Inputs
    document.getElementById('btn-update-funcs').addEventListener('click', () => {
        state.functions.ne = document.getElementById('func-ne').value;
        state.functions.nw = document.getElementById('func-nw').value;
        state.functions.sw = document.getElementById('func-sw').value;
        state.functions.se = document.getElementById('func-se').value;

        // When functions change, we should probably reset or update both states?
        // Let's just update State 2 and keep State 1 as "Old Logic"? 
        // No, usually functions defining the "Model" structure imply a new baseline if changed.
        // Let's update both for simplicity, or just State 2.
        // Let's update State 2.
        const newEq = calculateEquilibrium(state.functions, state.variables);
        if (newEq) {
            state.results.state2 = newEq;
            updateUI();
        }
    });

    // Presets
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            applyPreset(e.target.dataset.preset);
        });
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
        // Reset variables to defaults
        setVariable('E', 100);
        setVariable('i', 0.05);
        setVariable('delta', 0.05);
        state.functions = {
            ne: "E - 0.5 * S",
            nw: "R / i",
            sw: "(P - 50) / 0.1",
            se: "C - 0.05 * S"
        };
        // Update inputs
        document.getElementById('func-ne').value = state.functions.ne;
        document.getElementById('func-nw').value = state.functions.nw;
        document.getElementById('func-sw').value = state.functions.sw;
        document.getElementById('func-se').value = state.functions.se;

        const eq = calculateEquilibrium(state.functions, state.variables);
        state.results.state1 = eq;
        state.results.state2 = eq;
        updateUI();
    });
}

function setVariable(key, val) {
    state.variables[key] = val;
    // Update DOM
    const idKey = key === 'E' ? 'e' : key;
    document.getElementById('slider-' + idKey).value = val;
    document.getElementById('input-' + idKey).value = val;
}

function applyPreset(name) {
    // Helper to lock current state 2 as state 1 before applying
    if (state.results.state2) {
        state.results.state1 = state.results.state2;
    }

    switch (name) {
        case 'increase-demand':
            setVariable('E', 150);
            break;
        case 'rate-cut':
            setVariable('i', 0.03);
            break;
        case 'supply-constraint':
            // Make supply harder: higher slope or intercept
            // C = (P - 50)/0.2 (Slope 0.2 means cost rises faster? No, C = (P-50)/m. 
            // P = 50 + m*C. Higher m means steeper cost curve (supply constraint).
            // Current SW: (P - 50) / 0.1 => P = 50 + 0.1C.
            // Stiff supply: P = 50 + 1.0C => C = (P - 50) / 1.0.
            document.getElementById('func-sw').value = "(P - 50) / 1.0";
            state.functions.sw = "(P - 50) / 1.0";
            document.getElementById('btn-update-funcs').click();
            break;
    }
}

// ---------------------------------------------------------
// Core Solver
// ---------------------------------------------------------

function calculateEquilibrium(funcs, vars) {
    // We need to find S such that deltaS(S) = 0.
    // Cycle: S -> R -> P -> C -> deltaS

    // Define the error function for root finding
    function getDeltaS(S_guess) {
        try {
            // 1. NE: R = f(S, E)
            const scope1 = { S: S_guess, E: vars.E };
            const R = math.evaluate(funcs.ne, scope1);

            // 2. NW: P = f(R, i)
            const scope2 = { R: R, i: vars.i };
            const P = math.evaluate(funcs.nw, scope2);

            // 3. SW: C = f(P)
            const scope3 = { P: P };
            const C = math.evaluate(funcs.sw, scope3);

            // 4. SE: deltaS = f(C, S)
            // Ideally should be "C - delta*S" or similar.
            // We want deltaS = 0 => C = delta*S roughly.
            const scope4 = { C: C, S: S_guess, delta: vars.delta }; // Variables need to be available!
            // Note: User expression might not use 'delta' keyword, might hardcode 0.05.
            // But we should expose 'delta' in scope.
            // Wait, the Prompt example says "SE: C - 0.05*S".
            // So if user uses delta in expression "C - delta * S", we need to provide it.
            const deltaS = math.evaluate(funcs.se, scope4);

            return { val: deltaS, R, P, C };
        } catch (e) {
            console.error("Eval error", e);
            return { error: true, msg: e.message };
        }
    }

    // Bisection Search
    // Assume S is between 0 and 10,000 (Reasonable for real estate models normalized)
    let low = 0.1; // Avoid 0 if division involved
    let high = 10000;
    let iter = 0;
    const maxIter = 100;
    const tol = 0.01;

    // Check bounds
    const fLow = getDeltaS(low);
    const fHigh = getDeltaS(high);

    if (fLow.error || fHigh.error) return null;

    // Assuming monotonic decreasing deltaS wrt S (Stability condition)
    // If fLow > 0 (Stock needs to grow) and fHigh < 0 (Stock needs to shrink), we have a root.
    if (fLow.val * fHigh.val > 0) {
        console.warn("Root not bracketed or no equilibrium in range [0, 10000]");
        // Try extending range or notify
        return null;
    }

    while (iter < maxIter) {
        const mid = (low + high) / 2;
        const result = getDeltaS(mid);

        if (Math.abs(result.val) < tol) {
            return {
                S: mid,
                R: result.R,
                P: result.P,
                C: result.C,
                vars: { ...vars } // Snapshot
            };
        }

        // If decreasing function: f(low) > 0, f(high) < 0
        // If f(mid) > 0 => Root is to right (higher S needed to lower deltaS)
        if (result.val > 0) {
            low = mid;
        } else {
            high = mid;
        }
        iter++;
    }

    return null; // Failed to converge
}

function updateUI() {
    updateTable();
    updateCharts();
}

function updateTable() {
    const s1 = state.results.state1;
    const s2 = state.results.state2;

    if (!s2) return;

    const display = (val) => val != null ? val.toFixed(2) : '-';

    // Rows
    const keys = ['R', 'P', 'C', 'S'];
    const rowIds = ['row-rent', 'row-price', 'row-constr', 'row-stock'];

    keys.forEach((k, i) => {
        const row = document.getElementById(rowIds[i]);
        if (!row) return;

        const v1 = s1 ? s1[k] : null;
        const v2 = s2 ? s2[k] : null;

        row.querySelector('.val-s1').textContent = display(v1);
        row.querySelector('.val-s2').textContent = display(v2);

        if (v1 != null && v2 != null) {
            const d = v2 - v1;
            const cell = row.querySelector('.val-delta');
            cell.textContent = (d >= 0 ? '+' : '') + d.toFixed(2);
            cell.style.color = d > 0 ? 'green' : (d < 0 ? 'red' : 'black');
        }
    });
}

// ---------------------------------------------------------
// Visualization
// ---------------------------------------------------------

function updateCharts() {
    const s1 = state.results.state1;
    const s2 = state.results.state2;

    if (!s2) return;

    // 1. Determine Ranges (Max values + padding)
    // We check both states to ensure axis stability
    const getMax = (prop) => Math.max(s1 ? s1[prop] : 0, s2[prop]) * 1.5;

    // Fallback defaults if 0
    const maxS = getMax('S') || 200;
    const maxR = getMax('R') || 100;
    const maxP = getMax('P') || 1000;
    const maxC = getMax('C') || 20;

    // 2. Helper to generate curve points
    function generateCurve(funcStr, variable, rangeMax, steps, contextVars) {
        const x = [];
        const y = [];
        const step = rangeMax / steps;
        for (let i = 0; i <= steps; i++) {
            const val = i * step;
            try {
                const scope = { ...contextVars, [variable]: val };
                const res = math.evaluate(funcStr, scope);
                x.push(val);
                y.push(res);
            } catch { }
        }
        return { x, y };
    }

    const traces = [];

    // 3. Trace Generators
    function addStateTraces(eqState, color, name_suffix, isCurrent) {
        if (!eqState) return;
        const vars = eqState.vars || state.variables;

        // --- NE Quadrant: Demand (R vs S) ---
        // Axis: X (Stock), Y (Rent)
        // Curve: R = f(S)
        const neCurve = generateCurve(state.functions.ne, 'S', maxS, 50, { E: vars.E });
        traces.push({
            x: neCurve.x, y: neCurve.y,
            xaxis: 'x', yaxis: 'y',
            type: 'scatter', mode: 'lines',
            line: { color: color, width: 2 },
            name: `Demand${name_suffix}`,
            showlegend: false
        });
        // Eq Point
        traces.push({
            x: [eqState.S], y: [eqState.R],
            xaxis: 'x', yaxis: 'y',
            type: 'scatter', mode: 'markers',
            marker: { color: color, size: 8 },
            hoverinfo: 'x+y',
            name: `Eq NE${name_suffix}`,
            showlegend: false
        });

        // --- NW Quadrant: Valuation (R vs P) ---
        // Axis: X2 (Price, Reversed), Y (Rent)
        // Function: P = R / i => P is x-axis. R is y-axis.
        // We generate R and calculate P.
        const nwCurve = generateCurve(state.functions.nw, 'R', maxR, 50, { i: vars.i });
        // nwCurve.x is R (input), nwCurve.y is P (output)
        // Plot: x=P, y=R
        traces.push({
            x: nwCurve.y, y: nwCurve.x,
            xaxis: 'x2', yaxis: 'y',
            type: 'scatter', mode: 'lines',
            line: { color: color, width: 2 },
            showlegend: false
        });
        traces.push({
            x: [eqState.P], y: [eqState.R],
            xaxis: 'x2', yaxis: 'y',
            type: 'scatter', mode: 'markers',
            marker: { color: color, size: 8 },
            hoverinfo: 'x+y',
            showlegend: false
        });

        // --- SW Quadrant: Construction (C vs P) ---
        // Axis: X2 (Price, Reversed), Y2 (Construction, Reversed)
        // Function: C = f(P). P is x-axis. C is y-axis.
        const swCurve = generateCurve(state.functions.sw, 'P', maxP, 50, {});
        // swCurve.x is P, swCurve.y is C
        traces.push({
            x: swCurve.x, y: swCurve.y,
            xaxis: 'x2', yaxis: 'y2',
            type: 'scatter', mode: 'lines',
            line: { color: color, width: 2 },
            showlegend: false
        });
        traces.push({
            x: [eqState.P], y: [eqState.C],
            xaxis: 'x2', yaxis: 'y2',
            type: 'scatter', mode: 'markers',
            marker: { color: color, size: 8 },
            hoverinfo: 'x+y',
            showlegend: false
        });

        // --- SE Quadrant: Stock Adjustment (C vs S) ---
        // Axis: X (Stock), Y2 (Construction, Reversed)
        // Ray: C = delta * S.
        const seX = [0, maxS];
        const seY = [0, vars.delta * maxS];
        traces.push({
            x: seX, y: seY,
            xaxis: 'x', yaxis: 'y2',
            type: 'scatter', mode: 'lines',
            line: { color: color, width: 2, dash: 'dash' },
            showlegend: false
        });
        traces.push({
            x: [eqState.S], y: [eqState.C],
            xaxis: 'x', yaxis: 'y2',
            type: 'scatter', mode: 'markers',
            marker: { color: color, size: 8 },
            hoverinfo: 'x+y',
            showlegend: false
        });

        // --- Rectangle (Visual Aid) ---
        // Draws a dotted line connecting the 4 points
        if (true) { // Draw for both
            // NE Box: (0, R) -- (S, R) -- (S, 0)
            traces.push({
                x: [0, eqState.S, eqState.S],
                y: [eqState.R, eqState.R, 0],
                xaxis: 'x', yaxis: 'y',
                mode: 'lines',
                line: { color: color, width: 1, dash: 'dot' },
                hoverinfo: 'skip',
                showlegend: false
            });

            // NW Box: (0, R) -- (P, R) -- (P, 0)
            traces.push({
                x: [0, eqState.P, eqState.P],
                y: [eqState.R, eqState.R, 0],
                xaxis: 'x2', yaxis: 'y',
                mode: 'lines',
                line: { color: color, width: 1, dash: 'dot' },
                hoverinfo: 'skip',
                showlegend: false
            });

            // SW Box: (0, C) -- (P, C) -- (P, 0)
            traces.push({
                x: [0, eqState.P, eqState.P],
                y: [eqState.C, eqState.C, 0],
                xaxis: 'x2', yaxis: 'y2',
                mode: 'lines',
                line: { color: color, width: 1, dash: 'dot' },
                hoverinfo: 'skip',
                showlegend: false
            });

            // SE Box: (0, C) -- (S, C) -- (S, 0)
            traces.push({
                x: [0, eqState.S, eqState.S],
                y: [eqState.C, eqState.C, 0],
                xaxis: 'x', yaxis: 'y2',
                mode: 'lines',
                line: { color: color, width: 1, dash: 'dot' },
                hoverinfo: 'skip',
                showlegend: false
            });

            // Dummy legend trace
            // Only add once per state type to avoid duplicates in legend?
            // Plotly legend grouping is by name.
            // We'll just rely on the main trace name 'Base State' / 'Current State'
            traces.push({
                x: [null], y: [null],
                mode: 'lines+markers',
                line: { color: color },
                marker: { color: color },
                name: isCurrent ? 'Current State' : 'Base State'
            });
        }
    }

    addStateTraces(s1, '#1f77b4', ' (Base)', false);
    addStateTraces(s2, '#d62728', ' (Current)', true);

    // 4. Layout with 4 Axes meeting in center
    const layout = {
        showlegend: true,
        legend: { orientation: 'h', y: 1.1, x: 0.3 },
        margin: { t: 50, r: 40, b: 40, l: 60 },
        height: document.getElementById('chart-container').offsetHeight,
        plot_bgcolor: '#fff',

        // -- Top Right (NE) --
        xaxis: {
            domain: [0.5, 1],
            range: [0, maxS],
            title: 'Stock (S)',
            anchor: 'y' // Meets y at 0
        },
        yaxis: {
            domain: [0.5, 1],
            range: [0, maxR],
            title: 'Rent (R)',
            anchor: 'x'
        },

        // -- Top Left (NW) --
        xaxis2: {
            domain: [0, 0.5],
            range: [maxP, 0], // Reversed: MaxP -> 0
            title: 'Price (P)',
            anchor: 'y'
        },
        // Shares y with NE

        // -- Bottom Left (SW) --
        yaxis2: {
            domain: [0, 0.5],
            range: [maxC, 0], // Reversed: MaxC -> 0
            title: 'Construction (C)',
            anchor: 'x2' // Meets x2 at 0??
            // Anchor logic:
            // x axes match vertically? No.
            // xaxis matches yaxis (NE) and yaxis2 (SE).
            // xaxis2 matches yaxis (NW) and yaxis2 (SW).
        },
        // Shares x2 with NW

        // -- Bottom Right (SE) --
        // Shares x with NE
        // Shares y2 with SW

        annotations: [
            { text: "Property Market<br>Rent Determination", x: maxS * 0.8, y: maxR * 0.9, xref: 'x', yref: 'y', showarrow: false },
            { text: "Asset Market<br>Valuation", x: maxP * 0.8, y: maxR * 0.9, xref: 'x2', yref: 'y', showarrow: false },
            { text: "Asset Market<br>Construction", x: maxP * 0.8, y: maxC * 0.9, xref: 'x2', yref: 'y2', showarrow: false },
            { text: "Property Market<br>Stock Adjustment", x: maxS * 0.8, y: maxC * 0.9, xref: 'x', yref: 'y2', showarrow: false }
        ],
        shapes: [
            // Axis lines (Zero lines)
            // Vertical center line
            { type: 'line', x0: 0.5, x1: 0.5, y0: 0, y1: 1, xref: 'paper', yref: 'paper', line: { color: '#888', width: 1 } },
            // Horizontal center line
            { type: 'line', x0: 0, x1: 1, y0: 0.5, y1: 0.5, xref: 'paper', yref: 'paper', line: { color: '#888', width: 1 } }
        ]
    };

    // Link axis anchors correctly
    // Top Row
    // y anchored to x (x=0 is center)
    // x anchored to y (y=0 is center)
    // x2 anchored to y (y=0 is center)
    // Top Left: x2, y. Bottom Left: x2, y2.
    // Top Right: x, y. Bottom Right: x, y2.

    // We need to set 'anchor' properties to the opposite axis ID
    layout.yaxis.anchor = 'x'; // Main Y axis sits at X=0
    layout.xaxis.anchor = 'y'; // Main X axis sits at Y=0

    layout.xaxis2.anchor = 'y'; // X2 sits at Y=0 (Shared Horizontal Axis)
    layout.yaxis2.anchor = 'x'; // Y2 sits at X=0 (Shared Vertical Axis) Wait, X2?
    // Actually all 4 axes meet at visual center.
    // X and X2 form the horizontal line.
    // Y and Y2 form the vertical line.
    // So X and X2 should anchor to 'y' and 'y2'? No, they lie on y=0 (which is bottom of top plots) AND top of bottom plots.
    // Plotly domains:
    // y: [0.5, 1]. y=0 is at bottom of this domain.
    // y2: [0, 0.5]. y2=0 is at top of this domain.
    // Visually, y=0 and y2=0 are the SAME pixel line (0.5 in paper coordinates).
    // So X and X2 should be anchored to the "Zero Line".
    // Can we just anchor to "free"? Or anchor to the corresponding info.

    // Let's rely on standard grid + domains. The anchors ensure the tick labels are near the axis line.
    // If yaxis anchor is 'x', it draws at x=0. Since x range is [0, maxS], x=0 is left side of NE, which is Center. Correct.
    // If xaxis anchor is 'y', it draws at y=0. Since y range is [0, maxR], y=0 is bottom of NE, which is Center. Correct.

    // For NW (x2, y):
    // x2 range [maxP, 0]. x2=0 is Right side of NW, which is Center.
    // y is same as NE.
    // So x2 should anchor to 'y'. Correct.

    // For SW (x2, y2):
    // x2 is same.
    // y2 range [maxC, 0]. y2=0 is Top of SW, which is Center.
    // y2 should anchor to 'x2'? Or 'x'? 
    // Since x and x2 meet at 0, either is fine technically if they align.
    // But 'x' is defined only for right side. 'x2' is left.
    // y2 axis line is vertical. It should be at x2=0 (Right of SW).
    // So y2 anchor = 'x2'.

    layout.yaxis2.anchor = 'x2';

    // For SE (x, y2):
    // x is same (anchored to y).
    // y2 is same (anchored to x2).
    // But SE needs y2 to be drawn on the left of SE? i.e. x=0.
    // x=0 and x2=0 are the same continuous vertical line.
    // So y2 anchored to x2 (at 0) will draw the line at the center. 
    // This works for SW (Right side of plot) AND SE (Left side of plot).

    Plotly.newPlot('chart-container', traces, layout, { responsive: true, displayModeBar: false });
}
