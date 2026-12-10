// E7: does SuperDoc show the generated file read-only in the browser, and can blanks be highlighted in place?
import { SuperDoc } from 'superdoc';
import 'superdoc/style.css';
const status = (t) => { document.getElementById('status').textContent = t; };
window.addEventListener('error', (e) => status('window error: ' + e.message));
const file = new URLSearchParams(location.search).get('file') ?? 'direct-bayside.docx';
window.superdoc = new SuperDoc({
  selector: '#editor',
  document: '/' + file,
  documentMode: 'viewing',
  user: { name: 'spike', email: 'spike@example.com' },
  onReady: ({ superdoc }) => { window.sdReady = true; status(`ready: ${file}, mode viewing`); },
  onException: (e) => status('exception: ' + (e?.error?.message ?? JSON.stringify(e))),
});
