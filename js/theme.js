// Hell oder dunkel schon vor dem ersten Bild setzen. Maßgeblich ist die Einstellung in der Datenbank, hier liegt nur eine schnelle Kopie.
(() => {
  const KEY = 'klausurenkiller-aussehen', root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)'); let mode = 'auto';
  const apply = () => { const on = mode === 'on' || mode === 'auto' && mq.matches; root.dataset.night = on ? '1' : '0'; document.querySelector('meta[name=theme-color]').content = on ? '#1b1a1d' : '#FCF9EC'; };
  self.NIGHT = { get: () => mode, set: m => { mode = ['auto', 'on', 'off'].includes(m) ? m : 'auto'; apply(); try { localStorage.setItem(KEY, mode); } catch (e) { /* gilt dann ab dem Laden der Datenbank */ } } };
  try { mode = localStorage.getItem(KEY) || 'auto'; } catch (e) { /* Standard */ }
  apply(); mq.addEventListener('change', apply);
})();
