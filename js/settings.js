/* ============================================================
   SETTINGS PAGE
   ============================================================ */
const Settings = {
  render() {
    const s    = DB.getSettings();
    const cats = DB.getCategories();
    const user = Auth.currentUser;

    const el = document.getElementById('page-settings');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Paramètres</div>
          <div class="page-subtitle">Configuration du club et des catégories</div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Club info -->
        <div class="card">
          <div class="card-header"><span class="card-title"><img src="img/Logo_vectorized.png" alt="" style="width:20px;height:20px;vertical-align:middle;margin-right:6px;object-fit:contain">Informations du club</span></div>
          <form id="settingsForm" onsubmit="Settings.saveGeneral(event)">
            <div class="form-group">
              <label class="form-label">Nom du club</label>
              <input class="form-control" type="text" name="clubName" value="${Utils.escape(s.clubName||'')}" placeholder="Le Grison Club" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Nom du trésorier(e)</label>
                <input class="form-control" type="text" name="treasurerName" value="${Utils.escape(s.treasurerName||'')}" placeholder="Mamadou Diallo" />
              </div>
              <div class="form-group">
                <label class="form-label">Nom du président(e)</label>
                <input class="form-control" type="text" name="presidentName" value="${Utils.escape(s.presidentName||'')}" placeholder="Fatoumata Barry" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Adresse du siège</label>
              <input class="form-control" type="text" name="address" value="${Utils.escape(s.address||'')}" placeholder="Conakry, Kaloum" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Exercice en cours</label>
                <input class="form-control" type="number" name="currentYear" value="${s.currentYear||new Date().getFullYear()}" min="2017" max="${new Date().getFullYear()}" />
              </div>
              <div class="form-group">
                <label class="form-label">Devise</label>
                <select class="form-control" name="devise">
                  <option value="GNF" ${s.devise==='GNF'||!s.devise?'selected':''}>GNF – Franc guinéen</option>
                  <option value="€" ${s.devise==='€'?'selected':''}>€ – Euro</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Cotisation annuelle (GNF)</label>
                <input class="form-control" type="number" name="cotisationAnnuelle" step="0.01" min="0" value="${s.cotisationAnnuelle||0}" placeholder="200000" />
              </div>
              <div class="form-group">
                <label class="form-label">Frais d'adhésion par défaut (GNF)</label>
                <input class="form-control" type="number" name="defaultAdhesionFee" step="0.01" min="0" value="${s.defaultAdhesionFee||0}" placeholder="50000" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Solde initial de la caisse (GNF)</label>
              <input class="form-control" type="number" name="soldeInitial" step="0.01" value="${s.soldeInitial||0}" placeholder="0" />
              <small style="color:var(--gray-500);font-size:11px;margin-top:4px;display:block;">Montant en caisse avant la première transaction enregistrée dans l'application.</small>
            </div>
            <div class="form-actions" style="justify-content:flex-end">
              <button type="submit" class="btn btn-primary">💾 Enregistrer</button>
            </div>
          </form>
        </div>

        <!-- Account & Data management -->
        <div class="card">
          <!-- Account info -->
          <div class="card-header"><span class="card-title">👤 Mon compte</span></div>
          <div style="font-size:13px;color:var(--gray-600);line-height:1.8;margin-bottom:16px">
            <div><strong>Nom :</strong> ${Utils.escape(user ? user.displayName : '')}</div>
            <div><strong>Email :</strong> ${Utils.escape(user ? user.email : '')}</div>
          </div>
          <button class="btn btn-outline btn-sm" onclick="Auth.logout()">🚪 Se déconnecter</button>

          <div class="card-header" style="margin-top:24px;padding-top:16px;border-top:1px solid var(--gray-200)">
            <span class="card-title">🗄️ Gestion des données</span>
          </div>
          <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">
            Exportez toutes les données de l'application ou importez une sauvegarde.
          </p>
          <div class="flex gap-2" style="flex-direction:column">
            <button class="btn btn-outline w-full" onclick="Settings.exportData()">📤 Exporter toutes les données (JSON)</button>
            <label class="btn btn-outline w-full" style="cursor:pointer;text-align:center">
              📥 Importer une sauvegarde (JSON)
              <input type="file" accept=".json" style="display:none" onchange="Settings.importData(event)" />
            </label>
            <hr style="border:none;border-top:1px solid var(--gray-200);margin:8px 0" />
            <button class="btn w-full" style="background:#fee2e2;color:#dc2626;border:1px solid #fca5a5" onclick="Settings.resetAll()">
              ⚠️ Réinitialiser toutes les données
            </button>
          </div>

          <div class="card-header" style="margin-top:24px;padding-top:16px;border-top:1px solid var(--gray-200)">
            <span class="card-title">ℹ️ À propos</span>
          </div>
          <div style="font-size:13px;color:var(--gray-600);line-height:1.7">
            <div><strong>Application :</strong> Le Grison Club – Trésorerie</div>
            <div><strong>Version :</strong> 2.0.0</div>
            <div><strong>Données :</strong> Synchronisées via Firebase</div>
          </div>
        </div>
      </div>

      <!-- Categories -->
      <div class="card" style="margin-top:20px">
        <div class="card-header">
          <span class="card-title">🏷️ Catégories</span>
          <button class="btn btn-sm btn-success" onclick="Settings.openCatForm()">＋ Ajouter</button>
        </div>
        <div class="grid-2" style="gap:0">
          <div>
            <div style="padding:12px 16px;font-weight:600;font-size:13px;color:var(--gray-700);background:var(--gray-50);border-bottom:1px solid var(--gray-200)">📥 Recettes</div>
            <div id="catIncomeList"></div>
          </div>
          <div style="border-left:1px solid var(--gray-200)">
            <div style="padding:12px 16px;font-weight:600;font-size:13px;color:var(--gray-700);background:var(--gray-50);border-bottom:1px solid var(--gray-200)">📤 Dépenses</div>
            <div id="catExpenseList"></div>
          </div>
        </div>
      </div>
    `;

    this._renderCats(cats);
  },

  saveGeneral(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const current = DB.getSettings();
    const updated = {
      ...current,
      clubName:           fd.get('clubName').trim(),
      treasurerName:      fd.get('treasurerName').trim(),
      presidentName:      fd.get('presidentName').trim(),
      address:            fd.get('address').trim(),
      currentYear:        Math.min(parseInt(fd.get('currentYear')) || new Date().getFullYear(), new Date().getFullYear()),
      cotisationAnnuelle: parseFloat(fd.get('cotisationAnnuelle')) || 0,
      defaultAdhesionFee: parseFloat(fd.get('defaultAdhesionFee')) || 0,
      soldeInitial:       parseFloat(fd.get('soldeInitial')) || 0,
      devise:             fd.get('devise'),
    };
    DB.saveSettings(updated);
    const yearEl = document.getElementById('currentYear');
    if (yearEl) yearEl.textContent = updated.currentYear;

    // Update sidebar club name
    const clubNameEl = document.getElementById('sidebar-club-name');
    if (clubNameEl) clubNameEl.textContent = updated.clubName;

    Toast.show('Paramètres enregistrés.', 'success');
  },

  _renderCats(cats) {
    const income  = cats.filter(c => c.type === 'income');
    const expense = cats.filter(c => c.type === 'expense');

    const row = (c) => `
      <div class="cat-row" style="display:flex;align-items:center;padding:10px 16px;border-bottom:1px solid var(--gray-100);gap:10px">
        <span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${c.color};flex-shrink:0"></span>
        <span style="flex:1;font-size:13px">${Utils.escape(c.name)}</span>
        <button class="btn btn-ghost btn-icon btn-sm" onclick="Settings.openCatForm('${c.id}')">✏️</button>
        <button class="btn btn-ghost btn-icon btn-sm" onclick="Settings.deleteCat('${c.id}')">🗑️</button>
      </div>`;

    const inEl = document.getElementById('catIncomeList');
    const exEl = document.getElementById('catExpenseList');
    if (inEl) inEl.innerHTML = income.length  ? income.map(row).join('')  : '<div style="padding:16px;font-size:13px;color:var(--gray-400)">Aucune catégorie</div>';
    if (exEl) exEl.innerHTML = expense.length ? expense.map(row).join('') : '<div style="padding:16px;font-size:13px;color:var(--gray-400)">Aucune catégorie</div>';
  },

  openCatForm(id = null) {
    const cat = id ? DB.getCategories().find(c => c.id === id) : null;
    const form = `
      <form id="catForm" onsubmit='Settings.saveCat(event, ${JSON.stringify(id)})'>
        <div class="form-group">
          <label class="form-label">Nom *</label>
          <input class="form-control" type="text" name="name" value="${cat ? Utils.escape(cat.name) : ''}" placeholder="Ex: Cotisations" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Type *</label>
            <select class="form-control" name="type" required>
              <option value="income"  ${!cat||cat.type==='income' ?'selected':''}>Recette</option>
              <option value="expense" ${cat&&cat.type==='expense'?'selected':''}>Dépense</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Couleur</label>
            <input class="form-control" type="color" name="color" value="${cat ? cat.color : '#64748b'}" style="height:38px;padding:4px 6px;cursor:pointer" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="Modal.close()">Annuler</button>
          <button type="submit" class="btn btn-primary">${id ? 'Modifier' : 'Ajouter'}</button>
        </div>
      </form>
    `;
    Modal.open(id ? 'Modifier la catégorie' : 'Nouvelle catégorie', form);
  },

  saveCat(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      name:  fd.get('name').trim(),
      type:  fd.get('type'),
      color: fd.get('color'),
    };
    if (!data.name) { Toast.show('Le nom est obligatoire.', 'error'); return; }
    const cats = DB.getCategories();
    if (id) {
      DB.saveCategories(cats.map(c => c.id === id ? { ...c, ...data } : c));
      Toast.show('Catégorie modifiée.', 'success');
    } else {
      data.id = Utils.uid();
      DB.saveCategories([...cats, data]);
      Toast.show('Catégorie ajoutée.', 'success');
    }
    Modal.close();
    this._renderCats(DB.getCategories());
  },

  deleteCat(id) {
    Modal.confirm('Supprimer la catégorie', 'Supprimer cette catégorie ? Les transactions associées conserveront leur ancienne catégorie.', 'Supprimer', () => {
      DB.saveCategories(DB.getCategories().filter(c => c.id !== id));
      Toast.show('Catégorie supprimée.', 'info');
      this._renderCats(DB.getCategories());
    }, true);
  },

  /* ---- Data export / import ---- */
  exportData() {
    const data = {
      exportedAt:   new Date().toISOString(),
      settings:     DB.getSettings(),
      transactions: DB.getTransactions(),
      members:      DB.getMembers(),
      budget:       DB.getBudget(),
      categories:   DB.getCategories(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `grison_club_backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.show('Sauvegarde exportée.', 'success');
  },

  importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.settings && !data.transactions) throw new Error('Format invalide');
        Modal.confirm('Importer des données', 'Importer ces données ? Toutes les données actuelles seront remplacées.', 'Importer', () => {
          if (data.settings)     DB.saveSettings(data.settings);
          if (data.transactions) DB.saveTransactions(data.transactions);
          if (data.members)      DB.saveMembers(data.members);
          if (data.budget)       DB.saveBudget(data.budget);
          if (data.categories)   DB.saveCategories(data.categories);
          Toast.show('Données importées avec succès.', 'success');
          App.navigate('dashboard');
        }, true);
      } catch {
        Toast.show('Fichier invalide ou corrompu.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  },

  async resetAll() {
    Modal.confirm('Réinitialiser', '⚠️ Supprimer TOUTES les données ? Cette action est irréversible. Voulez-vous vraiment tout effacer ?', 'Oui, tout supprimer', () => {
      try {
        // Reset to defaults in Firestore
        DB.saveTransactions([]);
        DB.saveMembers([]);
        DB.saveBudget([]);
        DB.saveCategories(null);  // Will use defaults on next read
        DB._cache.categories = null;
        const s = DB.getSettings();
        DB.saveSettings({
          ...s,
          treasurerName: '',
          presidentName: '',
          address: '',
          cotisationAnnuelle: 200000,
          defaultAdhesionFee: 50000,
        });
        Toast.show('Données réinitialisées.', 'info');
        App.navigate('dashboard');
      } catch (err) {
        console.error('Reset error:', err);
        Toast.show('Erreur lors de la réinitialisation.', 'error');
      }
    }, true);
  },
};
