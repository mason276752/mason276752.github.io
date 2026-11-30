// <image-compare> in Markdown: two pictures of the same size on top of each other, with a line between them that can
// be dragged sideways to compare them. Works in any Markdown on the site: posts, album articles, photo write-ups.
//
//   <image-compare>
//
//   ![修圖前](./before.jpg)
//   ![修圖後](./after.jpg)
//
//   </image-compare>
//
// The first picture is left of the line, the second right of it; their alt texts become labels in the corners.
// This Markdown plugin (astro.config.mjs) turns the block into the finished markup at build time, so the pictures
// are already stacked when the page loads and Astro still optimizes them. src/scripts/image-compare.ts makes the
// line draggable; the styles are in src/styles/global.css.
import type { Html, Nodes } from 'mdast';
import type { MdastPluginDefinition, MdastVisitorContext } from 'satteri';

const OPEN = /^\s*<image-compare(?:\s[^>]*)?>/i;
const CLOSE = /<\/image-compare\s*>/i;
// Without blank lines around them, the pictures stay inside the HTML block as text, so find them there too.
const IMAGE = /!\[([^\]]*)\]\(\s*<?([^\s<>)]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;

type Picture = { url: string; alt: string };
type Found = { pictures: Picture[]; other: string; closed: boolean };

// The pictures in a node up to the closing tag, and the text of anything else, which would be lost.
function collect(node: Nodes, found: Found) {
  if (node.type === 'html' && !found.closed) {
    let html = node.value.replace(OPEN, '');
    const close = html.match(CLOSE);
    if (close) {
      found.closed = true;
      found.other += html.slice(close.index! + close[0].length);
      html = html.slice(0, close.index);
    }
    found.other += html.replace(IMAGE, (_, alt: string, url: string) => {
      found.pictures.push({ url, alt });
      return '';
    });
  } else if (node.type === 'image' && !found.closed) {
    found.pictures.push({ url: node.url, alt: node.alt ?? '' });
  } else if ('children' in node) {
    for (const child of node.children) collect(child, found);
  } else if (node.type !== 'break') {
    found.other += 'value' in node ? node.value : `[${node.type}]`;
  }
}

const span = (className: string, children: object[], props: Record<string, unknown> = {}) => ({
  type: 'imageCompareSpan',
  data: { hName: 'span', hProperties: { className: [className], ...props } },
  children,
});

const side = (className: string, { url, alt }: Picture) =>
  span(className, [
    { type: 'image', url, alt, title: null },
    ...(alt.trim() ? [span('ic-label', [{ type: 'text', value: alt.trim() }], { ariaHidden: 'true' })] : []),
  ]);

function warn(ctx: MdastVisitorContext, message: string) {
  const file = ctx.fileURL ? decodeURIComponent(ctx.fileURL.pathname) : '';
  console.warn(`<image-compare>：${message}${file ? `（${file}）` : ''}`);
}

export const imageCompare: MdastPluginDefinition = {
  name: 'image-compare',
  html(node: Html, ctx) {
    if (!OPEN.test(node.value)) return;
    const parent = ctx.parent(node);
    const start = ctx.indexOf(node);
    if (!parent || start === undefined) return;

    // From the opening tag through the sibling that closes it.
    const found: Found = { pictures: [], other: '', closed: false };
    let end = start;
    for (; end < parent.children.length; end++) {
      collect(parent.children[end] as Nodes, found);
      if (found.closed) break;
    }
    if (!found.closed) return warn(ctx, '找不到結尾的 </image-compare>');
    if (found.pictures.length !== 2) return warn(ctx, `要剛好兩張圖片，這裡有 ${found.pictures.length} 張`);
    if (found.other.trim()) return warn(ctx, `裡面只能放兩張圖片，多了「${found.other.trim().slice(0, 20)}」`);

    const [before, after] = found.pictures;
    const labels = [before.alt.trim(), after.alt.trim()];
    const compare = {
      type: 'imageCompare',
      data: { hName: 'image-compare' },
      children: [
        side('ic-before', before),
        side('ic-after', after),
        span('ic-handle', [], {
          role: 'slider',
          tabIndex: 0,
          ariaLabel: labels.every(Boolean) ? `比較「${labels[0]}」和「${labels[1]}」` : '比較兩張圖片',
          ariaValueMin: 0,
          ariaValueMax: 100,
          ariaValueNow: 50,
        }),
      ],
    };

    // Written on one line, it's all a paragraph of its own: replace the paragraph rather than nest in it.
    const whole = parent.type === 'paragraph' && start === 0 && end === parent.children.length - 1;
    if (whole) return ctx.replaceNode(parent, compare as never);
    ctx.replaceNode(node, compare as never);
    for (let i = start + 1; i <= end; i++) ctx.removeNode(parent.children[i]);
  },
};
