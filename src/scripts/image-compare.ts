// Makes the line of <image-compare> draggable. The markup is written at build time from Markdown by
// src/lib/image-compare.ts; the styles are in src/styles/global.css.
class ImageCompare extends HTMLElement {
  #abort?: AbortController;

  connectedCallback() {
    const handle = this.querySelector<HTMLElement>(':scope > .ic-handle');
    if (!handle) return;
    this.#abort = new AbortController();
    const { signal } = this.#abort;

    let pos = 50;
    const set = (to: number) => {
      pos = Math.min(100, Math.max(0, to));
      this.style.setProperty('--pos', `${pos}%`);
      handle.setAttribute('aria-valuenow', String(Math.round(pos)));
    };
    const at = (e: PointerEvent) => {
      const box = this.getBoundingClientRect();
      return ((e.clientX - box.left) / box.width) * 100;
    };

    // A mouse moves the line as soon as it's pressed. A finger moves it with a sideways drag or a tap, so that
    // swiping up and down over the pictures still scrolls the page (touch-action: pan-y).
    let pointer: number | undefined;
    let moved = false;
    let startX = 0;
    let startY = 0;
    this.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      this.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') {
        e.preventDefault();
        set(at(e));
        handle.focus({ preventScroll: true });
      }
    }, { signal });
    this.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer) return;
      if (!moved && e.pointerType !== 'mouse') {
        const dx = Math.abs(e.clientX - startX);
        if (dx < 4 || dx < Math.abs(e.clientY - startY)) return;
      }
      moved = true;
      set(at(e));
    }, { signal });
    this.addEventListener('pointerup', (e) => {
      if (e.pointerId !== pointer) return;
      if (!moved) set(at(e));
      pointer = undefined;
    }, { signal });
    this.addEventListener('pointercancel', () => (pointer = undefined), { signal });

    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 2;
      const to = ({
        ArrowLeft: pos - step,
        ArrowDown: pos - step,
        ArrowRight: pos + step,
        ArrowUp: pos + step,
        PageDown: pos - 10,
        PageUp: pos + 10,
        Home: 0,
        End: 100,
      } as Record<string, number>)[e.key];
      if (to === undefined) return;
      e.preventDefault();
      // On a photo's page ← → step through the album; here they move the line instead.
      e.stopPropagation();
      set(to);
    }, { signal });
  }

  disconnectedCallback() {
    this.#abort?.abort();
  }
}

if (!customElements.get('image-compare')) customElements.define('image-compare', ImageCompare);
