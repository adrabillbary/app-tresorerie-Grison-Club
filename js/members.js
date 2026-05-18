/* ============================================================
   MEMBERS PAGE
   ============================================================ */
const Members = {
  filter: { search: '', status: 'all' },

  /* ---------- Jointure : calcul des paiements par membre ---------- */
  _getMemberPayments(memberId, year) {
    const cotisCat = DB.getCategories().find(c => c.id === '1');
    const cotisCatName = cotisCat ? cotisCat.name : 'Cotisations';
    return DB.getTransactions()
      .filter(t => t.memberId === memberId && t.category === cotisCatName && new Date(t.date).getFullYear() === Number(year))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  },

  _computeStatus(totalPaid, cotisation) {
    if (cotisation <= 0 || totalPaid >= cotisation) return 'paid';
    const month = new Date().getMonth() + 1; // 1-12
    return month <= 3 ? 'pending' : 'overdue';
  },

  /* ---------- Render ---------- */
  render() {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';
    const cotisation = settings.cotisationAnnuelle || 0;

    const el = document.getElementById('page-members');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Membres</div>
          <div class="page-subtitle">Exercice ${year}</div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-outline" onclick="Members.exportCSV()">📥 Export CSV</button>
          <button class="btn btn-success" onclick="Members.openForm()">＋ Nouvel membre</button>
        </div>
      </div>

      <!-- Stats -->
      <div class="stats-grid" id="memberStats" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px"></div>

      <!-- Filters -->
      <div class="card" style="margin-bottom:16px;padding:12px 16px">
        <div class="toolbar" style="margin-bottom:0">
          <div class="search-box">
            <span class="search-icon">🔍</span>
            <input type="text" placeholder="Rechercher un membre…" id="memberSearch" />
          </div>
          <select class="filter-select" id="memberStatusFilter">
            <option value="all">Tous les statuts</option>
            <option value="paid">Cotisation payée</option>
            <option value="pending">En attente</option>
            <option value="overdue">En retard</option>
          </select>
        </div>
      </div>

      <!-- Table -->
      <div class="card">
        <div class="table-container" id="memberTable"></div>
      </div>
    `;

    this._bindFilters();
    this._renderStats(year, devise, cotisation);
    this._renderTable(year, devise, cotisation);
    updateOverdueBadge();
  },

  _bindFilters() {
    const searchEl  = document.getElementById('memberSearch');
    const statusEl  = document.getElementById('memberStatusFilter');

    const refresh = () => {
      this.filter.search = searchEl.value.toLowerCase();
      this.filter.status = statusEl.value;
      const s = DB.getSettings();
      this._renderStats(s.currentYear, s.devise || 'GNF', s.cotisationAnnuelle || 0);
      this._renderTable(s.currentYear, s.devise || 'GNF', s.cotisationAnnuelle || 0);
    };
    searchEl.addEventListener('input', Utils.debounce(refresh));
    statusEl.addEventListener('change', refresh);
    searchEl.value = this.filter.search;
    statusEl.value = this.filter.status;
  },

  _getFiltered(year, cotisation) {
    const targetYear = Number(year);
    return DB.getMembers().filter(m => {
      if (m.year && targetYear < Number(m.year)) return false;

      // Calcul automatique du statut via jointure transactions
      const totalPaid = this._getMemberPayments(m.id, year);
      const autoStatus = this._computeStatus(totalPaid, cotisation);

      if (this.filter.status !== 'all' && autoStatus !== this.filter.status) return false;
      const fullName = `${m.firstName} ${m.lastName}`.toLowerCase();
      if (this.filter.search && !fullName.includes(this.filter.search) && !(m.email||'').toLowerCase().includes(this.filter.search)) return false;
      return true;
    }).sort((a,b) => (a.lastName||'').localeCompare(b.lastName||''));
  },

  /* ---------- Stats ---------- */
  _renderStats(year, devise, cotisation) {
    const targetYear = Number(year);
    const all = DB.getMembers().filter(m => !m.year || targetYear >= Number(m.year));
    let paid = 0, pending = 0, overdue = 0, totalPercu = 0;

    all.forEach(m => {
      const tp = this._getMemberPayments(m.id, year);
      totalPercu += tp;
      const st = this._computeStatus(tp, cotisation);
      if (st === 'paid') paid++;
      else if (st === 'pending') pending++;
      else overdue++;
    });

    document.getElementById('memberStats').innerHTML = `
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon blue" style="width:36px;height:36px;font-size:16px">👥</div>
        <div class="stat-info"><div class="stat-label">Total membres</div><div class="stat-value" style="font-size:18px">${all.length}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon green" style="width:36px;height:36px;font-size:16px">✅</div>
        <div class="stat-info"><div class="stat-label">Membres à jour</div><div class="stat-value amount-positive" style="font-size:18px">${paid}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon orange" style="width:36px;height:36px;font-size:16px">⏳</div>
        <div class="stat-info" style="flex: 1;">
          <div class="stat-label" style="display: flex; justify-content: space-between;">
            <span>En attente</span>
            <span>Retard</span>
          </div>
          <div class="stat-value" style="font-size:18px; display: flex; justify-content: space-between; margin-top: 2px;">
            <span style="color: var(--warning);">${pending}</span>
            <span class="amount-negative">${overdue}</span>
          </div>
        </div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon green" style="width:36px;height:36px;font-size:16px">💰</div>
        <div class="stat-info"><div class="stat-label">Cotisations perçues</div><div class="stat-value amount-positive" style="font-size:18px">${Utils.formatMoney(totalPercu, devise)}</div></div>
      </div>
    `;
  },

  /* ---------- Table ---------- */
  _renderTable(year, devise, cotisation) {
    const members = this._getFiltered(year, cotisation);
    const wrap = document.getElementById('memberTable');

    if (!members.length) {
      wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">👥</div><p>Aucun membre trouvé</p><small>Ajoutez des membres ou modifiez vos filtres</small></div>`;
      return;
    }

    const statusBadge = (status) => {
      const map = { paid: ['badge-success','✅ Payée'], pending: ['badge-warning','⏳ En attente'], overdue: ['badge-danger','❌ En retard'] };
      const [cls, label] = map[status] || ['badge-gray','–'];
      return `<span class="badge ${cls}">${label}</span>`;
    };

    const adhesionBadge = (m) => {
      if (m.adhesionPaid) return `<span class="badge badge-success">Payée</span>`;
      return `<span class="badge badge-danger">Non payée</span>`;
    };

    const rows = members.map(m => {
      const totalPaid = this._getMemberPayments(m.id, year);
      const reste = Math.max(0, cotisation - totalPaid);
      const autoStatus = this._computeStatus(totalPaid, cotisation);

      return `
        <tr>
          <td><strong>${Utils.escape(m.lastName||'')} ${Utils.escape(m.firstName||'')}</strong></td>
          <td>${Utils.escape(m.email||'–')}</td>
          <td>${Utils.escape(m.phone||'–')}</td>
          <td>${adhesionBadge(m)}</td>
          <td class="text-right amount-positive">${Utils.formatMoney(totalPaid, devise)}</td>
          <td class="text-right ${reste > 0 ? 'amount-negative' : 'amount-positive'}">${Utils.formatMoney(reste, devise)}</td>
          <td>${statusBadge(autoStatus)}</td>
          <td class="text-right">
            <button class="btn btn-ghost btn-icon btn-sm" title="Historique" onclick="Members._showHistory('${m.id}')">👁️</button>
            <button class="btn btn-ghost btn-icon btn-sm" title="Modifier" onclick="Members.openForm('${m.id}')">✏️</button>
            <button class="btn btn-ghost btn-icon btn-sm" title="Supprimer" onclick="Members.delete('${m.id}')">🗑️</button>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Nom Prénom</th><th>Email</th><th>Téléphone</th>
            <th>Adhésion</th><th class="text-right">Payé</th><th class="text-right">Reste à payer</th>
            <th>Statut</th><th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  },

  /* ---------- History ---------- */
  _showHistory(id) {
    const m = DB.getMembers().find(x => x.id === id);
    if (!m) return;
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';
    const cotisation = settings.cotisationAnnuelle || 0;
    const fullName = `${(m.lastName||'').toUpperCase()} ${m.firstName||''}`;

    // All transactions of this member across ALL years
    const allTx = DB.getTransactions()
      .filter(t => t.memberId === id)
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    // Current year cotisation paid
    const totalPaid = allTx
      .filter(t => new Date(t.date).getFullYear() === year && t.category === 'Cotisations')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const reste = Math.max(0, cotisation - totalPaid);

    const statusMap = { paid: ['badge-success', '✅ À jour'], pending: ['badge-warning', '⏳ En attente'], overdue: ['badge-danger', '❌ En retard'] };
    const month = new Date().getMonth() + 1;
    let st;
    if (cotisation <= 0 || totalPaid >= cotisation) st = 'paid';
    else st = month <= 3 ? 'pending' : 'overdue';
    const [stClass, stLabel] = statusMap[st];

    const rows = allTx.length ? allTx.map(t => `
      <tr>
        <td>${Utils.formatDate(t.date)}</td>
        <td>${Utils.escape(t.label || '–')}</td>
        <td><span class="badge ${t.type === 'income' ? 'badge-success' : 'badge-danger'}" style="font-size:10px">${t.type === 'income' ? 'Recette' : 'Dépense'}</span></td>
        <td>${Utils.escape(t.category || '–')}</td>
        <td class="text-right ${t.type === 'income' ? 'amount-positive' : 'amount-negative'}" style="font-weight:600">
          ${t.type === 'income' ? '+' : '-'}${Utils.formatMoney(t.amount, devise)}
        </td>
      </tr>`) .join('') : `<tr><td colspan="5" class="text-muted" style="text-align:center;padding:16px;">Aucune transaction enregistrée</td></tr>`;

    const body = `
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid var(--gray-200);">
        <div>
          <div style="font-size:11px;color:var(--gray-500);margin-bottom:2px;">Statut ${year}</div>
          <span class="badge ${stClass}">${stLabel}</span>
        </div>
        <div>
          <div style="font-size:11px;color:var(--gray-500);margin-bottom:2px;">Versé ${year}</div>
          <strong class="amount-positive">${Utils.formatMoney(totalPaid, devise)}</strong>
        </div>
        <div>
          <div style="font-size:11px;color:var(--gray-500);margin-bottom:2px;">Reste à payer</div>
          <strong class="${reste > 0 ? 'amount-negative' : 'amount-positive'}">${Utils.formatMoney(reste, devise)}</strong>
        </div>
        <div>
          <div style="font-size:11px;color:var(--gray-500);margin-bottom:2px;">Téléphone</div>
          <span style="font-size:13px;">${Utils.escape(m.phone || '–')}</span>
        </div>
      </div>
      <div style="max-height:340px;overflow-y:auto;">
        <table>
          <thead><tr><th>Date</th><th>Libellé</th><th>Type</th><th>Catégorie</th><th class="text-right">Montant</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    Modal.open(`👁️ Historique – ${fullName}`, body);
  },

  /* ---------- Form ---------- */
  openForm(id = null) {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const defaultAdhesionFee = settings.defaultAdhesionFee || 0;
    let m = null;
    if (id) m = DB.getMembers().find(x => x.id === id);

    const isNew = !id;

    const form = `
      <form id="memberForm" onsubmit='Members.save(event, ${JSON.stringify(id)})'>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Nom *</label>
            <input class="form-control" type="text" name="lastName" value="${m ? Utils.escape(m.lastName||'') : ''}" placeholder="Diallo" required />
          </div>
          <div class="form-group">
            <label class="form-label">Prénom *</label>
            <input class="form-control" type="text" name="firstName" value="${m ? Utils.escape(m.firstName||'') : ''}" placeholder="Mamadou" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Email *</label>
            <input class="form-control" type="email" name="email" value="${m ? Utils.escape(m.email||'') : ''}" placeholder="mamadou.diallo@email.com" required />
          </div>
          <div class="form-group">
            <label class="form-label">Téléphone *</label>
            <input class="form-control" type="tel" name="phone" value="${m ? Utils.escape(m.phone||'') : '+224 '}" placeholder="+224 620 00 00 00" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Adresse *</label>
            <input class="form-control" type="text" name="address" value="${m ? Utils.escape(m.address||'') : ''}" placeholder="Bentourayah, Cocherie" required />
          </div>
          <div class="form-group">
            <label class="form-label">Pays *</label>
            <input class="form-control" type="text" name="country" value="${m ? Utils.escape(m.country||'') : ''}" placeholder="Ex: Guinée, Sénégal…" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date de naissance *</label>
            <input class="form-control" type="date" name="birthDate" value="${m ? (m.birthDate||'') : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Année d'inscription *</label>
            <input class="form-control" type="number" name="year" value="${m ? (m.year||year) : year}" min="2000" max="${new Date().getFullYear()}" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Frais d'adhésion (${settings.devise || 'GNF'}) *</label>
            <input class="form-control" type="number" name="adhesionFee" step="0.01" min="0" value="${m ? (m.adhesionFee ?? defaultAdhesionFee) : defaultAdhesionFee}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Adhésion payée *</label>
            <select class="form-control" name="adhesionPaid" required>
              <option value="" disabled ${!m ? 'selected' : ''}>Sélectionner...</option>
              <option value="false" ${m && !m.adhesionPaid ? 'selected' : ''}>Non</option>
              <option value="true" ${m && m.adhesionPaid ? 'selected' : ''}>Oui</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Note</label>
          <textarea class="form-control" name="note" rows="2" placeholder="Informations complémentaires">${m ? Utils.escape(m.note||'') : ''}</textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="Modal.close()">Annuler</button>
          <button type="submit" class="btn btn-primary">${id ? 'Modifier' : 'Ajouter'}</button>
        </div>
      </form>
    `;
    Modal.open(id ? 'Modifier le membre' : 'Nouvel membre', form);
  },

  /* ---------- Save ---------- */
  save(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      lastName:     fd.get('lastName').trim(),
      firstName:    fd.get('firstName').trim(),
      email:        fd.get('email').trim(),
      phone:        fd.get('phone').trim(),
      address:      fd.get('address').trim(),
      country:      fd.get('country').trim(),
      birthDate:    fd.get('birthDate'),
      year:         parseInt(fd.get('year')) || new Date().getFullYear(),
      adhesionFee:  parseFloat(fd.get('adhesionFee')) || 0,
      adhesionPaid: fd.get('adhesionPaid') === 'true',
      note:         fd.get('note').trim(),
    };
    if (!data.lastName || !data.firstName) {
      Toast.show('Nom et prénom sont obligatoires.', 'error'); return;
    }

    // Unicité nom + prénom
    const existing = DB.getMembers().find(m =>
      m.id !== id &&
      (m.lastName || '').trim().toLowerCase() === data.lastName.toLowerCase() &&
      (m.firstName || '').trim().toLowerCase() === data.firstName.toLowerCase()
    );
    if (existing) {
      Toast.show(`Le membre ${data.lastName} ${data.firstName} existe déjà.`, 'error');
      return;
    }

    // Info si l'adhésion n'est pas encore payée — on laisse quand même inscrire
    if (!id && !data.adhesionPaid) {
      Toast.show('ℹ️ Ce membre est inscrit, mais ses frais d\'adhésion ne sont pas encore payés.', 'info');
    }

    if (id) {
      DB.updateMember(id, data);
      Toast.show('Membre modifié.', 'success');
    } else {
      DB.addMember(data);
      Toast.show('Membre ajouté.', 'success');
    }
    Modal.close();
    this.render();
  },

  /* ---------- Delete ---------- */
  delete(id) {
    Modal.confirm('Supprimer le membre', 'Voulez-vous vraiment supprimer ce membre ? Ses transactions seront conservées sous le statut "Ancien membre".', 'Supprimer', () => {
      const m = DB.getMembers().find(x => x.id === id);
      if (m) {
        const fullName = `${(m.lastName || '').toUpperCase()} ${m.firstName || ''}`.trim();
        let txList = DB.getTransactions();
        let updated = false;
        txList = txList.map(t => {
          if (t.memberId === id) {
            updated = true;
            return {
              ...t,
              memberId: null,
              manualMemberName: fullName,
              isFormerMember: true
            };
          }
          return t;
        });
        if (updated) DB.saveTransactions(txList);
      }

      DB.deleteMember(id);
      Toast.show('Membre supprimé et transactions mises à jour.', 'info');
      this.render();
    }, true);
  },

  /* ---------- Export CSV ---------- */
  exportCSV() {
    const s = DB.getSettings();
    const year = s.currentYear;
    const devise = s.devise || 'GNF';
    const cotisation = s.cotisationAnnuelle || 0;
    const members = this._getFiltered(year, cotisation);

    const header = ['Nom','Prénom','Email','Téléphone','Pays','Adhésion payée','Frais adhésion','Total payé','Reste à payer','Statut'];
    const rows = members.map(m => {
      const totalPaid = this._getMemberPayments(m.id, year);
      const reste = Math.max(0, cotisation - totalPaid);
      const autoStatus = this._computeStatus(totalPaid, cotisation);
      const statusLabel = autoStatus === 'paid' ? 'Payée' : autoStatus === 'overdue' ? 'En retard' : 'En attente';
      return [
        `"${(m.lastName||'').replace(/"/g,'""')}"`,
        `"${(m.firstName||'').replace(/"/g,'""')}"`,
        m.email || '',
        m.phone || '',
        `"${(m.country||'').replace(/"/g,'""')}"`,
        m.adhesionPaid ? 'Oui' : 'Non',
        m.adhesionFee || 0,
        totalPaid,
        reste,
        statusLabel,
      ];
    });
    const csv = [header, ...rows].map(r => r.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `membres_${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.show('Export CSV téléchargé.', 'success');
  },
};
