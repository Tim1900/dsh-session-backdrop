/**
 * session-strip — v5
 *
 * 三处修复：
 * 1. 🎨 按钮/面板：每次安装都先删干净再建新的（旧实例的点击闭包会失效，
 *    这正是"按钮点不开"的原因）。
 * 2. 标题：优先 document.title（DSH 会写成会话名），再退回标题页签/侧栏，
 *    并按会话 id 缓存，避免显示成 uuid。
 * 3. B 方案背景：给"聊天列"元素直接设 background-image（白色渐变蒙版 + 图片），
 *    背景天然在子元素之下，输入框白底卡片照常显示，不需要任何 z-index 技巧。
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-backdrop',
  factory() {
    const BG = '__BG_DATA_URL__';
    const STYLE_ID = 'dsh-session-backdrop';
    const STORE_KEY = 'dsh.session-strip.v7';
    const FRAME_ID = 'dsh-session-frame';
    const PILL_ID = 'dsh-session-pill';
    const PANEL_ID = 'dsh-session-strip-panel';
    const FAB_ID = 'dsh-session-strip-fab';
    const COLUMN_CLASS = 'dsh-bg-column';

    const PALETTE = [
      '#e5484d', '#f2555a', '#e07b39', '#d9a521', '#c4b000', '#46a758',
      '#12a594', '#0ea5b7', '#3b82f6', '#4f6bed', '#8b5cf6', '#a855f7',
      '#d6409f', '#e8558a', '#7a8899', '#334155',
    ];
    const EMOJIS = ['🌊', '🔧', '📚', '🧠', '🎯', '🌿', '⚡', '🪐'];

    const UI_LABELS = new Set([
      '对话', '轨迹', '上下文', '编队', '应用', '编辑', '设置', '插件', '插件市场',
      '自动化任务', '上下文洞察', '更多', '新会话', '默认工作区', '工作区', '聊天',
      'DeepSeek Harness', 'deepseek harness',
    ]);

    let state = loadState();
    let panel = null;
    let statusLine = null;
    let ctxRef = null;
    let sessionsService = null;
    let lastKey = '';
    let pendingTitle = { key: '', text: '' };
    let bleedNodes = [];
    let bleedCount = 0;
    let bleedPaneOk = false;
    let lastPanelError = '';
    const refs = {};
    let collapseTimer = 0;

    const CSS = [
      '[data-composer-card="true"]{background:var(--dsw-alias-bg-base, #ffffff) !important;',
      'border-radius:14px !important;box-shadow:0 2px 18px rgba(0,0,0,.10) !important;}',
      // 关键：fixed 让背景按"窗口尺寸"计算，否则滚动容器上 cover 会按整条内容高度算，
      // 结果只能看到图片的一小条。
      '.' + COLUMN_CLASS + '{background-repeat:no-repeat !important;background-attachment:fixed !important;}',
      '#' + FRAME_ID + '{position:fixed;inset:0;z-index:2147482990;pointer-events:none;',
      'border:6px solid transparent;box-sizing:border-box;}',
      '#' + PILL_ID + '{position:fixed;left:18px;bottom:18px;z-index:2147483000;pointer-events:none;',
      'max-width:46vw;padding:4px 10px;border-radius:999px;font:11px/1.4 system-ui,sans-serif;',
      'color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);white-space:nowrap;overflow:hidden;',
      'text-overflow:ellipsis;opacity:.95;}',
      '#' + PILL_ID + '[data-collapsed="true"]{padding:5px 7px;font-size:13px;max-width:60px;}',
      '#' + PANEL_ID + '{position:fixed;right:18px;bottom:62px;z-index:2147484000;width:300px;',
      'max-height:calc(100vh - 90px);overflow-y:auto;',
      'padding:12px 14px;border-radius:10px;background:rgba(24,24,28,.96);color:#f2f3f5;',
      'font:12px/1.6 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35);display:none;}',
      '#' + PANEL_ID + '[data-open="true"]{display:block;}',
      '#' + PANEL_ID + ' h4{margin:0 0 8px;font-size:12px;font-weight:600;opacity:.9;}',
      '#' + PANEL_ID + ' .switch{display:flex;align-items:center;gap:8px;margin:0 0 6px;}',
      '#' + PANEL_ID + ' .switch input{width:16px;height:16px;margin:0;}',
      '#' + PANEL_ID + ' .label{display:block;margin:10px 0 4px;opacity:.75;}',
      '#' + PANEL_ID + ' .sliderRow{display:flex;align-items:center;gap:8px;margin:6px 0;}',
      '#' + PANEL_ID + ' .sliderRow>label{flex:0 0 52px;margin:0;opacity:.75;white-space:nowrap;}',
      '#' + PANEL_ID + ' .sliderRow>input[type=range]{flex:1 1 auto;width:auto;min-width:0;margin:0;}',
      '#' + PANEL_ID + ' .sliderRow>.val{flex:0 0 34px;text-align:right;opacity:.65;',
      'font-variant-numeric:tabular-nums;}',
      '#' + PANEL_ID + ' .chips{display:flex;gap:6px;flex-wrap:wrap;}',
      '#' + PANEL_ID + ' .chip{width:26px;height:22px;border-radius:5px;cursor:pointer;',
      'border:2px solid transparent;}',
      '#' + PANEL_ID + ' .chip[data-on="true"]{border-color:#fff;}',
      '#' + PANEL_ID + ' .emoji{width:26px;height:26px;border-radius:5px;cursor:pointer;font-size:15px;',
      'line-height:1;background:rgba(255,255,255,.08);border:2px solid transparent;color:inherit;}',
      '#' + PANEL_ID + ' .emoji[data-on="true"]{border-color:#fff;}',
      '#' + PANEL_ID + ' .meta{margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.12);',
      'opacity:.65;word-break:break-all;font-size:11px;}',
      '#' + PANEL_ID + ' button.mb{margin-top:8px;width:100%;padding:5px;border-radius:6px;',
      'border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;font-size:12px;}',
      '#' + PANEL_ID + ' .posBtn{font-size:11px;padding:3px 8px;border-radius:6px;',
      'border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;}',
      '#' + PANEL_ID + ' .posBtn[data-on="true"]{background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.55);}',
      '#' + FAB_ID + '{position:fixed;right:18px;bottom:18px;z-index:2147484000;width:36px;height:36px;',
      'border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(24,24,28,.86);color:#f2f3f5;',
      'font-size:16px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;',
      'box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:auto;}',
      '#' + FAB_ID + ':hover{background:rgba(40,40,46,.95);}',
    ].join('');

    function ensureStyle() {
      if (document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]')) return;
      const el = document.createElement('style');
      el.dataset.pluginCss = STYLE_ID;
      el.textContent = CSS;
      document.head.appendChild(el);
    }

    function loadState() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
        return {
          enabled: parsed.enabled !== false,
          frame: parsed.frame !== false,
          frameAll: parsed.frameAll !== false,
          pill: parsed.pill !== false,
          image: parsed.image !== false,
          veil: typeof parsed.veil === 'number' ? parsed.veil : 0.72,
          sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
          titles: parsed.titles && typeof parsed.titles === 'object' ? parsed.titles : {},
          bleed: parsed.bleed === true,
          uiPos: typeof parsed.uiPos === 'string' ? parsed.uiPos : 'br',
        };
      } catch (error) {
        return { enabled: true, frame: true, frameAll: true, pill: true, image: true, veil: 0.72, sessions: {}, titles: {}, bleed: false, uiPos: 'br' };
      }
    }

    function saveState() {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } catch (error) {
        /* ignore */
      }
    }

    function cleanText(value) {
      return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function isSessionLike(text) {
      if (!text) return false;
      if (text.length < 2 || text.length > 80) return false;
      if (UI_LABELS.has(text)) return false;
      return true;
    }

    /**
     * 会话身份。
     * 0.3.x：会话根节点带 data-conversation-session={sessionId}；
     * 0.2.x：输入框里嵌 data-cm-context-bridge（已移除，保留以兼容旧版）。
     */
    function fromDomBridge() {
      const roots = document.querySelectorAll('[data-conversation-session]');
      for (const node of roots) {
        const id = cleanText(node.getAttribute('data-conversation-session'));
        if (id) return 'sid:' + id;
      }
      const legacy = document.querySelector('[data-cm-context-bridge]');
      if (legacy) {
        const raw = cleanText(legacy.getAttribute('data-cm-context-bridge'));
        if (raw) return raw;
      }
      return null;
    }

    /** 会话标题：旧版顶栏的 .xxx_title[data-scrolled] 在 0.3 已移除，直接返回空。 */
    function titleFromHeader() {
      return '';
    }

    function titleFromTab() {      const nodes = document.querySelectorAll('[role="tab"][aria-selected="true"], [role="tab"][data-state="active"]');
      for (const node of nodes) {
        const text = cleanText(node.textContent);
        if (isSessionLike(text)) return text;
      }
      return '';
    }

    function titleFromSidebar() {
      const selectors = ['[aria-current="page"]', '[aria-current="true"]', '[aria-selected="true"]', '[data-active="true"]'];
      const candidates = [];
      for (const selector of selectors) {
        document.querySelectorAll(selector).forEach(function collect(node) {
          const text = cleanText(node.textContent);
          if (isSessionLike(text)) candidates.push(text);
        });
      }
      candidates.sort(function byLength(a, b) {
        return b.length - a.length;
      });
      return candidates[0] || '';
    }

    function titleFromDocument() {
      const raw = cleanText(document.title).replace(/\s*[-–—|]\s*DeepSeek.*$/i, '');
      return isSessionLike(raw) ? raw : '';
    }

    function identity() {
      const key = fromDomBridge() || (function fallback() {
        const path = window.location.pathname + window.location.hash;
        return 'url:' + path;
      })();

      // 标题冻结：一旦为某个会话记下名字，就不再随鼠标/悬停变化
      const known = state.titles[key];
      if (known) return { key: key, title: known };

      // 标题来源优先级：侧栏选中项（会话名）→ 标签页 → 窗口标题
      const candidate = titleFromSidebar() || titleFromTab() || titleFromDocument() || '';
      if (!candidate) return { key: key, title: '' };

      // 连续两次读到同一文本才冻结，避免抓到悬停时闪现的临时文本
      if (pendingTitle.key === key && pendingTitle.text === candidate) {
        state.titles[key] = candidate;
        saveState();
        pendingTitle = { key: '', text: '' };
        return { key: key, title: candidate };
      }
      pendingTitle = { key: key, text: candidate };
      return { key: key, title: candidate };
    }

    function resetTitle(key) {
      if (state.titles[key]) {
        delete state.titles[key];
        saveState();
      }
      pendingTitle = { key: '', text: '' };
    }

    function hashIndex(text) {
      let hash = 0;
      for (let index = 0; index < text.length; index += 1) {
        hash = (hash * 31 + text.charCodeAt(index)) % 1000003;
      }
      return Math.abs(hash) % PALETTE.length;
    }

    function profileOf(info) {
      const saved = state.sessions[info.key] || {};
      return {
        color: saved.color || PALETTE[hashIndex(info.key)],
        emoji: saved.emoji || '',
        image: saved.image === true,
        veil: typeof saved.veil === 'number' ? saved.veil : state.veil,
        fit: saved.fit || 'cover',
        posX: saved.posX || 'center',
        posY: saved.posY || 'center',
        imageData: saved.imageData || '',
        frame: saved.frame !== false,
        brightness: typeof saved.brightness === 'number' ? saved.brightness : 1,
        contrast: typeof saved.contrast === 'number' ? saved.contrast : 1,
        saturation: typeof saved.saturation === 'number' ? saved.saturation : 1,
        blur: typeof saved.blur === 'number' ? saved.blur : 0,
        scale: typeof saved.scale === 'number' ? saved.scale : 100,
      };
    }

    /** 聊天消息列：最外层带 data-chat-flow 的元素（内部还有嵌套的同名属性）。 */
    function findFlowColumn() {
      const nodes = Array.prototype.slice.call(document.querySelectorAll('[data-chat-flow]'));
      for (const node of nodes) {
        const parent = node.parentElement;
        if (parent && !parent.closest('[data-chat-flow]')) return node;
      }
      return null;
    }

    /** 聊天面板：从输入框卡片往上，找第一个同时包含消息列的祖先（最内层）。 */
    function findChatPane() {
      const card = document.querySelector('[data-composer-card="true"]');
      const flow = findFlowColumn();
      if (!card || !flow) return null;
      let node = card.parentElement;
      for (let depth = 0; depth < 12 && node && node !== document.body; depth += 1) {
        if (node.contains(flow)) return node;
        node = node.parentElement;
      }
      return null;
    }

    function clearColumn() {
      document.querySelectorAll('.' + COLUMN_CLASS).forEach(function clear(node) {
        node.classList.remove(COLUMN_CLASS);
        node.style.backgroundImage = '';
        node.style.backgroundSize = '';
        node.style.backgroundPosition = '';
      });
    }

    /** 把亮度/对比度/饱和度/模糊烘进图片（CSS filter 会连文字一起糊）。 */
    const filterCache = new Map();
    const filterPending = new Set();

    function buildFilter(profile) {
      const parts = [];
      if (profile.brightness !== 1) parts.push('brightness(' + profile.brightness + ')');
      if (profile.contrast !== 1) parts.push('contrast(' + profile.contrast + ')');
      if (profile.saturation !== 1) parts.push('saturate(' + profile.saturation + ')');
      if (profile.blur > 0) parts.push('blur(' + profile.blur + 'px)');
      return parts.length === 0 ? 'none' : parts.join(' ');
    }

    function processImage(source, filter, key) {
      if (filterCache.has(key) || filterPending.has(key)) return;
      filterPending.add(key);
      const img = new Image();
      img.onload = function onLoad() {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const context = canvas.getContext('2d');
          context.filter = filter;
          context.drawImage(img, 0, 0);
          filterCache.set(key, canvas.toDataURL('image/jpeg', 0.82));
          if (filterCache.size > 12) {
            const first = filterCache.keys().next().value;
            filterCache.delete(first);
          }
        } catch (error) {
          /* ignore */
        }
        filterPending.delete(key);
        scheduleApply();
      };
      img.onerror = function onError() {
        filterPending.delete(key);
      };
      img.src = source;
    }

    function applyImage(profile) {
      clearColumn();
      clearBleed();
      if (!profile.image) return;
      const column = findFlowColumn();
      if (!column) return;

      const alpha = Math.min(0.95, Math.max(0, profile.veil));
      const veil = 'rgba(255,255,255,' + alpha.toFixed(2) + ')';
      const base = profile.imageData || BG;
      const filter = buildFilter(profile);
      const cacheKey = filter + '|' + base.slice(-64);

      let source = base;
      if (filter !== 'none') {
        if (filterCache.has(cacheKey)) {
          source = filterCache.get(cacheKey);
        } else {
          processImage(base, filter, cacheKey);
        }
      }
      const layer = 'linear-gradient(' + veil + ',' + veil + '), url("' + source + '")';
      const sizes = { cover: 'cover', contain: 'contain', stretch: '100% 100%' };
      const size = profile.scale !== 100
        ? profile.scale + '% auto'
        : (sizes[profile.fit] || 'cover');
      const position = (profile.posX || 'center') + ' ' + (profile.posY || 'center');

      // 通铺模式：只在一个容器上画图，子块透明 → 只有一层图，不会拼接
      const pane = findChatPane();
      bleedPaneOk = Boolean(pane);
      if (state.bleed && pane) {
        applyBleed(pane, layer, size, position);
        return;
      }

      // 默认模式：只涂消息列 + 它的滚动父级，输入框与状态栏保持原生白底
      const targets = [column];
      const scroller = column.parentElement;
      if (scroller && !scroller.closest('[data-chat-flow]')) targets.push(scroller);

      const unique = targets.filter(function dedupe(node, index) {
        return node && targets.indexOf(node) === index;
      });

      unique.forEach(function paint(node) {
        node.classList.add(COLUMN_CLASS);
        node.style.backgroundImage = layer;
        node.style.backgroundSize = size;
        node.style.backgroundPosition = position;
      });
    }

    /** 通铺：只涂聊天面板，其它容器设为透明（输入框卡片仍保留白底）。 */
    function applyBleed(pane, layer, size, position) {
      pane.classList.add(COLUMN_CLASS);
      pane.style.setProperty('background-image', layer, 'important');
      pane.style.setProperty('background-size', size, 'important');
      pane.style.setProperty('background-position', position, 'important');
      pane.style.setProperty('background-attachment', 'scroll', 'important');

      const card = document.querySelector('[data-composer-card="true"]');
      const flow = findFlowColumn();
      const candidates = [];

      // 消息列 → 面板之间的整条中间容器，全部要透明，否则会挡住底图
      let node = flow;
      while (node && node !== pane) {
        candidates.push(node);
        node = node.parentElement;
      }

      // 面板的直接子元素（状态栏等不在消息链上的）
      Array.prototype.forEach.call(pane.children, function collect(child) {
        candidates.push(child);
      });

      const dock = document.querySelector('[data-composer-dock="true"]');
      if (dock) candidates.push(dock);
      if (card && card.parentElement) candidates.push(card.parentElement);

      bleedCount = 0;
      candidates.forEach(function transparent(item) {
        if (!item || item === pane || item === card) return;
        // 只跳过输入框卡片本身（它有自己的白底），父级照样透明，
        // 否则"包含输入框的大容器"会继续挡住底图。
        if (bleedNodes.some(function seen(record) { return record.node === item; })) return;
        bleedNodes.push({
          node: item,
          bg: item.style.backgroundColor,
          bgImage: item.style.backgroundImage,
        });
        item.style.setProperty('background-color', 'transparent', 'important');
        item.style.setProperty('background-image', 'none', 'important');
        bleedCount += 1;
      });
    }

    function clearBleed() {
      bleedNodes.forEach(function restore(item) {
        item.node.style.backgroundColor = item.bg;
        item.node.style.backgroundImage = item.bgImage;
      });
      bleedNodes = [];
      bleedCount = 0;
    }

    function ensureNodes() {
      let frame = document.getElementById(FRAME_ID);
      if (!frame) {
        frame = document.createElement('div');
        frame.id = FRAME_ID;
        document.body.appendChild(frame);
      }
      return { frame: frame };
    }

    function apply() {
      try {
        applyInner();
      } catch (error) {
        try {
          console.error('[session-strip] apply failed', error);
        } catch (ignore) {
          /* ignore */
        }
      }
    }

    /** 插件按钮与面板的位置预设（都不太容易挡住内容）。 */
    const UI_POSITIONS = [
      { id: 'br', label: '右下角' },
      { id: 'mr', label: '右侧中部' },
      { id: 'tr', label: '右上角' },
      { id: 'bl', label: '左下角' },
      { id: 'tl', label: '左上角' },
      { id: 'ml', label: '左侧中部' },
    ];

    function positionStyles(id) {
      switch (id) {
        case 'mr':
          return { fab: { right: '18px', top: '50%', transform: 'translateY(-50%)' },
                   panel: { right: '62px', top: '50%', transform: 'translateY(-50%)' } };
        case 'tr':
          return { fab: { right: '18px', top: '56px' }, panel: { right: '18px', top: '100px' } };
        case 'bl':
          return { fab: { left: '18px', bottom: '18px' }, panel: { left: '18px', bottom: '62px' } };
        case 'tl':
          return { fab: { left: '18px', top: '56px' }, panel: { left: '18px', top: '100px' } };
        case 'ml':
          return { fab: { left: '18px', top: '50%', transform: 'translateY(-50%)' },
                   panel: { left: '62px', top: '50%', transform: 'translateY(-50%)' } };
        default:
          return { fab: { right: '18px', bottom: '18px' }, panel: { right: '18px', bottom: '62px' } };
      }
    }

    function applyUiPosition() {
      const spec = positionStyles(state.uiPos);
      const fab = document.getElementById(FAB_ID);
      const pnl = document.getElementById(PANEL_ID);
      [fab, pnl].forEach(function reset(el) {
        if (!el) return;
        el.style.left = '';
        el.style.right = '';
        el.style.top = '';
        el.style.bottom = '';
        el.style.transform = '';
      });
      if (fab) Object.keys(spec.fab).forEach(function set(key) { fab.style[key] = spec.fab[key]; });
      if (pnl) Object.keys(spec.panel).forEach(function set(key) { pnl.style[key] = spec.panel[key]; });
    }

    function applyInner() {
      const nodes = ensureNodes();
      applyUiPosition();
      const info = identity();
      const profile = profileOf(info);
      const label = info.title || info.key;

      // 会话切换：立刻重绘，不再等防抖
      const changed = info.key !== lastKey;
      if (changed) {
        lastKey = info.key;
        window.clearTimeout(applyTimer);
      }

      if (!state.enabled) {
        nodes.frame.style.borderColor = 'transparent';
        clearColumn();
        return;
      }

      nodes.frame.style.borderColor = state.frameAll && profile.frame ? profile.color : 'transparent';

      applyImage(profile);
      syncControls(profile);
    }

    /** 把面板控件同步成"当前会话"的配置（切会话时勾选框/滑块都会跟着变）。 */
    function syncControls(profile) {
      if (!panel) return;
      if (refs.imgToggle) refs.imgToggle.checked = profile.image;
      if (refs.frameToggle) refs.frameToggle.checked = profile.frame;
      if (refs.frameAllToggle) refs.frameAllToggle.checked = state.frameAll;
      if (refs.veilInput) refs.veilInput.value = String(profile.veil);
      if (refs.veilValue) refs.veilValue.textContent = String(profile.veil);
      if (refs.fitSelect) refs.fitSelect.value = profile.fit;
      if (refs.posSelect) refs.posSelect.value = profile.posY;
      if (refs.posXSelect) refs.posXSelect.value = profile.posX;
      if (refs.sliders) {
        Object.keys(refs.sliders).forEach(function sync(key) {
          const item = refs.sliders[key];
          item.input.value = String(profile[key]);
          item.value.textContent = Number(profile[key]).toFixed(item.digits);
        });
      }
      if (refs.colorInput) refs.colorInput.value = profile.color;
      if (refs.bleedInfo) {
        refs.bleedInfo.textContent = !state.bleed
          ? '通铺：关闭'
          : bleedPaneOk
            ? '通铺：已定位面板，透明 ' + bleedCount + ' 层'
            : '通铺：未找到面板容器（仍按普通模式显示）';
      }
    }

    /** 图片文件 → 压缩后的 dataURL（宽 ≤1600，JPEG 0.82） */
    function fileToDataUrl(file) {
      return new Promise(function run(resolve, reject) {
        const reader = new FileReader();
        reader.onerror = function onError() {
          reject(new Error('read failed'));
        };
        reader.onload = function onLoad() {
          const img = new Image();
          img.onerror = function onImageError() {
            reject(new Error('decode failed'));
          };
          img.onload = function onImageLoad() {
            const maxWidth = 1600;
            const scale = Math.min(1, maxWidth / img.width);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
    }

    let applyTimer = 0;
    function scheduleApply() {
      window.clearTimeout(applyTimer);
      applyTimer = window.setTimeout(apply, 60);
    }

    function togglePanel() {
      if (!panel) {
        window.alert('面板构建失败：' + (lastPanelError || '未知错误'));
        return;
      }
      const open = panel.getAttribute('data-open') === 'true';
      const next = !open;
      panel.setAttribute('data-open', next ? 'true' : 'false');
      // 双重保险：属性可能被样式覆盖，直接写内联样式
      panel.style.display = next ? 'block' : 'none';
      panel.style.zIndex = '2147484000';
      apply();
    }

    function buildPanel() {
      const box = document.createElement('div');
      box.id = PANEL_ID;
      box.setAttribute('data-open', 'false');
      box.style.display = 'none';
      box.style.zIndex = '2147484000';

      const title = document.createElement('h4');
      title.textContent = '会话标识';
      box.appendChild(title);

      function addSwitch(labelText, getter, setter) {
        const row = document.createElement('label');
        row.className = 'switch';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = getter();
        input.addEventListener('change', function onChange() {
          setter(input.checked);
          saveState();
          apply();
        });
        row.appendChild(input);
        const span = document.createElement('span');
        span.textContent = labelText;
        row.appendChild(span);
        box.appendChild(row);
      }

      addSwitch('启用标识', () => state.enabled, (value) => {
        state.enabled = value;
      });

      const posLabel = document.createElement('span');
      posLabel.className = 'label';
      posLabel.textContent = '按钮位置';
      box.appendChild(posLabel);

      const posRow = document.createElement('div');
      posRow.className = 'chips';
      const posButtons = [];
      UI_POSITIONS.forEach(function makePos(pos) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'posBtn';
        btn.textContent = pos.label;
        btn.dataset.pos = pos.id;
        btn.setAttribute('data-on', state.uiPos === pos.id ? 'true' : 'false');
        btn.addEventListener('click', function onClick() {
          state.uiPos = pos.id;
          saveState();
          applyUiPosition();
          posButtons.forEach(function mark(b) {
            b.setAttribute('data-on', b.dataset.pos === state.uiPos ? 'true' : 'false');
          });
        });
        posButtons.push(btn);
        posRow.appendChild(btn);
      });
      box.appendChild(posRow);

      addSwitch('整片通铺（实验·输入框下方也铺）', () => state.bleed, (value) => {
        state.bleed = value;
      });

      const bleedInfo = document.createElement('div');
      bleedInfo.style.cssText = 'margin:0 0 8px 24px;font-size:11px;opacity:.6;';
      bleedInfo.textContent = '通铺：关闭';
      refs.bleedInfo = bleedInfo;
      box.appendChild(bleedInfo);

      // 四边色框：全部会话总开关（关 = 全部隐藏；开 = 全部开启，含之前单独关掉的会话）
      const frameAllRow = document.createElement('label');
      frameAllRow.className = 'switch';
      const frameAllToggle = document.createElement('input');
      frameAllToggle.type = 'checkbox';
      frameAllToggle.checked = state.frameAll;
      refs.frameAllToggle = frameAllToggle;
      frameAllToggle.addEventListener('change', function onChange() {
        state.frameAll = frameAllToggle.checked;
        if (frameAllToggle.checked) {
          Object.keys(state.sessions).forEach(function (key) {
            const entry = state.sessions[key];
            if (entry && entry.frame === false) entry.frame = true;
          });
        }
        saveState();
        apply();
      });
      frameAllRow.appendChild(frameAllToggle);
      const frameAllText = document.createElement('span');
      frameAllText.textContent = '四边色框 · 全部会话总开关';
      frameAllRow.appendChild(frameAllText);
      box.appendChild(frameAllRow);

      // 四边色框：按会话独立开关
      const frameRow = document.createElement('label');
      frameRow.className = 'switch';
      const frameToggle = document.createElement('input');
      frameToggle.type = 'checkbox';
      frameToggle.checked = profileOf(identity()).frame;
      refs.frameToggle = frameToggle;
      frameToggle.addEventListener('change', function onChange() {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.frame = frameToggle.checked;
        state.sessions[info.key] = entry;
        saveState();
        apply();
      });
      frameRow.appendChild(frameToggle);
      const frameText = document.createElement('span');
      frameText.textContent = '四边色框（对当前会话）';
      frameRow.appendChild(frameText);
      box.appendChild(frameRow);

      const imgRow = document.createElement('label');
      imgRow.className = 'switch';
      const imgToggle = document.createElement('input');
      imgToggle.type = 'checkbox';
      imgToggle.checked = profileOf(identity()).image;
      refs.imgToggle = imgToggle;
      imgToggle.addEventListener('change', function onChange() {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.image = imgToggle.checked;
        state.sessions[info.key] = entry;
        saveState();
        apply();
      });
      imgRow.appendChild(imgToggle);
      const imgText = document.createElement('span');
      imgText.textContent = '聊天区背景图（对当前会话）';
      imgRow.appendChild(imgText);
      box.appendChild(imgRow);

      // 换图片：按会话保存，压缩到 1600px 宽后存 localStorage
      const picRow = document.createElement('div');
      picRow.style.margin = '6px 0 2px';
      const picInput = document.createElement('input');
      picInput.type = 'file';
      picInput.accept = 'image/*';
      picInput.style.width = '100%';
      picInput.style.fontSize = '11px';
      picInput.addEventListener('change', function onChange() {
        const file = picInput.files && picInput.files[0];
        if (!file) return;
        fileToDataUrl(file).then(function done(dataUrl) {
          const info = identity();
          const entry = state.sessions[info.key] || {};
          entry.imageData = dataUrl;
          entry.image = true;
          state.sessions[info.key] = entry;
          saveState();
          apply();
        }).catch(function fail() {
          window.alert('读取图片失败');
        });
      });
      picRow.appendChild(picInput);
      box.appendChild(picRow);

      const picReset = document.createElement('button');
      picReset.type = 'button';
      picReset.className = 'mb';
      picReset.textContent = '恢复默认图片';
      picReset.addEventListener('click', function onClick() {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        delete entry.imageData;
        state.sessions[info.key] = entry;
        saveState();
        picInput.value = '';
        apply();
      });
      box.appendChild(picReset);

      // 数值型调整：统一「标签 + 滑块 + 数值」一行布局，全部按会话保存
      refs.sliders = {};
      function addSlider(labelText, key, min, max, step, digits) {
        const row = document.createElement('div');
        row.className = 'sliderRow';

        const label = document.createElement('label');
        label.textContent = labelText;
        row.appendChild(label);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);
        input.value = String(profileOf(identity())[key]);
        row.appendChild(input);

        const value = document.createElement('span');
        value.className = 'val';
        value.textContent = Number(input.value).toFixed(digits || 0);
        row.appendChild(value);

        input.addEventListener('input', function onInput() {
          const info = identity();
          const entry = state.sessions[info.key] || {};
          entry[key] = Number(input.value);
          state.sessions[info.key] = entry;
          saveState();
          value.textContent = Number(input.value).toFixed(digits || 0);
          apply();
        });

        box.appendChild(row);
        refs.sliders[key] = { input: input, value: value, digits: digits || 0 };
        return refs.sliders[key];
      }

      addSlider('淡化', 'veil', 0, 0.95, 0.01, 2);
      refs.veilInput = refs.sliders.veil.input;
      refs.veilValue = refs.sliders.veil.value;

      function addSelect(labelText, options, getter, setter) {
        const label = document.createElement('label');
        label.textContent = labelText;
        box.appendChild(label);
        const select = document.createElement('select');
        select.style.width = '100%';
        select.style.marginTop = '2px';
        options.forEach(function add(option) {
          const item = document.createElement('option');
          item.value = option.value;
          item.textContent = option.label;
          select.appendChild(item);
        });
        select.value = getter();
        select.addEventListener('change', function onChange() {
          setter(select.value);
          saveState();
          apply();
        });
        box.appendChild(select);
        return select;
      }

      const fitSelect = addSelect('显示方式', [
        { value: 'cover', label: '铺满（会裁切）' },
        { value: 'contain', label: '完整显示（留白）' },
        { value: 'stretch', label: '拉伸填满（会变形）' },
      ], () => profileOf(identity()).fit, (value) => {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.fit = value;
        state.sessions[info.key] = entry;
      });
      refs.fitSelect = fitSelect;

      const posSelect = addSelect('垂直位置', [
        { value: 'top', label: '顶部' },
        { value: 'center', label: '居中' },
        { value: 'bottom', label: '底部' },
      ], () => profileOf(identity()).posY, (value) => {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.posY = value;
        state.sessions[info.key] = entry;
      });
      refs.posSelect = posSelect;

      const posXSelect = addSelect('水平位置', [
        { value: 'left', label: '靠左' },
        { value: 'center', label: '居中' },
        { value: 'right', label: '靠右' },
      ], () => profileOf(identity()).posX, (value) => {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.posX = value;
        state.sessions[info.key] = entry;
      });
      refs.posXSelect = posXSelect;

      addSlider('亮度', 'brightness', 0.3, 1.8, 0.01, 2);
      addSlider('对比度', 'contrast', 0.5, 1.8, 0.01, 2);
      addSlider('饱和度', 'saturation', 0, 2, 0.01, 2);
      addSlider('模糊', 'blur', 0, 20, 0.5, 1);
      addSlider('缩放 %', 'scale', 50, 250, 1, 0);

      const colorLabel = document.createElement('span');
      colorLabel.className = 'label';
      colorLabel.textContent = '颜色（当前会话）';
      box.appendChild(colorLabel);

      const chips = document.createElement('div');
      chips.className = 'chips';
      const colorButtons = [];
      PALETTE.forEach(function makeColor(color) {
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.style.background = color;
        chip.dataset.color = color;
        chip.addEventListener('click', function onClick() {
          const info = identity();
          const entry = state.sessions[info.key] || {};
          entry.color = color;
          state.sessions[info.key] = entry;
          saveState();
          syncChips();
          apply();
        });
        chips.appendChild(chip);
        colorButtons.push(chip);
      });
      box.appendChild(chips);

      // 自定义颜色（取色器）
      const customRow = document.createElement('div');
      customRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:6px;';
      const customInput = document.createElement('input');
      customInput.type = 'color';
      customInput.style.cssText = 'width:34px;height:22px;padding:0;border:none;background:transparent;cursor:pointer;';
      customInput.value = profileOf(identity()).color;
      refs.colorInput = customInput;
      customInput.addEventListener('input', function onInput() {
        const info = identity();
        const entry = state.sessions[info.key] || {};
        entry.color = customInput.value;
        state.sessions[info.key] = entry;
        saveState();
        syncChips();
        apply();
      });
      customRow.appendChild(customInput);
      const customText = document.createElement('span');
      customText.textContent = '自定义颜色';
      customRow.appendChild(customText);
      box.appendChild(customRow);

      const emojiButtons = [];

      function syncChips() {
        const info = identity();
        const saved = state.sessions[info.key] || {};
        const activeColor = saved.color || PALETTE[hashIndex(info.key)];
        colorButtons.forEach(function mark(chip) {
          chip.setAttribute('data-on', chip.dataset.color === activeColor ? 'true' : 'false');
        });
        emojiButtons.forEach(function mark(button) {
          button.setAttribute('data-on', button.dataset.emoji === (saved.emoji || '') ? 'true' : 'false');
        });
        syncControls(profileOf(info));
      }

      const refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.className = 'mb';
      refresh.textContent = '重新识别并刷新';
      refresh.addEventListener('click', function onClick() {
        resetTitle(identity().key);
        apply();
        syncChips();
      });
      box.appendChild(refresh);

      syncChips();
      return box;
    }

    function rebuildChrome() {
      // 彻底清理旧实例：残留按钮的点击闭包已失效，这正是"按钮点不开"的原因
      document.querySelectorAll('#' + FAB_ID).forEach(function drop(node) {
        node.remove();
      });
      const oldPanel = document.getElementById(PANEL_ID);
      if (oldPanel) oldPanel.remove();
      panel = null;

      // 先建按钮：即使面板构建失败，按钮也要能用（这是唯一的自救入口）
      const fab = document.createElement('button');
      fab.id = FAB_ID;
      fab.type = 'button';
      fab.title = '会话标识设置';
      fab.textContent = '🎨';
      // 点击由 window 捕获阶段的 pointerdown 处理（避免被其它元素拦截）
      document.body.appendChild(fab);

      try {
        panel = buildPanel();
        document.body.appendChild(panel);
      } catch (error) {
        panel = null;
        lastPanelError = String(error && error.message ? error.message : error);
        try {
          console.error('[session-strip] panel build failed', error);
        } catch (ignore) {
          /* ignore */
        }
      }
    }

    function isShortcut(event) {
      if (!event.ctrlKey || !event.altKey || !event.shiftKey || event.metaKey) return false;
      const key = (event.key || '').toLowerCase();
      return key === 'b' || event.code === 'KeyB';
    }

    return {
      inject: [],
      apply(ctx) {
        ctxRef = ctx;
        ctx.effect(function install() {
          try {
            sessionsService = ctx.sessions;
          } catch (error) {
            sessionsService = null;
          }

          ensureStyle();
          rebuildChrome();
          apply();

          const timer = window.setInterval(scheduleApply, 400);

          function onKeyDown(event) {
            if (!isShortcut(event)) return;
            event.preventDefault();
            event.stopPropagation();
            togglePanel();
          }
          window.addEventListener('keydown', onKeyDown, true);

          // 捕获阶段拦截指针事件：右下角可能有别的元素吃掉 click，
          // 但捕获阶段在 window 上先执行，只要命中按钮就切换面板。
          function onPointerDownCapture(event) {
            const target = event.target;
            if (!target || typeof target.closest !== 'function') return;
            if (!target.closest('#' + FAB_ID)) return;
            event.preventDefault();
            event.stopPropagation();
            togglePanel();
          }
          window.addEventListener('pointerdown', onPointerDownCapture, true);

          try {
            console.info('[session-strip] v5 ready');
          } catch (error) {
            /* ignore */
          }

          return function dispose() {
            window.clearInterval(timer);
            window.clearTimeout(applyTimer);
            window.clearTimeout(collapseTimer);
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('pointerdown', onPointerDownCapture, true);
            const node = document.getElementById(PANEL_ID);
            if (node) node.remove();
            const fab = document.getElementById(FAB_ID);
            if (fab) fab.remove();
            [FRAME_ID, PILL_ID].forEach(function drop(id) {
              const item = document.getElementById(id);
              if (item) item.remove();
            });
            clearBleed();
            clearColumn();
          };
        }, 'session-strip: identity + per-session color/emoji/background');
      },
    };
  },
});
