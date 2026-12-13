/* SAT PWA: installation UI and registration only; no inventory/auth/storage access. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const root = new URL('../', script.src);
  const mode = window.matchMedia('(display-mode: standalone)');
  const app = document.getElementById('app');
  let deferredPrompt = null;
  let installed = false;
  let busy = false;
  const standalone = () => installed || mode.matches || navigator.standalone === true;
  const canInstall = () => window.isSecureContext && /^https?:$/.test(location.protocol);
  const helpText = () => {
    if (!canInstall()) return 'افتح رابط الموقع المنشور عبر HTTPS، أو شغّله على localhost للتثبيت. لا يمكن تثبيت التطبيق من ملف HTML محلي مباشرةً.';
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'على iPhone أو iPad: افتح الموقع في Safari، ثم اضغط مشاركة ← إضافة إلى الشاشة الرئيسية ← إضافة.';
    if (/Edg\//.test(navigator.userAgent)) return 'في Edge: افتح قائمة ⋯ ← المزيد من الأدوات ← التطبيقات ← تثبيت هذا الموقع كتطبيق. إذا كان مثبتاً بالفعل، اختر عرض التطبيقات.';
    if (/Android/.test(navigator.userAgent)) return 'افتح قائمة المتصفح ⋮ واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.';
    if (/Chrome\//.test(navigator.userAgent)) return 'في Chrome: افتح القائمة ⋮ ← البث والحفظ والمشاركة ← تثبيت الصفحة كتطبيق، أو استخدم أيقونة التثبيت في شريط العناوين.';
    return 'افتح الموقع في متصفح يدعم تثبيت تطبيقات الويب مثل Edge أو Chrome، أو استخدم إضافة إلى الشاشة الرئيسية إن كانت متاحة.';
  };
  function refresh() {
    if (!app) return;
    const panel = app.querySelector('.loginPage .loginPanel:not(.loginLoading)');
    if (!panel || !panel.querySelector('#cloudLogin')) return;
    let section = panel.querySelector('#satPwaInstall');
    if (standalone()) {
      if (section) section.remove();
      return;
    }
    if (!section) {
      section = document.createElement('div');
      section.id = 'satPwaInstall';
      section.className = 'satPwaInstall';
      section.innerHTML = `<button type="button" class="satPwaInstallButton" aria-describedby="satPwaInstallCaption" aria-controls="satPwaInstallHelp" aria-expanded="false"><img src="${new URL('assets/images/pwa/icon-192.png?v=2',root).href}" alt=""><span><strong>تثبيت تطبيق SAT</strong><small id="satPwaInstallCaption">وصول سريع إلى نظام المخزون من جهازك</small></span><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg></button><p id="satPwaInstallHelp" class="satPwaInstallHelp" role="status" hidden></p>`;
      const button = section.querySelector('button');
      const help = section.querySelector('p');
      const showHelp = (text) => { help.textContent = text; help.hidden = false; button.setAttribute('aria-expanded', 'true'); };
      button.addEventListener('click', async () => {
        if (busy || standalone()) return;
        if (!deferredPrompt) {
          if (!help.hidden) { help.hidden = true; button.setAttribute('aria-expanded','false'); }
          else showHelp(helpText());
          return;
        }
        const prompt = deferredPrompt;
        deferredPrompt = null;
        busy = true;
        button.disabled = true;
        try {
          await prompt.prompt();
          const choice = await prompt.userChoice;
          if (choice.outcome === 'accepted') { installed = true; refresh(); }
          else showHelp('تم إلغاء التثبيت. يمكنك المحاولة مرة أخرى من قائمة المتصفح.');
        } catch (error) {
          showHelp(helpText());
        } finally {
          busy = false;
          button.disabled = false;
        }
      });
      // Outside the login form; never submits or changes credentials.
      panel.append(section);
    }
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    refresh();
  });
  if (mode.addEventListener) mode.addEventListener('change', refresh);
  else if (mode.addListener) mode.addListener(refresh);
  if (app) {
    new MutationObserver(refresh).observe(app, { childList: true, subtree: true });
    refresh();
  }
  if (canInstall() && 'serviceWorker' in navigator) {
    const register = () => navigator.serviceWorker.register(new URL('sw.js', root), {
      scope: root.href,
      updateViaCache: 'none'
    }).catch(error => console.warn('[SAT PWA] Registration failed:', error));
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
})();
