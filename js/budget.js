/* ============================================================
   BUDGET PAGE
   ============================================================ */
const Budget = {
  charts: {},

  render() {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';

    const el = document.getElementById('page-budget');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Budget prévisionnel</div>
          <div class="page-subtitle">Exercice ${year}</div>
        </div>
        <button class="btn btn-success" onclick="Budget.openForm()">＋ Ajouter une ligne</button>
      </div>

      <!-- Summary -->
      <div class="stats-grid" id="budgetStats" style="grid-template-columns:repeat(4,1fr);margin-bottom:20px"></div>

      <!-- Chart + Lines -->
      <div class="grid-2" style="margin-bottom:20px">
        <div class="card">
          <div class="card-header"><span class="card-title">Vue globale (Prévu vs Réel)</span></div>
          <div class="chart-container"><canvas id="budgetChart"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><span class="card-title">Taux d'exécution</span></div>
          <div id="budgetProgress" style="overflow-y:auto;max-height:280px;padding:0 4px"></div>
        </div>
      </div>

      <!-- Income lines -->
      <div class="card" style="margin-bottom:16px">
        <div class="card-header">
          <span class="card-title">📥 Recettes prévues</span>
        </div>
        <div id="budgetIncomeLines"></div>
      </div>

      <!-- Expense lines -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">📤 Dépenses prévues</span>
        </div>
        <div id="budgetExpenseLines"></div>
      </div>
    `;

    this._renderAll(year, devise);
  },

  _renderAll(year, devise) {
    let budget = DB.getBudget().map(l => ({ ...l }));
    const settings = DB.getSettings();
    const membersCount = DB.getMembers().filter(m => !m.year || Number(year) >= Number(m.year)).length;
    const expectedCotisations = membersCount * (settings.cotisationAnnuelle || 0);

    const existingCotisLine = budget.find(l => l.type === 'income' && l.category === 'Cotisations');
    if (existingCotisLine) {
      existingCotisLine.amount = expectedCotisations;
      existingCotisLine.isAuto = true;
      if (!existingCotisLine.label) existingCotisLine.label = 'Cotisations';
    } else {
      budget.push({
        id: 'auto-cotis',
        type: 'income',
        category: 'Cotisations',
        label: 'Cotisations',
        amount: expectedCotisations,
        isAuto: true
      });
    }

    const allTx  = DB.getTransactions().filter(t => new Date(t.date).getFullYear() === year);

    const incomeLines  = budget.filter(l => l.type === 'income');
    const expenseLines = budget.filter(l => l.type === 'expense');

    // Actual totals by category
    const actualIncome  = {};
    const actualExpense = {};
    allTx.forEach(t => {
      const cat = t.category || 'Autre';
      if (t.type === 'income')  actualIncome[cat]  = (actualIncome[cat]  || 0) + Number(t.amount);
      if (t.type === 'expense') actualExpense[cat] = (actualExpense[cat] || 0) + Number(t.amount);
    });

    // Stats
    const plannedIn  = Utils.sum(incomeLines,  'amount');
    const plannedOut = Utils.sum(expenseLines, 'amount');
    const realIn     = Utils.sum(allTx.filter(t => t.type === 'income'),  'amount');
    const realOut    = Utils.sum(allTx.filter(t => t.type === 'expense'), 'amount');

    document.getElementById('budgetStats').innerHTML = `
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon green"  style="width:36px;height:36px;font-size:16px">📋</div>
        <div class="stat-info"><div class="stat-label">Recettes prévues</div><div class="stat-value" style="font-size:16px">${Utils.formatMoney(plannedIn, devise)}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon red"    style="width:36px;height:36px;font-size:16px">📋</div>
        <div class="stat-info"><div class="stat-label">Dépenses prévues</div><div class="stat-value" style="font-size:16px">${Utils.formatMoney(plannedOut, devise)}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon green"  style="width:36px;height:36px;font-size:16px">✅</div>
        <div class="stat-info"><div class="stat-label">Recettes réelles</div><div class="stat-value amount-positive" style="font-size:16px">${Utils.formatMoney(realIn, devise)}</div></div>
      </div>
      <div class="stat-card" style="padding:14px">
        <div class="stat-icon red"    style="width:36px;height:36px;font-size:16px">💸</div>
        <div class="stat-info"><div class="stat-label">Dépenses réelles</div><div class="stat-value amount-negative" style="font-size:16px">${Utils.formatMoney(realOut, devise)}</div></div>
      </div>
    `;

    // Budget chart
    this._renderBudgetChart(plannedIn, plannedOut, realIn, realOut, devise);

    // Progress bars
    const allLines = [...incomeLines.map(l => ({ ...l, actual: actualIncome[l.category] || 0 })),
                      ...expenseLines.map(l => ({ ...l, actual: actualExpense[l.category] || 0 }))];
    const progressHTML = allLines.map(l => {
      const pct = l.amount > 0 ? Math.min(100, (l.actual / l.amount) * 100) : 0;
      const cls  = pct >= 100 ? (l.type === 'expense' ? 'danger' : 'success') : pct >= 80 ? 'warning' : 'primary';
      return `
        <div class="budget-line">
          <div class="budget-line-header">
            <div class="budget-line-name">${Utils.escape(l.category||l.label)} <span class="badge ${l.type==='income'?'badge-success':'badge-danger'}" style="font-size:10px">${l.type==='income'?'Rec.':'Dép.'}</span></div>
            <div class="budget-line-amounts">${Utils.formatMoney(l.actual, devise)} / ${Utils.formatMoney(l.amount, devise)} <strong>(${pct.toFixed(0)}%)</strong></div>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar ${cls}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
    document.getElementById('budgetProgress').innerHTML = progressHTML || '<div class="empty-state" style="padding:24px"><p>Aucune ligne budget</p></div>';

    // Income lines
    document.getElementById('budgetIncomeLines').innerHTML = this._renderLines(incomeLines, actualIncome, devise);
    // Expense lines
    document.getElementById('budgetExpenseLines').innerHTML = this._renderLines(expenseLines, actualExpense, devise);
  },

  _renderLines(lines, actual, devise) {
    if (!lines.length) return '<div class="empty-state" style="padding:24px"><div class="empty-icon" style="font-size:32px">📋</div><p>Aucune ligne</p></div>';

    const rows = lines.map(l => {
      const realAmt = actual[l.category] || 0;
      const diff    = l.type === 'income' ? realAmt - l.amount : l.amount - realAmt;
      const diffCls = diff >= 0 ? 'amount-positive' : 'amount-negative';
      const pct     = l.amount > 0 ? ((realAmt / l.amount) * 100).toFixed(0) : '—';
      const diffLabel = l.type === 'expense'
        ? (diff >= 0 ? '💡 Économie' : '⚠️ Dépassement')
        : (diff >= 0 ? '📈 Surplus' : '📉 Déficit');
      return `
        <tr>
          <td><strong>${Utils.escape(l.label||l.category)}</strong></td>
          <td>${Utils.escape(l.category||'–')}</td>
          <td class="text-right">${Utils.formatMoney(l.amount, devise)}</td>
          <td class="text-right">${Utils.formatMoney(realAmt, devise)}</td>
          <td class="text-right ${diffCls}">
            ${diff >= 0 ? '+' : ''}${Utils.formatMoney(diff, devise)}
            <div style="font-size:10px;font-weight:400;margin-top:1px;">${Math.abs(diff) > 0 ? diffLabel : ''}</div>
          </td>
          <td class="text-right">${pct}%</td>
          <td class="text-right">
            ${l.isAuto ? '<span class="badge badge-info" style="font-size:10px;background:var(--blue-100);color:var(--blue-700)">Auto</span>' : `
            <button class="btn btn-ghost btn-icon btn-sm" onclick="Budget.openForm('${l.id}')">✏️</button>
            <button class="btn btn-ghost btn-icon btn-sm" onclick="Budget.deleteLine('${l.id}')">🗑️</button>
            `}
          </td>
        </tr>
      `;
    }).join('');

    const total    = Utils.sum(lines, 'amount');
    const totalAct = lines.reduce((s, l) => s + (actual[l.category] || 0), 0);
    const totalDif = lines[0].type === 'income' ? totalAct - total : total - totalAct;

    return `
      <table>
        <thead><tr>
          <th>Libellé</th><th>Catégorie</th>
          <th class="text-right">Prévu</th><th class="text-right">Réel</th>
          <th class="text-right">Écart</th><th class="text-right">Exec.</th><th class="text-right">Actions</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr style="background:var(--gray-50);font-weight:700">
            <td colspan="2">TOTAL</td>
            <td class="text-right">${Utils.formatMoney(total, devise)}</td>
            <td class="text-right">${Utils.formatMoney(totalAct, devise)}</td>
            <td class="text-right ${totalDif >= 0 ? 'amount-positive' : 'amount-negative'}">${totalDif >= 0 ? '+' : ''}${Utils.formatMoney(totalDif, devise)}</td>
            <td></td><td></td>
          </tr>
        </tfoot>
      </table>
    `;
  },

  _renderBudgetChart(plannedIn, plannedOut, realIn, realOut, devise) {
    const ctx = document.getElementById('budgetChart');
    if (!ctx) return;
    if (this.charts.budget) this.charts.budget.destroy();
    this.charts.budget = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Recettes', 'Dépenses'],
        datasets: [
          { label: 'Prévu', data: [plannedIn, plannedOut], backgroundColor: ['rgba(37,99,235,0.6)', 'rgba(37,99,235,0.6)'], borderRadius: 4 },
          { label: 'Réel',  data: [realIn,    realOut   ], backgroundColor: ['rgba(22,163,74,0.7)', 'rgba(220,38,38,0.7)'], borderRadius: 4 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: { y: { ticks: { callback: v => Utils.formatMoney(v, devise) } } },
      },
    });
  },

  openForm(id = null) {
    const cats = DB.getCategories();
    let line = null;
    if (id) line = DB.getBudget().find(l => l.id === id);

    const catOptions = (type, selected) => cats.filter(c => c.type === type)
      .map(c => `<option value="${Utils.escape(c.name)}" ${c.name === selected ? 'selected' : ''}>${Utils.escape(c.name)}</option>`).join('');

    const form = `
      <form id="budgetForm" onsubmit='Budget.save(event, ${JSON.stringify(id)})'>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Type *</label>
            <select class="form-control" name="type" id="budgetFormType" onchange="Budget._updateBudgetCats(this.value)" required>
              <option value="income"  ${!line||line.type==='income'  ?'selected':''}>Recette</option>
              <option value="expense" ${line&&line.type==='expense' ?'selected':''}>Dépense</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Catégorie *</label>
            <select class="form-control" name="category" id="budgetFormCat" required>
              ${catOptions(line ? line.type : 'income', line ? line.category : '')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Libellé</label>
          <input class="form-control" type="text" name="label" value="${line ? Utils.escape(line.label||'') : ''}" placeholder="Ex: Cotisations 2026" />
        </div>
        <div class="form-group">
          <label class="form-label">Montant prévu (GNF) *</label>
          <input class="form-control" type="number" name="amount" step="0.01" min="0" value="${line ? line.amount : ''}" placeholder="0.00" required />
        </div>
        <div class="form-group">
          <label class="form-label">Note</label>
          <textarea class="form-control" name="note" rows="2">${line ? Utils.escape(line.note||'') : ''}</textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="Modal.close()">Annuler</button>
          <button type="submit" class="btn btn-primary">${id ? 'Modifier' : 'Ajouter'}</button>
        </div>
      </form>
    `;
    Modal.open(id ? 'Modifier la ligne budget' : 'Nouvelle ligne budget', form);
  },

  _updateBudgetCats(type) {
    const cats = DB.getCategories().filter(c => c.type === type);
    const sel = document.getElementById('budgetFormCat');
    if (!sel) return;
    sel.innerHTML = cats.map(c => `<option value="${Utils.escape(c.name)}">${Utils.escape(c.name)}</option>`).join('');
  },

  save(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      type:     fd.get('type'),
      category: fd.get('category'),
      label:    fd.get('label').trim(),
      amount:   parseFloat(fd.get('amount')),
      note:     fd.get('note').trim(),
    };
    if (!data.category || isNaN(data.amount) || data.amount < 0) {
      Toast.show('Veuillez remplir correctement le formulaire.', 'error'); return;
    }
    if (id) {
      DB.updateBudgetLine(id, data);
      Toast.show('Ligne modifiée.', 'success');
    } else {
      DB.addBudgetLine(data);
      Toast.show('Ligne ajoutée.', 'success');
    }
    Modal.close();
    this.render();
  },

  deleteLine(id) {
    Modal.confirm('Supprimer la ligne', 'Voulez-vous vraiment supprimer cette ligne budgétaire ?', 'Supprimer', () => {
      DB.deleteBudgetLine(id);
      Toast.show('Ligne supprimée.', 'info');
      this.render();
    }, true);
  },
};
