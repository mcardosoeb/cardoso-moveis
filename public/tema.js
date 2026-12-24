// Aplica o tema antes de a página aparecer, para não piscar.
(function () {
  var t = null; try { t = localStorage.getItem('tema'); } catch (e) { /* sem armazenamento */ }
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = t;
})();
