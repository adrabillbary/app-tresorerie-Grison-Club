/* ============================================================
   DASHBOARD PAGE
   ============================================================ */
const Dashboard = {
  charts: {},

  render() {
    const settings = DB.getSettings();
    const year = settings.currentYear;
    const devise = settings.devise || 'GNF';
    const soldeInitial = settings.soldeInitial || 0;
    const allTx = DB.getTransactions().filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === year;
    });
    const members = DB.getMembers();

    const income  = allTx.filter(t => t.type === 'income');
    const expense = allTx.filter(t => t.type === 'expense');
    const totalIn  = Utils.sum(income, 'amount');
    const totalOut = Utils.sum(expense, 'amount');
    const resultatExercice = totalIn - totalOut;

    // Solde de caisse = solde initial + ALL recettes - ALL dépenses (toutes années)
    const allTransactions = DB.getTransactions();
    const totalAllIn  = Utils.sum(allTransactions.filter(t => t.type === 'income'), 'amount');
    const totalAllOut = Utils.sum(allTransactions.filter(t => t.type === 'expense'), 'amount');
    const soldeCaisse = soldeInitial + totalAllIn - totalAllOut;

    // Members stats
    const cotisation = settings.cotisationAnnuelle || 0;
    const membersYear = members.filter(m => !m.year || Number(year) >= Number(m.year));
    
    const cotisCat = DB.getCategories().find(c => c.id === '1');
    const cotisCatName = cotisCat ? cotisCat.name : 'Cotisations';
    
    let paidCount = 0;
    let totalCotisPercues = 0;
    
    membersYear.forEach(m => {
      const tp = allTx
        .filter(t => t.memberId === m.id && t.category === cotisCatName)
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
        
      totalCotisPercues += tp;
      if (cotisation <= 0 || tp >= cotisation) {
        paidCount++;
      }
    });

    // Welcome greeting
    const hour = new Date().getHours();
    const greeting = hour < 18 ? 'Bonjour' : 'Bonsoir';
    const firstName = (Auth.currentUser?.displayName || '').split(' ')[0] || '';

    const el = document.getElementById('page-dashboard');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">${greeting}${firstName ? ' ' + Utils.escape(firstName) : ''} 👋</div>
          <div class="page-subtitle">Exercice ${year} · ${settings.clubName}</div>
        </div>
        <div class="flex gap-2">
          ${YearPicker.html('dashYearFilter', year)}
        </div>
      </div>

      <!-- Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon blue">💰</div>
          <div class="stat-info">
            <div class="stat-label">Solde de caisse</div>
            <div class="stat-value ${soldeCaisse >= 0 ? 'amount-positive' : 'amount-negative'}">${Utils.formatMoney(soldeCaisse, devise)}</div>
            <div class="stat-change ${resultatExercice >= 0 ? 'positive' : 'negative'}">${resultatExercice >= 0 ? '▲' : '▼'} ${resultatExercice >= 0 ? '+' : ''}${Utils.formatMoney(resultatExercice, devise)} sur ${year}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">📥</div>
          <div class="stat-info">
            <div class="stat-label">Total Recettes</div>
            <div class="stat-value amount-positive">${Utils.formatMoney(totalIn, devise)}</div>
            <div class="stat-change">${income.length} transaction(s)</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon red">📤</div>
          <div class="stat-info">
            <div class="stat-label">Total Dépenses</div>
            <div class="stat-value amount-negative">${Utils.formatMoney(totalOut, devise)}</div>
            <div class="stat-change">${expense.length} transaction(s)</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange">👥</div>
          <div class="stat-info">
            <div class="stat-label">Membres à jour</div>
            <div class="stat-value">${paidCount} / ${membersYear.length}</div>
            <div class="stat-change">${Utils.formatMoney(totalCotisPercues, devise)} de cotisations</div>
          </div>
        </div>
      </div>

      <!-- Charts -->
      <div class="grid-2 mb-4">
        <div class="card">
          <div class="card-header">
            <span class="card-title">Flux mensuels</span>
          </div>
          <div class="chart-container">
            <canvas id="monthlyChart"></canvas>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <span class="card-title">Répartition par catégorie</span>
            <div style="display:flex;gap:6px;">
              <button id="chartTabIncome" class="btn btn-sm btn-success" onclick="Dashboard._switchChartTab('income')" style="font-size:11px;">📥 Recettes</button>
              <button id="chartTabExpense" class="btn btn-sm btn-outline" onclick="Dashboard._switchChartTab('expense')" style="font-size:11px;">📤 Dépenses</button>
            </div>
          </div>
          <div class="chart-container">
            <canvas id="incomeChart" style="display:block;"></canvas>
            <canvas id="expenseChart" style="display:none;"></canvas>
          </div>
        </div>
      </div>

      <!-- Recent transactions -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">Dernières transactions</span>
          <button class="btn btn-sm btn-outline" onclick="App.navigate('transactions')">Voir tout</button>
        </div>
        <div class="table-container recent-table-wrap">
          ${this._recentTable(allTx, devise)}
        </div>
      </div>
    `;

    // Year filter
    YearPicker.init('dashYearFilter', (val) => {
      const s = DB.getSettings();
      s.currentYear = val;
      DB.saveSettings(s);
      document.getElementById('currentYear').textContent = val;
      this.render();
    });

    this._renderMonthlyChart(allTx, year, devise);
    this._renderIncomeChart(income, devise);
    this._renderExpenseChart(expense, devise);
  },

  _switchChartTab(tab) {
    const incCanvas = document.getElementById('incomeChart');
    const expCanvas = document.getElementById('expenseChart');
    const btnInc = document.getElementById('chartTabIncome');
    const btnExp = document.getElementById('chartTabExpense');
    if (!incCanvas || !expCanvas) return;
    if (tab === 'income') {
      incCanvas.style.display = 'block';
      expCanvas.style.display = 'none';
      btnInc.className = 'btn btn-sm btn-success';
      btnExp.className = 'btn btn-sm btn-outline';
    } else {
      incCanvas.style.display = 'none';
      expCanvas.style.display = 'block';
      btnInc.className = 'btn btn-sm btn-outline';
      btnExp.className = 'btn btn-sm btn-danger';
    }
  },

  _recentTable(allTx, devise) {
    const recent = [...allTx]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);

    if (!recent.length) return `<div class="empty-state"><div class="empty-icon">💸</div><p>Aucune transaction</p><small>Ajoutez votre première transaction</small></div>`;

    const rows = recent.map(t => `
      <tr>
        <td>${Utils.formatDate(t.date)}</td>
        <td>${Utils.escape(t.label)}</td>
        <td><span class="badge ${t.type === 'income' ? 'badge-success' : 'badge-danger'}">${t.type === 'income' ? 'Recette' : 'Dépense'}</span></td>
        <td>${Utils.escape(t.category || '–')}</td>
        <td class="text-right ${t.type === 'income' ? 'amount-positive' : 'amount-negative'}">
          ${t.type === 'income' ? '+' : '-'}${Utils.formatMoney(t.amount, devise)}
        </td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>Date</th><th>Libellé</th><th>Type</th><th>Catégorie</th><th class="text-right">Montant</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  },

  _renderMonthlyChart(allTx, year, devise) {
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const incomeByMonth  = months.map(m => Utils.sum(allTx.filter(t => t.type === 'income'  && new Date(t.date).getMonth() + 1 === m), 'amount'));
    const expenseByMonth = months.map(m => Utils.sum(allTx.filter(t => t.type === 'expense' && new Date(t.date).getMonth() + 1 === m), 'amount'));

    const ctx = document.getElementById('monthlyChart');
    if (!ctx) return;
    if (this.charts.monthly) this.charts.monthly.destroy();
    this.charts.monthly = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: months.map(m => Utils.monthName(m).slice(0, 3)),
        datasets: [
          { label: 'Recettes', data: incomeByMonth,  backgroundColor: 'rgba(22,163,74,0.7)',  borderRadius: 4 },
          { label: 'Dépenses', data: expenseByMonth, backgroundColor: 'rgba(220,38,38,0.7)',  borderRadius: 4 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          y: { ticks: { callback: v => Utils.formatMoney(v, devise) } },
        },
      },
    });
  },

  _renderIncomeChart(incomes, devise) {
    const byCat = {};
    incomes.forEach(t => { byCat[t.category || 'Autre'] = (byCat[t.category || 'Autre'] || 0) + Number(t.amount); });
    const labels = Object.keys(byCat);
    const data   = labels.map(k => byCat[k]);

    const ctx = document.getElementById('incomeChart');
    if (!ctx) return;
    if (this.charts.income) this.charts.income.destroy();

    if (!data.length) {
      ctx.parentElement.innerHTML = '<div class="empty-state" style="height:100%;display:flex;flex-direction:column;justify-content:center"><div class="empty-icon">📊</div><p>Aucune recette</p></div>';
      return;
    }

    const colors = ['#16a34a','#0891b2','#7c3aed','#d97706','#64748b','#0e7490','#4f46e5','#dc2626'];
    this.charts.income = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors.slice(0, data.length), borderWidth: 2 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${Utils.formatMoney(ctx.parsed, devise)}` } },
        },
      },
    });
  },

  _renderExpenseChart(expenses, devise) {
    const byCat = {};
    expenses.forEach(t => { byCat[t.category || 'Autre'] = (byCat[t.category || 'Autre'] || 0) + Number(t.amount); });
    const labels = Object.keys(byCat);
    const data   = labels.map(k => byCat[k]);

    const ctx = document.getElementById('expenseChart');
    if (!ctx) return;
    if (this.charts.expense) this.charts.expense.destroy();

    if (!data.length) {
      ctx.parentElement.innerHTML = '<div class="empty-state" style="height:100%;display:flex;flex-direction:column;justify-content:center"><div class="empty-icon">📊</div><p>Aucune dépense</p></div>';
      return;
    }

    const colors = ['#dc2626','#ea580c','#ca8a04','#7c3aed','#0891b2','#64748b','#9ca3af','#16a34a'];
    this.charts.expense = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors.slice(0, data.length), borderWidth: 2 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` ${Utils.formatMoney(ctx.parsed, devise)}` } },
        },
      },
    });
  },
};
