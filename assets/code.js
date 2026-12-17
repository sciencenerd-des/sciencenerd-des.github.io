// Keep every source file usable as a native disclosure without JavaScript.
export function enhanceCode(section) {
  if (!section) return;
  const list = document.createElement('div');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Code by tool');
  const tabs = [], panels = [];
  function select(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
  }
  section.querySelectorAll('details').forEach((details, i) => {
    const tab = document.createElement('button');
    const panel = document.createElement('div');
    tab.id = 'tool-' + i;
    panel.id = 'source-' + i;
    tab.textContent = details.querySelector('summary').textContent;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    panel.append(...details.querySelectorAll('article'));
    details.replaceWith(panel);
    tabs.push(tab);
    panels.push(panel);
    list.append(tab);
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      const n = tabs.length;
      const next = {ArrowRight:(i+1)%n, ArrowLeft:(i+n-1)%n, Home:0, End:n-1}[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });
    for (const source of panel.children) {
      const copy = document.createElement('button');
      copy.className = 'csv-button';
      copy.textContent = 'Copy';
      copy.setAttribute('aria-live','polite');
      source.querySelector('header').append(copy);
      copy.onclick = async () => {
        const code = source.querySelector('code');
        try {
          await navigator.clipboard.writeText(code.textContent);
          copy.textContent = 'Copied';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          copy.textContent = 'Selected · copy manually';
        }
        setTimeout(() => copy.textContent = 'Copy', 2400);
      };
    }
  });
  panels[0].before(list);
  const requested=new URL(location.href).searchParams.get('tool');
  select(Math.max(0,tabs.findIndex(tab=>tab.textContent===requested)));
}
