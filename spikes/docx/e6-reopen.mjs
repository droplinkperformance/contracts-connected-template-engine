// E6: reopen each generated file with a second, independent reader (SuperDoc SDK).
import { SuperDocClient } from '@superdoc/sdk';
const files = process.argv.slice(2);
const client = new SuperDocClient({ user: { name: 'spike', email: 'spike@example.com' } });
try {
  await client.connect();
  for (const f of files) {
    try {
      const doc = await client.open({ doc: f });
      const body = await doc.getText();
      const header = await doc.getText({ in: { kind: 'story', storyType: 'headerFooterPart', refId: 'rId9' } });
      const footer = await doc.getText({ in: { kind: 'story', storyType: 'headerFooterPart', refId: 'rId10' } });
      const props = await doc.documentProperties.get();
      console.log(`[ok] ${f}: body ${body.length} chars; bayside in body=${body.includes('Bayside Concrete Co.')}; header=${JSON.stringify(header)}; footer=${JSON.stringify(footer)}; title=${props.title}`);
      await doc.close({ discard: true });
    } catch (e) { console.log(`[ERR] ${f}: ${e?.code ?? ''} ${String(e?.message).slice(0, 300)}`); }
  }
} finally { await client.dispose(); }
