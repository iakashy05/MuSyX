const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const outIndex = args.indexOf('-out');

if (outIndex !== -1 && outIndex + 1 < args.length) {
  const outFile = path.resolve(args[outIndex + 1]);
  const inFile = path.resolve(args[outIndex + 2]);

  if (fs.existsSync(inFile)) {
    fs.copyFileSync(inFile, outFile);
    // Write valid source map so Gradle doesn't complain
    fs.writeFileSync(`${outFile}.map`, JSON.stringify({ version: 3, sources: [], mappings: "" }));
  }
}

process.exit(0);
