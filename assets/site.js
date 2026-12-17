const clock = document.querySelector('#clock');
const localTime = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
function tick() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = localTime.format(now) + ' IST';
}
tick();
setInterval(tick, 15000);

const menu = document.querySelector('#menu');
const header = menu.closest('header');
const nav = header.querySelector('nav');
nav.id = 'navigation';
menu.setAttribute('aria-controls', nav.id);
menu.hidden = false;
header.classList.add('compact');
function expand(open) {
  menu.setAttribute('aria-expanded', String(open));
  header.classList.toggle('expanded', open);
}
menu.addEventListener('click', event => {
  const open = !header.classList.contains('expanded');
  expand(open);
  // In the compact layout the menu follows the links in DOM order.
  if (open && event.detail === 0) nav.querySelector('a').focus();
});
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) expand(false);
});
header.addEventListener('keydown', e => {
  if (e.key === 'Escape' && header.classList.contains('expanded')) {
    expand(false);
    menu.focus();
  }
});
header.addEventListener('focusout', e => {
  if (!header.contains(e.relatedTarget)) expand(false);
});
