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

    // Show success flash animation for success actions
    if (type === 'success') showSuccessFlash();
  },
};

/* ---------- Success flash animation ---------- */
function showSuccessFlash() {
  const existing = document.getElementById('successFlashOverlay');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.id = 'successFlashOverlay';
  overlay.className = 'success-flash-overlay';
  overlay.innerHTML = '<div class="success-flash-icon">✓</div>';
  document.body.appendChild(overlay);
  overlay.addEventListener('animationend', () => overlay.remove(), { once: true });
}

/* ---------- YearPicker (dropdown personnalisé, 5 ans visibles) ---------- */
const YearPicker = {
  html(id, selected) {
    const maxYear = new Date().getFullYear();
    const items = [];
    for (let y = maxYear; y >= 2017; y--) {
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
  confirm(title, message, confirmLabel, onConfirm, isDanger = false) {
    const btnClass = isDanger ? 'btn-danger' : 'btn-primary';
    const form = `
      <div style="font-size:14px;color:var(--gray-700);margin-bottom:24px;line-height:1.6">
        ${Utils.escape(message)}
      </div>
      <div class="form-actions" style="justify-content:flex-end">
        <button type="button" class="btn btn-outline" id="modalConfirmCancel">Annuler</button>
        <button type="button" class="btn ${btnClass}" id="modalConfirmOk">${Utils.escape(confirmLabel)}</button>
      </div>
    `;
    this.open(title, form);
    
    document.getElementById('modalConfirmCancel').onclick = () => this.close();
    document.getElementById('modalConfirmOk').onclick = () => {
      this.close();
      onConfirm();
    };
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
    if (!this.pages[page]) page = 'dashboard';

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
    window.location.hash = page;
    Modal.close();
  },

  init() {
    // Prevent double-init
    if (this._initialized) {
      const page = window.location.hash.substring(1) || 'dashboard';
      this.navigate(page);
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

    // Handle back/forward browser buttons
    window.addEventListener('hashchange', () => {
      const page = window.location.hash.substring(1) || 'dashboard';
      if (this.currentPage !== page) {
        this.navigate(page);
      }
    });

    // Initial render based on URL hash
    const initialPage = window.location.hash.substring(1) || 'dashboard';
    this.navigate(initialPage);
    updateOverdueBadge();
    checkBackupReminder();
  },
};

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => Auth.init());

/* ---------- Overdue badge (sidebar) ---------- */
function updateOverdueBadge() {
  const badge = document.getElementById('sidebarOverdueBadge');
  if (!badge) return;
  const settings = DB.getSettings();
  const year = settings.currentYear;
  const cotisation = settings.cotisationAnnuelle || 0;
  const currentMonth = new Date().getMonth() + 1;
  if (currentMonth <= 3) { badge.style.display = 'none'; return; }

  const members = DB.getMembers().filter(m => !m.year || Number(year) >= Number(m.year));
  let overdue = 0;
  members.forEach(m => {
    const paid = DB.getTransactions()
      .filter(t => t.memberId === m.id && new Date(t.date).getFullYear() === year && t.category === 'Cotisations')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    if (cotisation > 0 && paid < cotisation) overdue++;
  });

  if (overdue > 0) {
    badge.textContent = overdue;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

/* ---------- Backup reminder (every 30 days) ---------- */
function checkBackupReminder() {
  const KEY = 'grisson_last_backup_reminder';
  const INTERVAL_DAYS = 30;
  const last = parseInt(localStorage.getItem(KEY) || '0', 10);
  const now = Date.now();
  const daysSince = (now - last) / (1000 * 60 * 60 * 24);

  if (daysSince < INTERVAL_DAYS) return;

  const isFirstTime = last === 0;
  const daysText = isFirstTime 
    ? `Il est recommandé d'exporter régulièrement une copie de secours de vos données.`
    : `Cela fait plus de ${Math.floor(daysSince)} jours que vous n'avez pas exporté vos données.`;

  // Create banner
  const banner = document.createElement('div');
  banner.id = 'backupReminderBanner';
  banner.style.cssText = [
    'position:fixed', 'bottom:20px', 'left:50%', 'transform:translateX(-50%)',
    'z-index:9999', 'background:#1e293b', 'color:#f1f5f9',
    'padding:12px 20px', 'border-radius:12px',
    'box-shadow:0 8px 24px rgba(0,0,0,0.35)',
    'display:flex', 'align-items:center', 'gap:14px',
    'font-size:13px', 'max-width:520px', 'width:calc(100% - 40px)',
    'animation:slideIn 0.4s ease',
  ].join(';');

  banner.innerHTML = `
    <span style="font-size:22px;">💾</span>
    <span style="flex:1;line-height:1.4;">
      <strong>Rappel sauvegarde</strong><br>
      <span style="color:#94a3b8;font-size:12px;">${daysText}</span>
    </span>
    <button onclick="Settings.exportData(); document.getElementById('backupReminderBanner')?.remove(); localStorage.setItem('${KEY}', Date.now());"
      style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;">
      📤 Exporter
    </button>
    <button onclick="document.getElementById('backupReminderBanner')?.remove(); localStorage.setItem('${KEY}', Date.now());"
      style="background:transparent;border:1px solid #475569;color:#94a3b8;border-radius:8px;padding:7px 10px;font-size:12px;cursor:pointer;white-space:nowrap;">
      Plus tard
    </button>
  `;

  document.body.appendChild(banner);
}
