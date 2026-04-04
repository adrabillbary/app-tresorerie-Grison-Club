/* ============================================================
   APP – Navigation, Modal, Toast, Init
   ============================================================ */

/* ---------- Toast ---------- */
const Toast = {
  show(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${Utils.escape(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease forwards';
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, duration);
  },
};

/* ---------- YearPicker (dropdown personnalisé, 5 ans visibles) ---------- */
const YearPicker = {
  html(id, selected) {
    const now = new Date().getFullYear();
    const items = [];
    for (let y = now; y >= now - 9; y--) {
      items.push(`<div class="yp-item${y === selected ? ' active' : ''}" data-year="${y}">${y}</div>`);
    }
    return `
      <div class="yp-wrap" id="${id}">
        <button type="button" class="filter-select yp-btn">
          <span class="yp-val">${selected}</span><span class="yp-arrow">▾</span>
        </button>
        <div class="yp-list">${items.join('')}</div>
      </div>`;
  },

  init(id, onChange) {
    const wrap = document.getElementById(id);
    if (!wrap) return;
    const btn  = wrap.querySelector('.yp-btn');
    const list = wrap.querySelector('.yp-list');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = list.classList.contains('open');
      document.querySelectorAll('.yp-list.open').forEach(el => el.classList.remove('open'));
      if (!isOpen) list.classList.add('open');
    });

    wrap.querySelectorAll('.yp-item').forEach(item => {
      item.addEventListener('click', () => {
        const year = parseInt(item.dataset.year);
        wrap.querySelector('.yp-val').textContent = year;
        wrap.querySelectorAll('.yp-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        list.classList.remove('open');
        onChange(year);
      });
    });
  },

  getValue(id) {
    const wrap = document.getElementById(id);
    return wrap ? parseInt(wrap.querySelector('.yp-val').textContent) : new Date().getFullYear();
  },
};

// Fermer tous les YearPickers au clic en dehors
document.addEventListener('click', () => {
  document.querySelectorAll('.yp-list.open').forEach(el => el.classList.remove('open'));
});

/* ---------- Modal ---------- */
const Modal = {
  open(title, bodyHTML) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHTML;
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },
  close() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
    document.body.style.overflow = '';
  },
};

/* ---------- App (routing + init) ---------- */
const App = {
  currentPage: 'dashboard',
  _initialized: false,

  pages: {
    dashboard:    { module: () => Dashboard,    label: 'Tableau de bord' },
    transactions: { module: () => Transactions, label: 'Transactions' },
    members:      { module: () => Members,      label: 'Membres' },
    budget:       { module: () => Budget,       label: 'Budget' },
    reports:      { module: () => Reports,      label: 'Rapports' },
    settings:     { module: () => Settings,     label: 'Paramètres' },
  },

  navigate(page) {
    if (!this.pages[page]) return;

    // Update nav
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });

    // Hide all pages, show target
    document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    // Render module
    const mod = this.pages[page].module();
    if (mod && typeof mod.render === 'function') mod.render();

    this.currentPage = page;
    Modal.close();
  },

  init() {
    // Prevent double-init
    if (this._initialized) {
      this.navigate('dashboard');
      return;
    }
    this._initialized = true;

    // Sidebar navigation clicks
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.addEventListener('click', () => this.navigate(el.dataset.page));
    });

    // Sidebar toggle
    const toggleBtn = document.getElementById('sidebarToggle');
    const sidebar   = document.getElementById('sidebar');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }
    // Logo click also toggles sidebar when collapsed
    const logo = sidebar.querySelector('.logo');
    if (logo) {
      logo.addEventListener('click', () => {
        if (sidebar.classList.contains('collapsed')) {
          sidebar.classList.remove('collapsed');
        }
      });
    }

    // Modal close
    document.getElementById('modalClose').addEventListener('click', () => Modal.close());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === document.getElementById('modal-overlay')) Modal.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') Modal.close();
    });

    // Year badge
    const settings = DB.getSettings();
    const yearEl = document.getElementById('currentYear');
    if (yearEl) yearEl.textContent = settings.currentYear;

    // Initial render
    this.navigate('dashboard');
  },
};

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => Auth.init());
