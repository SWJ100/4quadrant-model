# DiPasquale-Wheaton Four-Quadrant Model Visualizer

An interactive web-based tool for visualizing the DiPasquale-Wheaton 4-Quadrant Model of real estate markets.

## Features
- **Custom Functions**: Define equations for all four quadrants.
- **Variable Controls**: Adjust exogenous variables ($E$, $i$, $\delta$).
- **Dual-State Comparison**: Compare a baseline equilibrium with a new scenario side-by-side.
- **Unified Visualization**: View all quadrants in a single Cartesian chart with equilibrium "boxes".

## Tech Stack
- **Languages**: HTML5, CSS3, Vanilla JavaScript
- **Libraries**:
  - [Plotly.js](https://plotly.com/javascript/) (Visualization)
  - [Math.js](https://mathjs.org/) (Equation Parsing)

## Local Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/yourusername/4quadrant-model.git
   cd 4quadrant-model
   ```

2. **Install dependencies** (optional, for local preview server):
   ```bash
   npm install
   ```

3. **Run locally**:
   ```bash
   npm start
   ```
   Or simply open `index.html` in your browser.

## Build & Deployment

To build a distribution folder (e.g., for Vercel/Netlify):

```bash
npm run build
```
This copies the necessary files to a `dist/` directory.

## Deployment (Vercel)

This project is ready for Vercel deployment.
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

## Environment Variables
See `.env.example` for reference (none required for basic usage).
