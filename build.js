const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, 'dist');
if (!fs.existsSync(dist)) {
    fs.mkdirSync(dist);
}

const files = ['index.html', 'style.css', 'script.js'];

files.forEach(file => {
    const src = path.join(__dirname, file);
    const dest = path.join(dist, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`Copied ${file} to dist/`);
    } else {
        console.warn(`Warning: ${file} not found.`);
    }
});

console.log('Build complete.');
