(function () {
  if (window.__mothermetaWidgetLoaded) return;
  window.__mothermetaWidgetLoaded = true;

  var currentScript = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  var appUrl = (currentScript && currentScript.getAttribute('data-app-url')) || '';
  if (!appUrl && currentScript && currentScript.src) {
    try {
      var parsed = new URL(currentScript.src);
      var basePath = parsed.pathname.replace(/\/widget\.js$/i, '');
      appUrl = parsed.origin + basePath;
    } catch (e) {}
  }
  if (!appUrl) return;
  appUrl = appUrl.replace(/\/+$/, '');
  var appOrigin = appUrl;
  try {
    appOrigin = new URL(appUrl).origin;
  } catch (e) {}

  function init() {
    var host = document.createElement('div');
    host.id = 'mothermeta-ai-widget-host';
    host.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = [
      '<style>',
      '  * { box-sizing: border-box; margin: 0; padding: 0; }',
      '  .mm-launcher {',
      '    position: relative;',
      '    display: flex;',
      '    align-items: center;',
      '    gap: 10px;',
      '    background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%);',
      '    color: #ffffff;',
      '    border: none;',
      '    border-radius: 9999px;',
      '    padding: 12px 18px 12px 14px;',
      '    cursor: pointer;',
      '    box-shadow: 0 10px 28px rgba(79, 70, 229, 0.38), 0 2px 8px rgba(15, 23, 42, 0.16);',
      '    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease;',
      '    font-family: inherit;',
      '  }',
      '  .mm-launcher:hover {',
      '    transform: translateY(-2px) scale(1.03);',
      '    box-shadow: 0 14px 34px rgba(79, 70, 229, 0.48), 0 4px 12px rgba(15, 23, 42, 0.2);',
      '  }',
      '  .mm-launcher:active { transform: scale(0.97); }',
      '  .mm-icon-wrap {',
      '    width: 34px;',
      '    height: 34px;',
      '    border-radius: 9999px;',
      '    background: rgba(255, 255, 255, 0.18);',
      '    display: flex;',
      '    align-items: center;',
      '    justify-content: center;',
      '    flex-shrink: 0;',
      '  }',
      '  .mm-label {',
      '    display: flex;',
      '    flex-direction: column;',
      '    align-items: flex-start;',
      '    text-align: left;',
      '    line-height: 1.2;',
      '  }',
      '  .mm-title { font-size: 13px; font-weight: 700; letter-spacing: -0.01em; }',
      '  .mm-sub { font-size: 10px; font-weight: 500; opacity: 0.88; }',
      '  .mm-panel {',
      '    position: fixed;',
      '    bottom: 92px;',
      '    right: 24px;',
      '    width: 400px;',
      '    height: 600px;',
      '    max-width: calc(100vw - 32px);',
      '    max-height: calc(100vh - 120px);',
      '    background: #ffffff;',
      '    border-radius: 22px;',
      '    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(15, 23, 42, 0.08);',
      '    overflow: hidden;',
      '    opacity: 0;',
      '    pointer-events: none;',
      '    transform: translateY(14px) scale(0.97);',
      '    transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);',
      '  }',
      '  .mm-panel.open {',
      '    opacity: 1;',
      '    pointer-events: auto;',
      '    transform: translateY(0) scale(1);',
      '  }',
      '  .mm-iframe {',
      '    width: 100%;',
      '    height: 100%;',
      '    border: none;',
      '    display: block;',
      '    background: #ffffff;',
      '  }',
      '  @media (max-width: 640px) {',
      '    .mm-panel {',
      '      inset: 0;',
      '      width: 100vw;',
      '      height: 100dvh;',
      '      max-width: 100vw;',
      '      max-height: 100dvh;',
      '      border-radius: 0;',
      '    }',
      '  }',
      '</style>',
      '<div class="mm-panel" id="mm-panel" aria-hidden="true">',
      '  <iframe class="mm-iframe" id="mm-iframe" title="MotherMeta AI Voice Assistant" allow="microphone; autoplay; clipboard-write"></iframe>',
      '</div>',
      '<button class="mm-launcher" id="mm-launcher" type="button" aria-label="Open MotherMeta AI Voice Assistant">',
      '  <span class="mm-icon-wrap">',
      '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">',
      '      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>',
      '      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>',
      '      <line x1="12" x2="12" y1="19" y2="22"/>',
      '    </svg>',
      '  </span>',
      '  <span class="mm-label">',
      '    <span class="mm-title">Talk to Ananya</span>',
      '    <span class="mm-sub">MotherMeta AI</span>',
      '  </span>',
      '</button>'
    ].join('\n');

    var launcher = shadow.getElementById('mm-launcher');
    var panel = shadow.getElementById('mm-panel');
    var iframe = shadow.getElementById('mm-iframe');
    var isOpen = false;
    var loaded = false;

    function toggle(forceState) {
      isOpen = typeof forceState === 'boolean' ? forceState : !isOpen;
      if (isOpen && !loaded) {
        iframe.src = appUrl + '/embed';
        loaded = true;
      }
      panel.classList.toggle('open', isOpen);
      panel.setAttribute('aria-hidden', String(!isOpen));
    }

    launcher.addEventListener('click', function () {
      toggle();
    });

    window.addEventListener('message', function (event) {
      if (event.origin === appOrigin && event.data && event.data.type === 'MOTHERMETA_WIDGET_CLOSE') {
        toggle(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
