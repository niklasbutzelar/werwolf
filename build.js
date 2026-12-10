#!/usr/bin/env node
// Builds dist/index.html: shell.html with style.css and all JS modules inlined.
// Usage: node build.js [--stubs]   (--stubs: use dev/stubs/*.js for roles/art/engine)
'use strict';
var fs = require('fs');
var path = require('path');

var ROOT = __dirname;
var useStubs = process.argv.indexOf('--stubs') !== -1;

function read(rel) {
  var p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) {
    console.error('build: missing ' + rel + (useStubs ? '' : '  (tip: node build.js --stubs)'));
    process.exit(1);
  }
  return fs.readFileSync(p, 'utf8');
}

// Neutralise sequences that would terminate the inline element early.
function safeJs(src) { return src.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'); }
function safeCss(src) { return src.replace(/<\/(style)/gi, '<\\/$1'); }

var modules = [
  useStubs ? 'dev/stubs/roles.js' : 'src/roles.js',
  useStubs ? 'dev/stubs/art.js' : 'src/art.js',
  useStubs ? 'dev/stubs/engine.js' : 'src/engine.js',
  'src/ui.js'
];

var shell = read('src/shell.html');
var css = '<style>\n' + safeCss(read('src/style.css')) + '\n</style>';
var js = modules.map(function (m) {
  return '<script>/* ' + m + ' */\n' + safeJs(read(m)) + '\n</script>';
}).join('\n');

if (shell.indexOf('<!--STYLE-->') === -1 || shell.indexOf('<!--SCRIPTS-->') === -1) {
  console.error('build: shell.html needs <!--STYLE--> and <!--SCRIPTS--> placeholders');
  process.exit(1);
}
// Function replacements so `$` sequences in the sources are not interpreted.
var out = shell.replace('<!--STYLE-->', function () { return css; })
  .replace('<!--SCRIPTS-->', function () { return js; });

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/index.html'), out);
console.log('build: dist/index.html (' + Math.round(out.length / 1024) + ' KB)' + (useStubs ? ' [stubs]' : ''));
