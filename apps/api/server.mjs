// Where Vercel starts the API. It loads our own build, because Vercel's bundler would turn the
// TypeScript into a file that Node can't tell is an ES module.
import "./dist/main.js";
