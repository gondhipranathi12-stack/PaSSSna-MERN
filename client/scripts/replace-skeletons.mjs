import fs from 'fs';
import path from 'path';

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if (file.endsWith('.jsx')) results.push(file);
    }
  });
  return results;
}

const files = walk('client/src');
for (const file of files) {
  // Convert Windows paths to posix for regex matching below if needed, though we just check 'client/src'
  const normalizedFile = file.replace(/\\/g, '/');
  let content = fs.readFileSync(file, 'utf8');
  let original = content;
  
  content = content.replace(/<div className="skeleton[^"]*" \/>/g, '<SkeletonGrid />');
  
  if (content !== original) {
    if (normalizedFile !== 'client/src/main.jsx' && normalizedFile !== 'client/src/utils/components.jsx') {
      if (!original.includes('SkeletonGrid')) {
        if (content.includes('components.jsx"')) {
           content = content.replace(/import \{([^}]+)\} from "([^"]+)components\.jsx";/, (match, p1, p2) => {
             return `import {${p1}, SkeletonGrid } from "${p2}components.jsx";`;
           });
        } else {
           const depth = normalizedFile.split('/').length - 3;
           const prefix = depth === 2 ? '../../' : '../';
           content = `import { SkeletonGrid } from "${prefix}utils/components.jsx";\n` + content;
        }
      }
    }
    fs.writeFileSync(file, content);
    console.log("Updated " + file);
  }
}
