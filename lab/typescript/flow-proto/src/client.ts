// 作った HTML の中で動く小さなスクリプト。
// render.ts がこの関数の中身を HTML に埋め込むので、外の変数や import を使わない。

export type ClientLinkKind = 'navigate' | 'overlay' | 'back';

export interface ClientData {
  title: string;
  start: number;
  names: string[];
  links: { from: number; to: number | null; kind: ClientLinkKind }[];
}

export function flowProtoMain(doc: Document, win: Window): void {
  const dataEl = doc.getElementById('fp-data');
  if (dataEl === null) {
    return;
  }
  const data: ClientData = JSON.parse(dataEl.textContent ?? '{}');
  const screens = Array.from(doc.querySelectorAll<HTMLElement>('section.fp-screen'));
  const jumps = Array.from(doc.querySelectorAll<HTMLElement>('[data-fp-jump]'));
  const backdrop = doc.getElementById('fp-backdrop');
  const toast = doc.getElementById('fp-toast');
  const notesButton = doc.querySelector<HTMLElement>('[data-fp-action="notes"]');
  let toastTimer = 0;

  let current = data.start;
  let overlay: number | null = null;
  let past: number[] = [];

  const fromHash = /^#s(\d+)$/.exec(win.location.hash);
  if (fromHash !== null && Number(fromHash[1]) < screens.length) {
    current = Number(fromHash[1]);
  }

  const show = (): void => {
    screens.forEach((el, i) => {
      const isOverlay = i === overlay;
      el.hidden = !(i === current || isOverlay);
      el.classList.toggle('fp-overlay', isOverlay);
      if (i === current && overlay !== null) {
        el.setAttribute('inert', '');
      } else {
        el.removeAttribute('inert');
      }
    });
    if (backdrop !== null) {
      backdrop.hidden = overlay === null;
    }
    for (const el of jumps) {
      if (Number(el.getAttribute('data-fp-jump')) === current) {
        el.setAttribute('aria-current', 'page');
      } else {
        el.removeAttribute('aria-current');
      }
    }
    const top = overlay ?? current;
    doc.title = `${data.names[top] ?? ''} | ${data.title}`;
    try {
      win.history.replaceState(null, '', `#s${current}`);
    } catch {
      // file:// などで使えないときは、URL を変えないだけ
    }
    const heading = screens[top]?.querySelector<HTMLElement>('.fp-screen-title');
    heading?.focus();
  };

  const moveTo = (to: number): void => {
    past.push(current);
    current = to;
    overlay = null;
  };

  const goBack = (): void => {
    if (overlay !== null) {
      overlay = null;
      return;
    }
    const prev = past.pop();
    if (prev !== undefined) {
      current = prev;
    }
  };

  const follow = (index: number): void => {
    const link = data.links[index];
    if (link === undefined) {
      return;
    }
    if (link.kind === 'back' || link.to === null) {
      goBack();
    } else if (link.kind === 'overlay') {
      overlay = link.to;
    } else {
      moveTo(link.to);
    }
    show();
  };

  const say = (text: string): void => {
    if (toast === null) {
      return;
    }
    toast.textContent = text;
    toast.hidden = false;
    win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(() => {
      toast.hidden = true;
    }, 2000);
  };

  doc.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (target === null || typeof target.closest !== 'function') {
      return;
    }
    const el = target.closest('[data-fp-link],[data-fp-dummy],[data-fp-jump],[data-fp-action]');
    if (el === null) {
      if (target === backdrop) {
        overlay = null;
        show();
      }
      return;
    }
    const link = el.getAttribute('data-fp-link');
    const jump = el.getAttribute('data-fp-jump');
    const action = el.getAttribute('data-fp-action');
    if (link !== null) {
      follow(Number(link));
    } else if (jump !== null) {
      if (Number(jump) !== current || overlay !== null) {
        moveTo(Number(jump));
        show();
      }
    } else if (action === 'restart') {
      current = data.start;
      overlay = null;
      past = [];
      show();
    } else if (action === 'notes') {
      const hidden = doc.body.classList.toggle('fp-hide-notes');
      notesButton?.setAttribute('aria-pressed', String(!hidden));
    } else if (el.hasAttribute('data-fp-dummy')) {
      say('このボタンは、まだどこにもつながっていません');
    }
  });

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay !== null) {
      overlay = null;
      show();
    }
  });

  // フォームの送信で画面が読み直されないようにする
  doc.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  show();
}
