/* ============================================================
   DATA LAYER – In-memory cache + Firestore persistence
   All getXxx() methods read from cache (synchronous).
   All saveXxx() methods write to cache AND Firestore (async fire-and-forget).
   ============================================================ */
const DB = {
  _clubId: null,
  _cache: {
    settings: null,
    transactions: null,
    members: null,
    budget: null,
    categories: null,
  },

  /* ---------- Firestore helpers ---------- */
  _docRef(name) {
    return db.collection('clubs').doc(this._clubId).collection('data').doc(name);
  },

  _saveToFirestore(name, data) {
    if (!this._clubId) return;
    this._docRef(name).set(data).catch(err => {
      console.error(`Firestore write error (${name}):`, err);
    });
  },

  /* ---------- Load all data from Firestore into cache ---------- */
  async loadFromFirestore(clubId) {
    this._clubId = clubId;
    const dataRef = db.collection('clubs').doc(clubId).collection('data');
    const snapshot = await dataRef.get();

    snapshot.forEach(doc => {
      const id = doc.id;
      const d = doc.data();
      if (id === 'settings') this._cache.settings = d;
      else if (id === 'transactions') this._cache.transactions = d.list || [];
      else if (id === 'members') this._cache.members = d.list || [];
      else if (id === 'budget') this._cache.budget = d.list || [];
      else if (id === 'categories') this._cache.categories = d.list || [];
    });
  },

  /* ---------- Clear cache on logout ---------- */
  clearCache() {
    this._clubId = null;
    this._cache = { settings: null, transactions: null, members: null, budget: null, categories: null };
  },

  /* ---------- Settings ---------- */
  getSettings() {
    const defaults = {
      clubName: 'Le Grison Club',
      treasurerName: '',
      presidentName: '',
      address: '',
      currentYear: new Date().getFullYear(),
      cotisationAnnuelle: 200000,
      defaultAdhesionFee: 50000,
      soldeInitial: 0,
      devise: 'GNF',
    };
    return { ...defaults, ...(this._cache.settings || {}) };
  },
  saveSettings(data) {
    this._cache.settings = data;
    this._saveToFirestore('settings', data);
  },

  /* ---------- Transactions ---------- */
  getTransactions() { return this._cache.transactions || []; },
  saveTransactions(data) {
    this._cache.transactions = data;
    this._saveToFirestore('transactions', { list: data });
  },
  addTransaction(tx) {
    const list = this.getTransactions();
    tx.id = Date.now().toString();
    tx.createdAt = new Date().toISOString();
    list.push(tx);
    this.saveTransactions(list);
    return tx;
  },
  updateTransaction(id, data) {
    const list = this.getTransactions().map(t => t.id === id ? { ...t, ...data } : t);
    this.saveTransactions(list);
  },
  deleteTransaction(id) {
    this.saveTransactions(this.getTransactions().filter(t => t.id !== id));
  },

  /* ---------- Members ---------- */
  getMembers() { return this._cache.members || []; },
  saveMembers(data) {
    this._cache.members = data;
    this._saveToFirestore('members', { list: data });
  },
  addMember(m) {
    const list = this.getMembers();
    m.id = Date.now().toString();
    m.createdAt = new Date().toISOString();
    list.push(m);
    this.saveMembers(list);
    return m;
  },
  updateMember(id, data) {
    const list = this.getMembers().map(m => m.id === id ? { ...m, ...data } : m);
    this.saveMembers(list);
  },
  deleteMember(id) {
    this.saveMembers(this.getMembers().filter(m => m.id !== id));
  },

  /* ---------- Budget ---------- */
  getBudget() { return this._cache.budget || []; },
  saveBudget(data) {
    this._cache.budget = data;
    this._saveToFirestore('budget', { list: data });
  },
  addBudgetLine(line) {
    const list = this.getBudget();
    line.id = Date.now().toString();
    list.push(line);
    this.saveBudget(list);
    return line;
  },
  updateBudgetLine(id, data) {
    const list = this.getBudget().map(l => l.id === id ? { ...l, ...data } : l);
    this.saveBudget(list);
  },
  deleteBudgetLine(id) {
    this.saveBudget(this.getBudget().filter(l => l.id !== id));
  },

  /* ---------- Categories ---------- */
  getCategories() {
    return this._cache.categories || [
      { id: '1', name: 'Cotisations', type: 'income', color: '#16a34a' },
      { id: '2', name: 'Subventions',  type: 'income', color: '#0891b2' },
      { id: '3', name: 'Dons',         type: 'income', color: '#7c3aed' },
      { id: '4', name: 'Événements',   type: 'income', color: '#d97706' },
      { id: '5', name: 'Autres recettes', type: 'income', color: '#64748b' },
      { id: '6', name: 'Fournitures',  type: 'expense', color: '#dc2626' },
      { id: '7', name: 'Location',     type: 'expense', color: '#ea580c' },
      { id: '8', name: 'Matériel',     type: 'expense', color: '#ca8a04' },
      { id: '9', name: 'Communication', type: 'expense', color: '#7c3aed' },
      { id: '10', name: 'Autres dép.', type: 'expense', color: '#9ca3af' },
    ];
  },
  saveCategories(data) {
    this._cache.categories = data;
    this._saveToFirestore('categories', { list: data });
  },
};

/* ============================================================
   UTILITY FUNCTIONS
   ============================================================ */
const Utils = {
  formatMoney(amount, devise = 'GNF') {
    const n = Number(amount) || 0;
    let formatted;
    if (devise === 'GNF') {
      formatted = n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    } else {
      formatted = n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    // Remplace les espaces insécables (\u202f, \u00a0) par un espace standard pour compatibilité PDF
    return formatted.replace(/\u202f|\u00a0/g, ' ') + ' ' + devise;
  },

  /* Format date fr */
  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('fr-FR');
  },

  /* Parse date to ISO */
  toISO(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toISOString();
  },

  /* Sanitize HTML */
  escape(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  /* Get current year */
  currentYear() { return new Date().getFullYear(); },

  /* Group by key */
  groupBy(arr, key) {
    return arr.reduce((acc, item) => {
      const k = item[key] || 'Autre';
      if (!acc[k]) acc[k] = [];
      acc[k].push(item);
      return acc;
    }, {});
  },

  /* Sum array by key */
  sum(arr, key) {
    return arr.reduce((s, item) => s + (Number(item[key]) || 0), 0);
  },

  /* Generate unique ID */
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); },

  /* Debounce */
  debounce(fn, ms = 300) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  },

  /* Today's date as YYYY-MM-DD */
  today() {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000; // offset in milliseconds
    const localISOTime = (new Date(d.getTime() - tzOffset)).toISOString().split('T')[0];
    return localISOTime;
  },

  /* Month name in French */
  monthName(num) {
    const names = ['Janvier','Février','Mars','Avril','Mai','Juin',
                   'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    return names[(num - 1) % 12];
  },
};
