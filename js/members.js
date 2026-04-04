/* ============================================================
   MEMBERS PAGE
   ============================================================ */
const Members = {
  filter: { search: '', status: 'all' },

  /* ---------- Jointure : calcul des paiements par membre ---------- */
  _getMemberPayments(memberId, year) {
    return DB.getTransactions()
      .filter(t => t.memberId === memberId && t.type === 'income' && new Date(t.date).getFullYear() === year)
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
    return DB.getMembers().filter(m => {
      const memberYear = m.year || year;
      if (memberYear !== year && m.year) return false;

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
    const all = DB.getMembers().filter(m => !m.year || m.year === year);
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
        <div class="stat-info"><div class="stat-label">Cotisations payées</div><div class="stat-value amount-positive" style="font-size:18px">${paid}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon orange" style="width:36px;height:36px;font-size:16px">⏳</div>
        <div class="stat-info"><div class="stat-label">En attente / retard</div><div class="stat-value amount-negative" style="font-size:18px">${pending + overdue}</div></div>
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
          <td>${Utils.escape(m.country||'–')}</td>
          <td>${adhesionBadge(m)}</td>
          <td class="text-right amount-positive">${Utils.formatMoney(totalPaid, devise)}</td>
          <td class="text-right ${reste > 0 ? 'amount-negative' : 'amount-positive'}">${Utils.formatMoney(reste, devise)}</td>
          <td>${statusBadge(autoStatus)}</td>
          <td class="text-right">
            <button class="btn btn-ghost btn-icon btn-sm" title="Modifier" onclick="Members.openForm('${m.id}')">✏️</button>
            <button class="btn btn-ghost btn-icon btn-sm" title="Supprimer" onclick="Members.delete('${m.id}')">🗑️</button>
          </td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Nom Prénom</th><th>Email</th><th>Téléphone</th><th>Pays</th>
            <th>Adhésion</th><th class="text-right">Payé</th><th class="text-right">Reste à payer</th>
            <th>Statut</th><th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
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
      <form id="memberForm" onsubmit="Members.save(event, ${JSON.stringify(id)})">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Nom *</label>
            <input class="form-control" type="text" name="lastName" value="${m ? Utils.escape(m.lastName||'') : ''}" placeholder="Dupont" required />
          </div>
          <div class="form-group">
            <label class="form-label">Prénom *</label>
            <input class="form-control" type="text" name="firstName" value="${m ? Utils.escape(m.firstName||'') : ''}" placeholder="Jean" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Email</label>
            <input class="form-control" type="email" name="email" value="${m ? Utils.escape(m.email||'') : ''}" placeholder="jean.dupont@email.fr" />
          </div>
          <div class="form-group">
            <label class="form-label">Téléphone</label>
            <input class="form-control" type="tel" name="phone" value="${m ? Utils.escape(m.phone||'') : ''}" placeholder="06 12 34 56 78" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Adresse</label>
            <input class="form-control" type="text" name="address" value="${m ? Utils.escape(m.address||'') : ''}" placeholder="Adresse complète" />
          </div>
          <div class="form-group">
            <label class="form-label">Pays de résidence</label>
            <input class="form-control" type="text" name="country" value="${m ? Utils.escape(m.country||'') : ''}" placeholder="Ex: France, Guinée…" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date de naissance</label>
            <input class="form-control" type="date" name="birthDate" value="${m ? (m.birthDate||'') : ''}" />
          </div>
          <div class="form-group">
            <label class="form-label">Année d'inscription</label>
            <input class="form-control" type="number" name="year" value="${m ? (m.year||year) : year}" min="2000" max="2099" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Frais d'adhésion (${settings.devise || 'GNF'}) *</label>
            <input class="form-control" type="number" name="adhesionFee" step="0.01" min="0" value="${m ? (m.adhesionFee ?? defaultAdhesionFee) : defaultAdhesionFee}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Adhésion payée</label>
            <select class="form-control" name="adhesionPaid">
              <option value="false" ${!m || !m.adhesionPaid ? 'selected' : ''}>Non</option>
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

    // Adhésion obligatoire pour un nouveau membre
    if (!id && !data.adhesionPaid) {
      Toast.show('Les frais d\'adhésion doivent être payés avant l\'inscription.', 'warning');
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
    if (!confirm('Supprimer ce membre ?')) return;
    DB.deleteMember(id);
    Toast.show('Membre supprimé.', 'info');
    this.render();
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
