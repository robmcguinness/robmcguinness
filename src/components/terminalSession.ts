function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    document.documentElement.dataset.preferences = 'temporary';
  }
}

export function setTheme(theme: string) {
  document.documentElement.dataset.theme = theme;
  remember('rm3.theme', theme);
}

export function cycleTheme() {
  const themes = ['amber', 'ocean', 'violet'];
  const current = themes.indexOf(document.documentElement.dataset.theme ?? 'amber');
  const theme = themes[(current + 1) % themes.length];
  setTheme(theme);
  return theme;
}

function navigate(key: string) {
  const items = [
    ...document.querySelectorAll<HTMLElement>(
      'main a[href],main button,main h1,main h2,main #experience li',
    ),
  ].filter(
    (item) =>
      item.checkVisibility({ visibilityProperty: true }) && !item.classList.contains('sr-only'),
  );
  if (items.length === 0) {
    return;
  }
  const active = document.activeElement;
  const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
  const next = index === -1 && key === 'k' ? items.length - 1 : index + (key === 'j' ? 1 : -1);
  const target = items[Math.max(0, Math.min(items.length - 1, next))];
  if (!target.matches('button,a')) {
    target.tabIndex = -1;
  }
  target.focus();
}

export function setupKeyboard(input: HTMLInputElement) {
  const toggle = document.querySelector<HTMLButtonElement>('#shortcuts');
  if (!toggle) {
    return;
  }
  let enabled = document.documentElement.dataset.shortcuts !== 'off';
  let previous: HTMLElement | null = null;
  let progress = 0;
  const code = [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ];
  const update = () => {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Disable / and j/k shortcuts' : 'Enable / and j/k shortcuts';
    if (enabled) {
      input.setAttribute('aria-keyshortcuts', '/');
    } else {
      input.removeAttribute('aria-keyshortcuts');
    }
  };
  update();
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    progress = 0;
    remember('rm3.shortcuts', enabled ? 'on' : 'off');
    update();
  });

  input.addEventListener('focus', (event) => {
    const source = event.relatedTarget;
    if (!(source instanceof HTMLElement && source.closest('#term-shell'))) {
      previous = source instanceof HTMLElement ? source : null;
    }
  });

  function checkSequence(key: string) {
    progress = key === code[progress] ? progress + 1 : Number(key === code[0]);
    if (progress === code.length) {
      progress = 0;
      setTheme('crt');
      const status = document.querySelector('#theme-status');
      if (status) {
        status.textContent = 'CRT theme unlocked. Run theme to switch back.';
      }
    }
  }

  function handleKey(event: KeyboardEvent) {
    if (event.target === input && event.key === 'Escape') {
      const destination = previous ?? document.querySelector<HTMLElement>('#main-content');
      destination?.focus();
      return;
    }
    if (!enabled || document.querySelector('#mobile-menu-toggle[aria-expanded="true"]')) {
      return;
    }
    if (
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.matches('input,textarea,select'))
    ) {
      return;
    }
    checkSequence(event.key);
    if (event.key === '/') {
      event.preventDefault();
      input.focus();
    } else if (event.key === 'j' || event.key === 'k') {
      event.preventDefault();
      navigate(event.key);
    }
  }

  document.addEventListener('keydown', (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    handleKey(event);
  });
}
