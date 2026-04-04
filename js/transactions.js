/* ============================================================
   TRANSACTIONS PAGE
   ============================================================ */
const Transactions = {
  filter: { search: '', type: 'all', category: 'all', month: 'all' },
  _mp: { members: [], selectedId: null },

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
            ${Array.from({length:12},(_,i)=>`<option value="${i+1}">${Utils.monthName(i+1)}</option>`).join('')}
          </select>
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
    const searchEl = document.getElementById('txSearch');
    const typeEl   = document.getElementById('txTypeFilter');
    const catEl    = document.getElementById('txCatFilter');
    const monthEl  = document.getElementById('txMonthFilter');

    const refresh = () => {
      this.filter.search   = searchEl.value.toLowerCase();
      this.filter.type     = typeEl.value;
      this.filter.category = catEl.value;
      this.filter.month    = monthEl.value;
      const settings = DB.getSettings();
      this._renderSummary(settings.currentYear, settings.devise || 'GNF');
      this._renderTable(settings.currentYear, settings.devise || 'GNF');
    };

    searchEl.addEventListener('input', Utils.debounce(refresh));
    typeEl.addEventListener('change', refresh);
    catEl.addEventListener('change', refresh);
    monthEl.addEventListener('change', refresh);

    // Restore filter state
    searchEl.value = this.filter.search;
    typeEl.value   = this.filter.type;
    catEl.value    = this.filter.category;
    monthEl.value  = this.filter.month;
  },

  resetFilters() {
    this.filter = { search: '', type: 'all', category: 'all', month: 'all' };
    this.render();
  },

  _getFiltered(year) {
    return DB.getTransactions().filter(t => {
      const d = new Date(t.date);
      if (d.getFullYear() !== year) return false;
      if (this.filter.type !== 'all' && t.type !== this.filter.type) return false;
      if (this.filter.category !== 'all' && t.category !== this.filter.category) return false;
      if (this.filter.month !== 'all' && (d.getMonth() + 1) !== parseInt(this.filter.month)) return false;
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
    const tx = this._getFiltered(year);
    const wrap = document.getElementById('txTable');
    if (!tx.length) {
      wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">💸</div><p>Aucune transaction trouvée</p><small>Modifiez vos filtres ou ajoutez une transaction</small></div>`;
      return;
    }

    const rows = tx.map(t => `
      <tr>
        <td>${Utils.formatDate(t.date)}</td>
        <td>
          <strong>${Utils.escape(t.label)}</strong>
          ${t.memberId ? `<br><small class="text-muted">👤 ${Utils.escape(this._memberName(t.memberId))}</small>` : ''}
          ${t.note ? `<br><small class="text-muted">${Utils.escape(t.note)}</small>` : ''}
        </td>
        <td><span class="badge ${t.type === 'income' ? 'badge-success' : 'badge-danger'}">${t.type === 'income' ? 'Recette' : 'Dépense'}</span></td>
        <td>${Utils.escape(t.category || '–')}</td>
        <td>${Utils.escape(t.paymentMethod || '–')}</td>
        <td class="text-right ${t.type === 'income' ? 'amount-positive' : 'amount-negative'}" style="font-weight:700">
          ${t.type === 'income' ? '+' : '-'}${Utils.formatMoney(t.amount, devise)}
        </td>
        <td class="text-right">
          <button class="btn btn-ghost btn-icon btn-sm" title="Modifier" onclick="Transactions.openForm('${t.id}')">✏️</button>
          <button class="btn btn-ghost btn-icon btn-sm" title="Supprimer" onclick="Transactions.delete('${t.id}')">🗑️</button>
        </td>
      </tr>
    `).join('');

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
    `;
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
      return list.map(c => `<option value="${Utils.escape(c.name)}" ${c.name === selected ? 'selected' : ''}>${Utils.escape(c.name)}</option>`).join('');
    };

    const form = `
      <form id="txForm" onsubmit="Transactions.save(event, ${JSON.stringify(id)})">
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
          <label class="form-label">Membre associé <small style="font-weight:400;color:var(--gray-400)">(optionnel – laisser vide si non-membre)</small></label>
          <div class="member-picker" id="txMemberPicker">
            <div class="mp-chip-wrap mp-hidden" id="mpSelected">
              <span class="mp-chip" id="mpChip"></span>
              <button type="button" class="mp-clear" onclick="Transactions._clearMember()">✕</button>
            </div>
            <div id="mpSearchWrap">
              <div style="position:relative">
                <input class="form-control" type="text" id="mpInput" placeholder="Rechercher un membre par nom…" autocomplete="off" />
                <div class="mp-list mp-hidden" id="mpList"></div>
              </div>
            </div>
          </div>
          <input type="hidden" name="memberId" id="mpHidden" />
        </div>
        <div class="form-group">
          <label class="form-label">Libellé *</label>
          <input class="form-control" type="text" name="label" value="${tx ? Utils.escape(tx.label) : ''}" placeholder="Ex: Cotisation 2026 – Dupont" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Montant (${devise}) *</label>
            <input class="form-control" type="number" name="amount" step="0.01" min="0" value="${tx ? tx.amount : ''}" placeholder="0.00" required />
          </div>
          <div class="form-group">
            <label class="form-label">Catégorie</label>
            <select class="form-control" name="category" id="txFormCat">
              ${catOptions(tx ? tx.type : 'income', tx ? tx.category : '')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Moyen de paiement</label>
            <select class="form-control" name="paymentMethod">
              ${['Virement','Chèque','Espèces','Carte bancaire','Prélèvement','Autre'].map(p => `<option value="${p}" ${tx && tx.paymentMethod===p ? 'selected':''}>${p}</option>`).join('')}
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
    const year = DB.getSettings().currentYear;
    this._mp.members = DB.getMembers()
      .filter(m => !m.year || m.year === year)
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
          <span class="mp-badge">${statusIcon[m.status] || ''}</span>
        </div>`).join('');

      html += `<div class="mp-add-row">＋ ${query ? `Ajouter "${Utils.escape(query)}"` : 'Nouveau membre'}</div>`;
      list.innerHTML = html;
    };

    list.addEventListener('click', (e) => {
      const item = e.target.closest('.mp-item');
      if (item) {
        const m = this._mp.members.find(x => x.id === item.dataset.id);
        if (m) this._selectMember(m, true);
        return;
      }
      if (e.target.closest('.mp-add-row')) {
        this._showQuickAdd(input.value.trim());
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

    if (autoFill) {
      const labelInput = document.querySelector('#txForm input[name="label"]');
      if (labelInput && !labelInput.value.trim()) {
        const year = DB.getSettings().currentYear;
        labelInput.value = `Cotisation ${year} – ${(m.lastName || '').toUpperCase()} ${m.firstName || ''}`;
      }
    }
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

  _showQuickAdd(query) {
    const parts     = query.trim().split(/\s+/);
    const lastName  = (parts[0] || '').toUpperCase();
    const firstName = parts.slice(1).join(' ');
    const list = document.getElementById('mpList');
    if (!list) return;
    list.innerHTML = `
      <div style="padding:10px 12px">
        <div style="font-size:12px;font-weight:600;color:var(--gray-600);margin-bottom:8px">Ajouter un nouveau membre :</div>
        <div style="display:flex;gap:6px;align-items:center">
          <input class="form-control" type="text" id="qaLastName"  placeholder="NOM"    value="${Utils.escape(lastName)}"  style="text-transform:uppercase;flex:1" />
          <input class="form-control" type="text" id="qaFirstName" placeholder="Prénom" value="${Utils.escape(firstName)}" style="flex:1" />
          <button type="button" class="btn btn-success btn-sm" onclick="Transactions._quickAddMember()">✅ Ajouter</button>
        </div>
      </div>`;
    list.classList.remove('mp-hidden');
  },

  _quickAddMember() {
    const lastName  = (document.getElementById('qaLastName')?.value  || '').trim().toUpperCase();
    const firstName = (document.getElementById('qaFirstName')?.value || '').trim();
    if (!lastName || !firstName) { Toast.show('Nom et prénom requis.', 'error'); return; }

    // Unicité nom + prénom
    const duplicate = DB.getMembers().find(m =>
      (m.lastName || '').trim().toLowerCase() === lastName.toLowerCase() &&
      (m.firstName || '').trim().toLowerCase() === firstName.toLowerCase()
    );
    if (duplicate) {
      Toast.show(`Le membre ${lastName} ${firstName} existe déjà.`, 'error');
      this._selectMember(duplicate, true);
      return;
    }

    const settings = DB.getSettings();
    DB.addMember({
      lastName, firstName, email: '', phone: '', address: '', country: '',
      birthDate: '', year: settings.currentYear,
      adhesionFee: settings.defaultAdhesionFee || 0, adhesionPaid: false,
      note: '',
    });
    this._mp.members = DB.getMembers()
      .filter(m => !m.year || m.year === settings.currentYear)
      .sort((a, b) => (a.lastName || '').localeCompare(b.lastName || ''));
    const added = this._mp.members.find(m => m.lastName === lastName && m.firstName === firstName);
    if (added) this._selectMember(added, true);
    Toast.show(`Membre ${lastName} ${firstName} ajouté.`, 'success');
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
    sel.innerHTML = cats.map(c => `<option value="${Utils.escape(c.name)}">${Utils.escape(c.name)}</option>`).join('');
  },

  save(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      type:          fd.get('type'),
      date:          fd.get('date'),
      label:         fd.get('label').trim(),
      amount:        parseFloat(fd.get('amount')),
      category:      fd.get('category'),
      paymentMethod: fd.get('paymentMethod'),
      ref:           fd.get('ref').trim(),
      note:          fd.get('note').trim(),
      memberId:      fd.get('memberId') || null,
    };
    if (!data.label || isNaN(data.amount) || data.amount <= 0) {
      Toast.show('Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }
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
    if (!confirm('Supprimer cette transaction ?')) return;
    DB.deleteTransaction(id);
    Toast.show('Transaction supprimée.', 'info');
    this.render();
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
