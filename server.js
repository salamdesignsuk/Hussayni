// Minimal static file server for hosting environments (e.g. Hostinger's Node.js app feature)
// that expect a persistent process listening on an assigned port, rather than serving a static
// web root directly. Serves the Vite build output in dist/, falling back to index.html for any
// unmatched path so client-side routing (if added later) still works.
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`Serving dist/ on port ${port}`);
});
