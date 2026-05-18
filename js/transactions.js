/* ============================================================
   TRANSACTIONS PAGE
   ============================================================ */
const Transactions = {
  filter: { search: '', type: 'all', category: 'all', month: 'all', personType: 'all', dateFrom: '', dateTo: '' },
  _mp: { members: [], selectedId: null },
  _page: 1,
  _pageSize: 20,

  render() {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';
    const cats = DB.getCategories();

    const el = document.getElementById('page-transactions');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Transactions</div>
          <div class="page-subtitle">Exercice ${year}</div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-success" onclick="Transactions.openForm()">＋ Nouvelle transaction</button>
        </div>
      </div>

      <!-- Summary bar -->
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px" id="txSummary"></div>

      <!-- Filters -->
      <div class="card" style="margin-bottom:16px;padding:12px 16px">
        <div class="toolbar" style="margin-bottom:0">
          <div class="search-box">
            <span class="search-icon">🔍</span>
            <input type="text" placeholder="Rechercher un libellé…" id="txSearch" />
          </div>
          <select class="filter-select" id="txTypeFilter">
            <option value="all">Tous les types</option>
            <option value="income">Recettes</option>
            <option value="expense">Dépenses</option>
          </select>
          <select class="filter-select" id="txCatFilter">
            <option value="all">Toutes catégories</option>
            ${cats.map(c => `<option value="${Utils.escape(c.name)}">${Utils.escape(c.name)}</option>`).join('')}
          </select>
          <select class="filter-select" id="txMonthFilter">
            <option value="all">Tous les mois</option>
            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `<option value="${m}">${Utils.monthName(m)}</option>`).join('')}
          </select>
          <select class="filter-select" id="txPersonFilter">
            <option value="all">Toutes les personnes</option>
            <option value="member">Membres uniquement</option>
            <option value="external">Personnes externes</option>
          </select>
          <input type="date" class="filter-select" id="txDateFrom" style="padding:6px 8px;font-size:12px;max-width:140px;" title="Date début" />
          <span style="font-size:11px;color:var(--gray-400);">→</span>
          <input type="date" class="filter-select" id="txDateTo" style="padding:6px 8px;font-size:12px;max-width:140px;" title="Date fin" />
          <button class="btn btn-outline btn-sm" onclick="Transactions.resetFilters()">Réinitialiser</button>
          <button class="btn btn-outline btn-sm" onclick="Transactions.exportCSV()">📥 Export CSV</button>
        </div>
      </div>

      <!-- Table -->
      <div class="card">
        <div class="table-container" id="txTable"></div>
      </div>
    `;

    this._bindFilters();
    this._renderSummary(year, devise);
    this._renderTable(year, devise);
  },

  _bindFilters() {
    const searchEl   = document.getElementById('txSearch');
    const typeEl     = document.getElementById('txTypeFilter');
    const catEl      = document.getElementById('txCatFilter');
    const monthEl    = document.getElementById('txMonthFilter');
    const personEl   = document.getElementById('txPersonFilter');
    const dateFromEl = document.getElementById('txDateFrom');
    const dateToEl   = document.getElementById('txDateTo');

    const refresh = () => {
      this.filter.search     = searchEl.value.toLowerCase();
      this.filter.type       = typeEl.value;
      this.filter.category   = catEl.value;
      this.filter.month      = monthEl.value;
      this.filter.personType = personEl.value;
      this.filter.dateFrom   = dateFromEl.value;
      this.filter.dateTo     = dateToEl.value;
      // If date range is used, auto-clear month filter
      if (this.filter.dateFrom || this.filter.dateTo) {
        monthEl.value = 'all';
        this.filter.month = 'all';
      }
      this._page = 1;
      const settings = DB.getSettings();
      this._renderSummary(settings.currentYear, settings.devise || 'GNF');
      this._renderTable(settings.currentYear, settings.devise || 'GNF');
    };

    searchEl.addEventListener('input', Utils.debounce(refresh));
    typeEl.addEventListener('change', refresh);
    catEl.addEventListener('change', refresh);
    monthEl.addEventListener('change', () => {
      // If month is selected, clear date range
      if (monthEl.value !== 'all') {
        dateFromEl.value = '';
        dateToEl.value = '';
        this.filter.dateFrom = '';
        this.filter.dateTo = '';
      }
      refresh();
    });
    personEl.addEventListener('change', refresh);
    dateFromEl.addEventListener('change', refresh);
    dateToEl.addEventListener('change', refresh);

    // Restore filter state
    searchEl.value   = this.filter.search;
    typeEl.value     = this.filter.type;
    catEl.value      = this.filter.category;
    monthEl.value    = this.filter.month;
    personEl.value   = this.filter.personType;
    dateFromEl.value = this.filter.dateFrom;
    dateToEl.value   = this.filter.dateTo;
  },

  resetFilters() {
    this.filter = { search: '', type: 'all', category: 'all', month: 'all', personType: 'all', dateFrom: '', dateTo: '' };
    this._page = 1;
    this.render();
  },

  _getFiltered(year) {
    const hasDateRange = this.filter.dateFrom || this.filter.dateTo;
    return DB.getTransactions().filter(t => {
      const d = new Date(t.date);
      // Date range filter takes priority over year+month
      if (hasDateRange) {
        const dateStr = t.date.split('T')[0]; // YYYY-MM-DD
        if (this.filter.dateFrom && dateStr < this.filter.dateFrom) return false;
        if (this.filter.dateTo && dateStr > this.filter.dateTo) return false;
      } else {
        if (d.getFullYear() !== year) return false;
        if (this.filter.month !== 'all' && (d.getMonth() + 1) !== parseInt(this.filter.month)) return false;
      }
      if (this.filter.type !== 'all' && t.type !== this.filter.type) return false;
      if (this.filter.category !== 'all' && t.category !== this.filter.category) return false;
      if (this.filter.personType === 'member' && !t.memberId) return false;
      if (this.filter.personType === 'external' && t.memberId) return false;
      if (this.filter.search && !t.label.toLowerCase().includes(this.filter.search)) return false;
      return true;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  _renderSummary(year, devise) {
    const tx = this._getFiltered(year);
    const income  = Utils.sum(tx.filter(t => t.type === 'income'),  'amount');
    const expense = Utils.sum(tx.filter(t => t.type === 'expense'), 'amount');
    const balance = income - expense;
    document.getElementById('txSummary').innerHTML = `
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon green" style="width:36px;height:36px;font-size:16px">📥</div>
        <div class="stat-info"><div class="stat-label">Recettes filtrées</div><div class="stat-value amount-positive" style="font-size:18px">${Utils.formatMoney(income, devise)}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon red" style="width:36px;height:36px;font-size:16px">📤</div>
        <div class="stat-info"><div class="stat-label">Dépenses filtrées</div><div class="stat-value amount-negative" style="font-size:18px">${Utils.formatMoney(expense, devise)}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon blue" style="width:36px;height:36px;font-size:16px">💰</div>
        <div class="stat-info"><div class="stat-label">Solde filtré</div><div class="stat-value ${balance >= 0 ? 'amount-positive' : 'amount-negative'}" style="font-size:18px">${Utils.formatMoney(balance, devise)}</div></div>
      </div>
    `;
  },

  _renderTable(year, devise) {
    const allTx = this._getFiltered(year);
    const wrap = document.getElementById('txTable');
    if (!allTx.length) {
      wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">💸</div><p>Aucune transaction trouvée</p><small>Modifiez vos filtres ou ajoutez une transaction</small></div>`;
      return;
    }

    const totalPages = Math.ceil(allTx.length / this._pageSize);
    if (this._page > totalPages) this._page = totalPages;
    const start = (this._page - 1) * this._pageSize;
    const tx = allTx.slice(start, start + this._pageSize);

    const rows = tx.map(t => `
      <tr>
        <td data-label="Date">${Utils.formatDate(t.date)}</td>
        <td data-label="Libellé">
          <strong>${Utils.escape(t.label)}</strong>
          ${t.memberId ? `<br><small class="text-muted"><span class="badge badge-success" style="padding:2px 4px;font-size:10px;margin-right:4px;">Membre</span>👤 ${Utils.escape(this._memberName(t.memberId) || t.manualMemberName || 'Membre supprimé')}</small>` : (t.manualMemberName ? `<br><small class="text-muted"><span class="badge ${t.isFormerMember ? 'badge-warning' : 'badge-gray'}" style="padding:2px 4px;font-size:10px;margin-right:4px;">${t.isFormerMember ? 'Ancien membre' : 'Externe'}</span>👤 ${Utils.escape(t.manualMemberName)}</small>` : '')}
          ${t.note ? `<br><small class="text-muted">${Utils.escape(t.note)}</small>` : ''}
        </td>
        <td data-label="Type"><span class="badge ${t.type === 'income' ? 'badge-success' : 'badge-danger'}">${t.type === 'income' ? 'Recette' : 'Dépense'}</span></td>
        <td data-label="Catégorie">${Utils.escape(t.category || '–')}</td>
        <td data-label="Paiement">${Utils.escape(t.paymentMethod || '–')}</td>
        <td data-label="Montant" class="text-right ${t.type === 'income' ? 'amount-positive' : 'amount-negative'}" style="font-weight:700">
          ${t.type === 'income' ? '+' : '-'}${Utils.formatMoney(t.amount, devise)}
        </td>
        <td class="text-right">
          <button class="btn btn-ghost btn-icon btn-sm" title="Modifier" onclick="Transactions.openForm('${t.id}')">✏️</button>
          <button class="btn btn-ghost btn-icon btn-sm" title="Supprimer" onclick="Transactions.delete('${t.id}')">🗑️</button>
        </td>
      </tr>
    `).join('');

    // Pagination controls
    const paginationHTML = totalPages > 1 ? `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-top:1px solid var(--gray-200);background:var(--gray-50);">
        <span style="font-size:13px;color:var(--gray-500)">
          ${allTx.length} transaction(s) &nbsp;·&nbsp; Page <strong>${this._page}</strong> / ${totalPages}
        </span>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="Transactions._goPage(${this._page - 1})" ${this._page <= 1 ? 'disabled' : ''}>← Précédent</button>
          <button class="btn btn-outline btn-sm" onclick="Transactions._goPage(${this._page + 1})" ${this._page >= totalPages ? 'disabled' : ''}>Suivant →</button>
        </div>
      </div>` : `
      <div style="padding:8px 16px;font-size:12px;color:var(--gray-400);text-align:right;border-top:1px solid var(--gray-100);">
        ${allTx.length} transaction(s) au total
      </div>`;

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Date</th><th>Libellé</th><th>Type</th><th>Catégorie</th><th>Moyen de paiement</th>
            <th class="text-right">Montant</th><th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${paginationHTML}
    `;
  },

  _goPage(page) {
    const settings = DB.getSettings();
    const allTx = this._getFiltered(settings.currentYear);
    const totalPages = Math.ceil(allTx.length / this._pageSize);
    this._page = Math.max(1, Math.min(page, totalPages));
    this._renderTable(settings.currentYear, settings.devise || 'GNF');
    // Scroll to top of table
    document.getElementById('txTable')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  openForm(id = null) {
    const cats = DB.getCategories();
    const settings = DB.getSettings();
    const devise = settings.devise || 'GNF';
    let tx = null;
    if (id) tx = DB.getTransactions().find(t => t.id === id);

    const incomeCats  = cats.filter(c => c.type === 'income');
    const expenseCats = cats.filter(c => c.type === 'expense');

    const catOptions = (type, selected) => {
      const list = type === 'income' ? incomeCats : expenseCats;
      return `<option value="" disabled ${!selected ? 'selected' : ''}>Sélectionner...</option>` + list.map(c => `<option value="${Utils.escape(c.name)}" ${c.name === selected ? 'selected' : ''}>${Utils.escape(c.name)}</option>`).join('');
    };

    const form = `
      <form id="txForm" onsubmit='Transactions.save(event, ${JSON.stringify(id)})'>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Type *</label>
            <select class="form-control" name="type" id="txFormType" onchange="Transactions._updateCatOptions(this.value)" required>
              <option value="income"  ${!tx || tx.type==='income'  ? 'selected':''}>Recette</option>
              <option value="expense" ${tx && tx.type==='expense' ? 'selected':''}>Dépense</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date *</label>
            <input class="form-control" type="date" name="date" value="${tx ? tx.date.split('T')[0] : Utils.today()}" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Nom et Prénom *</label>
          
          <div id="txMemberMode" style="${tx && !tx.memberId && tx.manualMemberName ? 'display:none;' : ''}">
            <div class="member-picker" id="txMemberPicker">
              <div class="mp-chip-wrap mp-hidden" id="mpSelected">
                <span class="mp-chip" id="mpChip"></span>
                <button type="button" class="mp-clear" onclick="Transactions._clearMember()">✕</button>
              </div>
              <div id="mpSearchWrap">
                <div style="position:relative">
                  <input class="form-control" type="text" id="mpInput" placeholder="Rechercher un membre…" autocomplete="off" />
                  <div class="mp-list mp-hidden" id="mpList"></div>
                </div>
              </div>
              <input type="hidden" name="memberId" value="${tx && tx.memberId ? tx.memberId : ''}" id="mpHidden" />
            </div>
            <div style="margin-top:6px;text-align:right;">
              <button type="button" class="btn btn-sm btn-ghost" style="font-size:12px;" onclick="Transactions._toggleManualMode(true)">+ Personne externe (non-membre)</button>
            </div>
          </div>

          <div id="txManualMode" style="${tx && !tx.memberId && tx.manualMemberName ? '' : 'display:none;'}">
            <div class="form-row" style="margin-bottom:0;">
              <div class="form-group">
                <input class="form-control" type="text" name="manualLastName" id="manualLastName" placeholder="Nom *" value="${tx && !tx.memberId && tx.manualMemberName ? Utils.escape(tx.manualMemberName.split(' ')[0]) : ''}" />
              </div>
              <div class="form-group">
                <input class="form-control" type="text" name="manualFirstName" id="manualFirstName" placeholder="Prénom *" value="${tx && !tx.memberId && tx.manualMemberName ? Utils.escape(tx.manualMemberName.split(' ').slice(1).join(' ')) : ''}" />
              </div>
            </div>
            <div style="margin-top:6px;text-align:right;">
              <button type="button" class="btn btn-sm btn-ghost" style="font-size:12px;" onclick="Transactions._toggleManualMode(false)">← Choisir parmi les membres</button>
            </div>
          </div>
          <input type="hidden" id="txIsManual" value="${tx && !tx.memberId && tx.manualMemberName ? 'true' : 'false'}" />
        </div>
        <div class="form-group">
          <label class="form-label">Libellé *</label>
          <input class="form-control" type="text" name="label" value="${tx ? Utils.escape(tx.label) : ''}" placeholder="Ex: Cotisation 2026 – Diallo" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Montant (${devise}) *</label>
            <input class="form-control" type="number" name="amount" step="0.01" min="0.01" value="${tx ? tx.amount : ''}" placeholder="Ex: 200000" required />
          </div>
          <div class="form-group">
            <label class="form-label">Catégorie *</label>
            <select class="form-control" name="category" id="txFormCat" required>
              ${catOptions(tx ? tx.type : 'income', tx ? tx.category : '')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Moyen de paiement *</label>
            <select class="form-control" name="paymentMethod" required>
              <option value="" disabled ${!tx || !tx.paymentMethod ? 'selected' : ''}>Sélectionner...</option>
              ${['Virement','Espèces','Autre'].map(p => `<option value="${p}" ${tx && tx.paymentMethod===p ? 'selected':''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">N° pièce / Référence</label>
            <input class="form-control" type="text" name="ref" value="${tx ? Utils.escape(tx.ref || '') : ''}" placeholder="Optionnel" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Note</label>
          <textarea class="form-control" name="note" rows="2" placeholder="Commentaire optionnel">${tx ? Utils.escape(tx.note || '') : ''}</textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="Modal.close()">Annuler</button>
          <button type="submit" class="btn btn-primary">${id ? 'Modifier' : 'Ajouter'}</button>
        </div>
      </form>
    `;
    Modal.open(id ? 'Modifier la transaction' : 'Nouvelle transaction', form);
    this._initMemberPicker(tx ? (tx.memberId || null) : null);
  },

  _initMemberPicker(existingMemberId) {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const cotisation = settings.cotisationAnnuelle || 0;
    const currentMonth = new Date().getMonth() + 1;

    this._mp.members = DB.getMembers()
      .filter(m => !m.year || Number(year) >= Number(m.year))
      .map(m => {
        const totalPaid = DB.getTransactions()
          .filter(t => t.memberId === m.id && new Date(t.date).getFullYear() === year && t.category === 'Cotisations')
          .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
        let status;
        if (cotisation <= 0 || totalPaid >= cotisation) status = 'paid';
        else status = currentMonth <= 3 ? 'pending' : 'overdue';
        return { ...m, _computedStatus: status };
      })
      .sort((a, b) => (a.lastName || '').localeCompare(b.lastName || ''));
    this._mp.selectedId = existingMemberId || null;

    const input = document.getElementById('mpInput');
    const list  = document.getElementById('mpList');
    if (!input || !list) return;

    if (existingMemberId) {
      const m = this._mp.members.find(x => x.id === existingMemberId);
      if (m) this._selectMember(m, false);
    }

    const statusIcon = { paid: '✅', pending: '⏳', overdue: '❌' };
    const statusLabel = { paid: 'À jour', pending: 'En attente', overdue: 'En retard' };

    const renderList = (q) => {
      const query = q.toLowerCase().trim();
      const filtered = query
        ? this._mp.members.filter(m =>
            `${m.lastName || ''} ${m.firstName || ''}`.toLowerCase().includes(query) ||
            `${m.firstName || ''} ${m.lastName || ''}`.toLowerCase().includes(query))
        : this._mp.members.slice(0, 30);

      let html = filtered.map(m => `
        <div class="mp-item" data-id="${m.id}">
          <span class="mp-name">${Utils.escape((m.lastName || '').toUpperCase())} ${Utils.escape(m.firstName || '')}</span>
          <span class="mp-badge" title="${statusLabel[m._computedStatus] || ''}">${statusIcon[m._computedStatus] || ''}</span>
        </div>`).join('');

      if (!html) html = `<div style="padding:8px 12px;font-size:13px;color:var(--gray-500)">Aucun membre trouvé. Saisissez le nom complet pour l'utiliser manuellement sans créer de membre.</div>`;
      list.innerHTML = html;
    };

    list.addEventListener('click', (e) => {
      const item = e.target.closest('.mp-item');
      if (item) {
        const m = this._mp.members.find(x => x.id === item.dataset.id);
        if (m) this._selectMember(m, true);
        return;
      }
    });

    input.addEventListener('focus', () => {
      renderList(input.value);
      list.classList.remove('mp-hidden');
    });
    input.addEventListener('input', () => {
      renderList(input.value);
      list.classList.remove('mp-hidden');
    });

    const mpClose = (e) => {
      const picker = document.getElementById('txMemberPicker');
      if (!picker) { document.removeEventListener('mousedown', mpClose); return; }
      if (!picker.contains(e.target)) list.classList.add('mp-hidden');
    };
    document.addEventListener('mousedown', mpClose);
  },

  _selectMember(m, autoFill = true) {
    this._mp.selectedId = m.id;
    const chip   = document.getElementById('mpChip');
    const sel    = document.getElementById('mpSelected');
    const wrap   = document.getElementById('mpSearchWrap');
    const hidden = document.getElementById('mpHidden');
    const list   = document.getElementById('mpList');

    if (chip)   chip.textContent = `${(m.lastName || '').toUpperCase()} ${m.firstName || ''}`;
    if (hidden) hidden.value = m.id;
    sel?.classList.remove('mp-hidden');
    wrap?.classList.add('mp-hidden');
    list?.classList.add('mp-hidden');
  },

  _toggleManualMode(isManual) {
    document.getElementById('txMemberMode').style.display = isManual ? 'none' : 'block';
    document.getElementById('txManualMode').style.display = isManual ? 'block' : 'none';
    document.getElementById('txIsManual').value = isManual ? 'true' : 'false';
  },

  _clearMember() {
    this._mp.selectedId = null;
    const hidden = document.getElementById('mpHidden');
    if (hidden) hidden.value = '';
    document.getElementById('mpSelected')?.classList.add('mp-hidden');
    document.getElementById('mpSearchWrap')?.classList.remove('mp-hidden');
    const input = document.getElementById('mpInput');
    if (input) { input.value = ''; input.focus(); }
  },


  _memberName(id) {
    if (!id) return '';
    const m = DB.getMembers().find(x => x.id === id);
    return m ? `${(m.lastName || '').toUpperCase()} ${m.firstName || ''}` : '';
  },

  _updateCatOptions(type) {
    const cats = DB.getCategories().filter(c => c.type === type);
    const sel = document.getElementById('txFormCat');
    if (!sel) return;
    sel.innerHTML = `<option value="" disabled selected>Sélectionner...</option>` + cats.map(c => `<option value="${Utils.escape(c.name)}">${Utils.escape(c.name)}</option>`).join('');
  },

  save(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);

    // Clear previous errors
    document.querySelectorAll('.field-error').forEach(el => el.remove());
    document.querySelectorAll('.form-control.has-error').forEach(el => el.classList.remove('has-error'));

    const showError = (fieldName, msg) => {
      let el = e.target.querySelector(`[name="${fieldName}"]`);
      if (!el) return;
      el.classList.add('has-error');
      const err = document.createElement('div');
      err.className = 'field-error';
      err.textContent = msg;
      el.closest('.form-group')?.appendChild(err);
    };

    let hasError = false;

    const isManual = document.getElementById('txIsManual').value === 'true';
    const memberId = fd.get('memberId');
    const manualLastName = (fd.get('manualLastName') || '').trim();
    const manualFirstName = (fd.get('manualFirstName') || '').trim();
    const rawLabel = fd.get('label').trim();
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    const amount = parseFloat(fd.get('amount'));
    const category = fd.get('category');
    const paymentMethod = fd.get('paymentMethod');

    if (!isManual && !memberId) {
      // Show error near member picker
      const pickerGroup = document.getElementById('txMemberPicker')?.closest('.form-group');
      if (pickerGroup && !pickerGroup.querySelector('.field-error')) {
        const err = document.createElement('div');
        err.className = 'field-error';
        err.textContent = 'Sélectionnez un membre ou cliquez "Personne externe".';
        pickerGroup.appendChild(err);
      }
      hasError = true;
    }
    if (isManual && !manualLastName) { showError('manualLastName', 'Le nom est obligatoire.'); hasError = true; }
    if (isManual && !manualFirstName) { showError('manualFirstName', 'Le prénom est obligatoire.'); hasError = true; }
    if (!label) { showError('label', 'Le libellé est obligatoire.'); hasError = true; }
    if (isNaN(amount) || amount <= 0) { showError('amount', 'Le montant doit être supérieur à 0.'); hasError = true; }
    if (!category) { showError('category', 'Sélectionnez une catégorie.'); hasError = true; }
    if (!paymentMethod) { showError('paymentMethod', 'Sélectionnez un moyen de paiement.'); hasError = true; }

    if (hasError) return;

    const manualName = isManual ? `${manualLastName} ${manualFirstName}`.trim() : '';
    
    const existingTx = id ? DB.getTransactions().find(t => t.id === id) : null;
    const keepFormer = isManual && existingTx && existingTx.isFormerMember && manualName === existingTx.manualMemberName;

    const data = {
      type:          fd.get('type'),
      date:          fd.get('date'),
      label:         label,
      amount:        amount,
      category:      category,
      paymentMethod: paymentMethod,
      ref:           fd.get('ref').trim(),
      note:          fd.get('note').trim(),
      memberId:      isManual ? null : memberId,
      manualMemberName: isManual ? manualName : (memberId ? this._memberName(memberId) : null),
      isFormerMember: keepFormer || false,
    };
    if (id) {
      DB.updateTransaction(id, data);
      Toast.show('Transaction modifiée.', 'success');
    } else {
      DB.addTransaction(data);
      Toast.show('Transaction ajoutée.', 'success');
    }
    Modal.close();
    this.render();
  },

  delete(id) {
    Modal.confirm('Supprimer la transaction', 'Voulez-vous vraiment supprimer cette transaction ?', 'Supprimer', () => {
      DB.deleteTransaction(id);
      Toast.show('Transaction supprimée.', 'info');
      this.render();
    }, true);
  },

  exportCSV() {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';
    const tx = this._getFiltered(year);
    const header = ['Date','Libellé','Type','Catégorie','Moyen paiement','Montant','Référence','Note'];
    const rows = tx.map(t => [
      Utils.formatDate(t.date),
      `"${(t.label||'').replace(/"/g,'""')}"`,
      t.type === 'income' ? 'Recette' : 'Dépense',
      `"${(t.category||'').replace(/"/g,'""')}"`,
      t.paymentMethod || '',
      (t.type === 'income' ? '' : '-') + t.amount,
      `"${(t.ref||'').replace(/"/g,'""')}"`,
      `"${(t.note||'').replace(/"/g,'""')}"`,
    ]);
    const csv = [header, ...rows].map(r => r.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `transactions_${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.show('Export CSV téléchargé.', 'success');
  },
};
