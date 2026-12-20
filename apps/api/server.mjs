// Where Vercel starts the API. It loads our own build, which keeps the decorator metadata Nest needs.
// That build goes to `compiled` because Vercel would ship a folder called `dist` without package.json,
// and Node would then not know the files are ES modules.
import "./compiled/main.js";
