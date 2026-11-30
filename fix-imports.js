const fs = require('fs');
const path = require('path');

function walk(dir, callback) {
  fs.readdirSync(dir).forEach(file => {
    let filepath = path.join(dir, file);
    let stat = fs.statSync(filepath);
    if (stat.isDirectory()) {
      walk(filepath, callback);
    } else if (filepath.endsWith('.tsx') || filepath.endsWith('.ts')) {
      callback(filepath);
    }
  });
}

walk(path.join(__dirname, 'src', 'app', 'pages'), (filepath) => {
  let content = fs.readFileSync(filepath, 'utf8');
  let newContent = content.replace(/from\s+["'](\.\.\/)+components\/ui\/smooth-input["']/g, 'from "@/app/components/ui/smooth-input"');
  if (content !== newContent) {
    fs.writeFileSync(filepath, newContent, 'utf8');
    console.log(`Updated ${filepath}`);
  }
});
