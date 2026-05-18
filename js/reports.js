/* ============================================================
   REPORTS PAGE
   ============================================================ */
const Reports = {
  render() {
    const settings = DB.getSettings();
    const year = settings.currentYear;

    const el = document.getElementById('page-reports');
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Rapports</div>
          <div class="page-subtitle">Exercice ${year} · ${settings.clubName}</div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Rapport de synthèse -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">📊 Rapport de synthèse annuel</span>
          </div>
          <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">
            Génère un rapport complet de l'exercice : recettes, dépenses, solde, et bilan par catégorie.
          </p>
          <div class="form-group">
            <label class="form-label">Exercice</label>
            ${YearPicker.html('reportYear', year)}
          </div>
          <button class="btn btn-primary w-full" onclick="Reports.generateSynthese()">📄 Générer PDF</button>
        </div>

        <!-- Rapport membres -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">👥 Liste des membres</span>
          </div>
          <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">
            Liste complète des membres avec statut de cotisation pour l'exercice sélectionné.
          </p>
          <div class="form-group">
            <label class="form-label">Exercice</label>
            ${YearPicker.html('reportMemberYear', year)}
          </div>
          <div class="form-group">
            <label class="form-label">Statut</label>
            <select class="form-control" id="reportMemberStatus">
              <option value="all">Tous</option>
              <option value="paid">Payés uniquement</option>
              <option value="pending">En attente</option>
              <option value="overdue">En retard</option>
            </select>
          </div>
          <button class="btn btn-primary w-full" onclick="Reports.generateMembers()">📄 Générer PDF</button>
        </div>

        <!-- Rapport de trésorerie -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">💸 Journal de trésorerie</span>
          </div>
          <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">
            Journal chronologique de toutes les transactions avec solde cumulé.
          </p>
          <div class="form-group">
            <label class="form-label">Exercice</label>
            ${YearPicker.html('reportTxYear', year)}
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" id="reportTxType">
              <option value="all">Toutes les transactions</option>
              <option value="income">Recettes uniquement</option>
              <option value="expense">Dépenses uniquement</option>
            </select>
          </div>
          <button class="btn btn-primary w-full" onclick="Reports.generateJournal()">📄 Générer PDF</button>
        </div>

        <!-- Rapport budget -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">📋 Rapport d'exécution budgétaire</span>
          </div>
          <p style="color:var(--gray-600);font-size:13px;margin-bottom:16px">
            Comparaison entre le budget prévisionnel et les dépenses/recettes réelles.
          </p>
          <div class="form-group">
            <label class="form-label">Exercice</label>
            ${YearPicker.html('reportBudgetYear', year)}
          </div>
          <button class="btn btn-primary w-full" onclick="Reports.generateBudget()">📄 Générer PDF</button>
        </div>
      </div>

      <!-- Preview section -->
      <div class="card" style="margin-top:20px">
        <div class="card-header">
          <span class="card-title">🔍 Aperçu rapide – Exercice ${year}</span>
        </div>
        <div id="reportPreview">${this._buildPreview(year)}</div>
      </div>
    `;
  },


  _buildPreview(year) {
    const settings = DB.getSettings();
    const devise = settings.devise || 'GNF';
    const allTx  = DB.getTransactions().filter(t => new Date(t.date).getFullYear() === year);
    const members = DB.getMembers().filter(m => !m.year || Number(year) >= Number(m.year));

    const totalIn  = Utils.sum(allTx.filter(t => t.type === 'income'),  'amount');
    const totalOut = Utils.sum(allTx.filter(t => t.type === 'expense'), 'amount');
    const balance  = totalIn - totalOut;

    // Compute paid members dynamically (same logic as Dashboard)
    const cotisation = settings.cotisationAnnuelle || 0;
    const cotisCat = DB.getCategories().find(c => c.id === '1');
    const cotisCatName = cotisCat ? cotisCat.name : 'Cotisations';
    let paidM = 0;
    members.forEach(m => {
      const tp = allTx
        .filter(t => t.memberId === m.id && t.category === cotisCatName)
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      if (cotisation <= 0 || tp >= cotisation) paidM++;
    });

    // By category
    const byCatIn  = {};
    const byCatOut = {};
    allTx.forEach(t => {
      const cat = t.category || 'Autre';
      if (t.type === 'income')  byCatIn[cat]  = (byCatIn[cat]  || 0) + Number(t.amount);
      if (t.type === 'expense') byCatOut[cat] = (byCatOut[cat] || 0) + Number(t.amount);
    });

    const catRows = (obj, type) => Object.entries(obj).map(([cat, amt]) => `
      <tr>
        <td>${Utils.escape(cat)}</td>
        <td class="text-right ${type === 'income' ? 'amount-positive' : 'amount-negative'}">${Utils.formatMoney(amt, devise)}</td>
        <td class="text-right text-muted">${totalIn > 0 ? ((amt / (type === 'income' ? totalIn : totalOut)) * 100).toFixed(1) : 0}%</td>
      </tr>
    `).join('') || '<tr><td colspan="3" class="text-muted text-center">Aucune donnée</td></tr>';

    return `
      <div class="grid-2 mt-4">
        <div>
          <h4 style="font-size:14px;font-weight:600;color:var(--gray-700);margin-bottom:12px">Récapitulatif financier</h4>
          <table>
            <tbody>
              <tr><td>Total Recettes</td><td class="text-right amount-positive font-bold">${Utils.formatMoney(totalIn, devise)}</td></tr>
              <tr><td>Total Dépenses</td><td class="text-right amount-negative font-bold">${Utils.formatMoney(totalOut, devise)}</td></tr>
              <tr style="border-top:2px solid var(--gray-200)"><td><strong>Résultat</strong></td><td class="text-right ${balance >= 0 ? 'amount-positive' : 'amount-negative'} font-bold">${balance >= 0 ? '+' : ''}${Utils.formatMoney(balance, devise)}</td></tr>
              <tr><td>Membres à jour</td><td class="text-right">${paidM} / ${members.length}</td></tr>
              <tr><td>Nombre transactions</td><td class="text-right">${allTx.length}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h4 style="font-size:14px;font-weight:600;color:var(--gray-700);margin-bottom:12px">Recettes par catégorie</h4>
          <table>
            <thead><tr><th>Catégorie</th><th class="text-right">Montant</th><th class="text-right">Pourcentage</th></tr></thead>
            <tbody>${catRows(byCatIn, 'income')}</tbody>
          </table>
          <h4 style="font-size:14px;font-weight:600;color:var(--gray-700);margin:16px 0 12px">Dépenses par catégorie</h4>
          <table>
            <thead><tr><th>Catégorie</th><th class="text-right">Montant</th><th class="text-right">Pourcentage</th></tr></thead>
            <tbody>${catRows(byCatOut, 'expense')}</tbody>
          </table>
        </div>
      </div>
    `;
  },

  /* ---- PDF Generators ---- */
  _getPDF(settings) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Header
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.clubName || 'Le Grison Club', 14, 12);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Trésorerie · Exercice ${settings.currentYear}`, 14, 20);
    if (settings.presidentName) doc.text(`Président(e) : ${settings.presidentName}`, 130, 12);
    if (settings.treasurerName) doc.text(`Trésorier(e) : ${settings.treasurerName}`, 130, 16);
    doc.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 130, 20);
    doc.setTextColor(0, 0, 0);
    return doc;
  },

  generateSynthese() {
    const year = YearPicker.getValue('reportYear');
    const settings = DB.getSettings();
    settings.currentYear = year;
    const devise = settings.devise || 'GNF';
    const doc = this._getPDF(settings);

    const allTx = DB.getTransactions().filter(t => new Date(t.date).getFullYear() === year);
    const totalIn  = Utils.sum(allTx.filter(t => t.type === 'income'),  'amount');
    const totalOut = Utils.sum(allTx.filter(t => t.type === 'expense'), 'amount');
    const balance  = totalIn - totalOut;

    let y = 38;
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text(`Rapport de synthèse – Exercice ${year}`, 14, y); y += 10;

    // Summary table
    doc.autoTable({
      startY: y,
      head: [['Indicateur', { content: 'Valeur', styles: { halign: 'right' } }]],
      body: [
        ['Total Recettes', Utils.formatMoney(totalIn, devise)],
        ['Total Dépenses', Utils.formatMoney(totalOut, devise)],
        ['Résultat net',   Utils.formatMoney(balance, devise)],
        ['Nbre transactions', allTx.length.toString()],
      ],
      styles: { fontSize: 10 },
      headStyles: { fillColor: [37, 99, 235] },
      columnStyles: { 1: { halign: 'right' } },
    });

    y = doc.lastAutoTable.finalY + 10;

    // By category income
    const byCatIn  = {};
    const byCatOut = {};
    allTx.forEach(t => {
      const cat = t.category || 'Autre';
      if (t.type === 'income')  byCatIn[cat]  = (byCatIn[cat]  || 0) + Number(t.amount);
      if (t.type === 'expense') byCatOut[cat] = (byCatOut[cat] || 0) + Number(t.amount);
    });

    doc.setFontSize(12); doc.setFont('helvetica', 'bold');
    doc.text('Recettes par catégorie', 14, y); y += 2;
    doc.autoTable({
      startY: y,
      head: [['Catégorie', { content: 'Montant', styles: { halign: 'right' } }, { content: 'Pourcentage', styles: { halign: 'right' } }]],
      body: Object.entries(byCatIn).map(([cat, amt]) => [cat, Utils.formatMoney(amt, devise), `${((amt/totalIn||0)*100).toFixed(1)}%`]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [22, 163, 74] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    });

    y = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(12); doc.setFont('helvetica', 'bold');
    doc.text('Dépenses par catégorie', 14, y); y += 2;
    doc.autoTable({
      startY: y,
      head: [['Catégorie', { content: 'Montant', styles: { halign: 'right' } }, { content: 'Pourcentage', styles: { halign: 'right' } }]],
      body: Object.entries(byCatOut).map(([cat, amt]) => [cat, Utils.formatMoney(amt, devise), `${((amt/totalOut||0)*100).toFixed(1)}%`]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [220, 38, 38] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    });

    // Footer
    this._addFooter(doc, settings);
    doc.save(`rapport_synthese_${year}.pdf`);
    Toast.show('Rapport de synthèse généré.', 'success');
  },

  generateMembers() {
    const year   = YearPicker.getValue('reportMemberYear');
    const status = document.getElementById('reportMemberStatus')?.value || 'all';
    const settings = DB.getSettings();
    settings.currentYear = year;
    const devise = settings.devise || 'GNF';
    const doc = this._getPDF(settings);

    const cotisation = settings.cotisationAnnuelle || 0;
    const currentMonth = new Date().getMonth() + 1;

    const cotisCat = DB.getCategories().find(c => c.id === '1');
    const cotisCatName = cotisCat ? cotisCat.name : 'Cotisations';

    let members = DB.getMembers().filter(m => !m.year || Number(year) >= Number(m.year));
    
    // Enrich members with computed data
    members = members.map(m => {
      const txs = DB.getTransactions().filter(t => 
        t.memberId === m.id && 
        new Date(t.date).getFullYear() === year && 
        t.category === cotisCatName
      );
      const totalPaid = Utils.sum(txs, 'amount');
      
      let status;
      if (cotisation <= 0 || totalPaid >= cotisation) status = 'paid';
      else status = currentMonth <= 3 ? 'pending' : 'overdue';

      const latestTx = txs.sort((a,b) => new Date(b.date) - new Date(a.date))[0];

      return { ...m, totalPaid, status, paidDate: latestTx ? latestTx.date : null };
    });

    if (status !== 'all') members = members.filter(m => m.status === status);
    members.sort((a, b) => (a.lastName||'').localeCompare(b.lastName||''));

    let y = 38;
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text(`Liste des membres – Exercice ${year}`, 14, y); y += 4;
    doc.setFontSize(10); doc.setFont('helvetica', 'normal');
    const statusLabel = status === 'all' ? 'Tous' : status === 'paid' ? 'Payés' : status === 'pending' ? 'En attente' : 'En retard';
    doc.text(`Filtre : ${statusLabel} · Total : ${members.length} membre(s)`, 14, y + 4);

    const paidCount = members.filter(m => m.status === 'paid').length;
    const totalVerses = Utils.sum(members, 'totalPaid');
    const totalRestes = Utils.sum(members.map(m => ({ reste: Math.max(0, cotisation - m.totalPaid) })), 'reste');

    doc.autoTable({
      startY: y + 8,
      head: [['Nom', 'Prénom', 'Contact', { content: 'Versé', styles: { halign: 'right' } }, { content: 'Reste', styles: { halign: 'right' } }, 'Statut', 'Dernier paiement']],
      body: members.map(m => {
        const reste = Math.max(0, cotisation - m.totalPaid);
        return [
          m.lastName || '',
          m.firstName || '',
          m.phone || m.email || '',
          Utils.formatMoney(m.totalPaid, devise),
          Utils.formatMoney(reste, devise),
          m.status === 'paid' ? 'Payé' : m.status === 'overdue' ? 'En retard' : 'En attente',
          m.paidDate ? Utils.formatDate(m.paidDate) : '-',
        ];
      }),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
      foot: [['', '', 'TOTAUX', 
        { content: Utils.formatMoney(totalVerses, devise), styles: { halign: 'right' } }, 
        { content: Utils.formatMoney(totalRestes, devise), styles: { halign: 'right' } }, 
        `${paidCount} payé(s)`, ''
      ]],
      footStyles: { fillColor: [240, 240, 240], textColor: [0,0,0], fontStyle: 'bold' },
      columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
    });

    this._addFooter(doc, settings);
    doc.save(`membres_${year}.pdf`);
    Toast.show('Liste des membres générée.', 'success');
  },

  generateJournal() {
    const year  = YearPicker.getValue('reportTxYear');
    const type  = document.getElementById('reportTxType')?.value || 'all';
    const settings = DB.getSettings();
    settings.currentYear = year;
    const devise = settings.devise || 'GNF';
    const doc = this._getPDF(settings);

    let tx = DB.getTransactions().filter(t => new Date(t.date).getFullYear() === year);
    if (type !== 'all') tx = tx.filter(t => t.type === type);
    tx.sort((a, b) => new Date(a.date) - new Date(b.date));

    let y = 38;
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text(`Journal de trésorerie – Exercice ${year}`, 14, y);

    let solde = 0;
    const rows = tx.map(t => {
      const amt = Number(t.amount);
      if (t.type === 'income') solde += amt;
      else solde -= amt;
      return [
        Utils.formatDate(t.date),
        t.label || '',
        t.type === 'income' ? 'Recette' : 'Dépense',
        t.category || '',
        t.type === 'income' ? Utils.formatMoney(amt, devise) : '',
        t.type === 'expense' ? Utils.formatMoney(amt, devise) : '',
        Utils.formatMoney(solde, devise),
      ];
    });

    const totalIn  = Utils.sum(tx.filter(t => t.type === 'income'),  'amount');
    const totalOut = Utils.sum(tx.filter(t => t.type === 'expense'), 'amount');

    doc.autoTable({
      startY: y + 6,
      head: [['Date', 'Libellé', 'Type', 'Catégorie', 
        { content: 'Recette', styles: { halign: 'right' } }, 
        { content: 'Dépense', styles: { halign: 'right' } }, 
        { content: 'Solde cumulé', styles: { halign: 'right' } }
      ]],
      body: rows,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
      foot: [['', '', 'TOTAUX', '', Utils.formatMoney(totalIn, devise), Utils.formatMoney(totalOut, devise), Utils.formatMoney(totalIn - totalOut, devise)]],
      footStyles: { fillColor: [240, 240, 240], textColor: [0,0,0], fontStyle: 'bold' },
      columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
    });

    this._addFooter(doc, settings);
    doc.save(`journal_tresorerie_${year}.pdf`);
    Toast.show('Journal de trésorerie généré.', 'success');
  },

  generateBudget() {
    const year = YearPicker.getValue('reportBudgetYear');
    const settings = DB.getSettings();
    settings.currentYear = year;
    const devise = settings.devise || 'GNF';
    const doc = this._getPDF(settings);

    let budget = DB.getBudget().map(l => ({ ...l }));
    const membersCount = DB.getMembers().filter(m => !m.year || Number(year) >= Number(m.year)).length;
    const expectedCotisations = membersCount * (settings.cotisationAnnuelle || 0);

    const existingCotisLine = budget.find(l => l.type === 'income' && l.category === 'Cotisations');
    if (existingCotisLine) {
      existingCotisLine.amount = expectedCotisations;
      if (!existingCotisLine.label) existingCotisLine.label = 'Cotisations';
    } else {
      budget.push({
        id: 'auto-cotis',
        type: 'income',
        category: 'Cotisations',
        label: 'Cotisations',
        amount: expectedCotisations,
      });
    }
    const allTx  = DB.getTransactions().filter(t => new Date(t.date).getFullYear() === year);
    const actualIncome  = {};
    const actualExpense = {};
    allTx.forEach(t => {
      const cat = t.category || 'Autre';
      if (t.type === 'income')  actualIncome[cat]  = (actualIncome[cat]  || 0) + Number(t.amount);
      if (t.type === 'expense') actualExpense[cat] = (actualExpense[cat] || 0) + Number(t.amount);
    });

    let y = 38;
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text(`Rapport budgétaire – Exercice ${year}`, 14, y);

    const mkRows = (lines, actual) => lines.map(l => {
      const realAmt = actual[l.category] || 0;
      const diff    = l.type === 'income' ? realAmt - l.amount : l.amount - realAmt;
      const pct     = l.amount > 0 ? ((realAmt / l.amount) * 100).toFixed(0) + '%' : '—';
      return [
        l.label || l.category,
        Utils.formatMoney(l.amount, devise),
        Utils.formatMoney(realAmt, devise),
        (diff >= 0 ? '+' : '') + Utils.formatMoney(diff, devise),
        pct,
      ];
    });

    const incLines = budget.filter(l => l.type === 'income');
    const exLines  = budget.filter(l => l.type === 'expense');
    const incRows  = mkRows(incLines, actualIncome);
    const exRows   = mkRows(exLines, actualExpense);

    const incPlanned = Utils.sum(incLines, 'amount');
    const exPlanned  = Utils.sum(exLines, 'amount');
    const incReal    = Utils.sum(allTx.filter(t => t.type === 'income'),  'amount');
    const exReal     = Utils.sum(allTx.filter(t => t.type === 'expense'), 'amount');

    // Summary
    doc.autoTable({
      startY: y + 6,
      head: [['', { content: 'Prévu', styles: { halign: 'right' } }, { content: 'Réel', styles: { halign: 'right' } }, { content: 'Écart', styles: { halign: 'right' } }]],
      body: [
        ['Recettes', Utils.formatMoney(incPlanned, devise), Utils.formatMoney(incReal, devise), (incReal - incPlanned >= 0 ? '+' : '') + Utils.formatMoney(incReal - incPlanned, devise)],
        ['Dépenses', Utils.formatMoney(exPlanned, devise),  Utils.formatMoney(exReal, devise),  (exPlanned - exReal >= 0 ? '+' : '') + Utils.formatMoney(exPlanned - exReal, devise)],
        ['Résultat', Utils.formatMoney(incPlanned - exPlanned, devise), Utils.formatMoney(incReal - exReal, devise), ''],
      ],
      styles: { fontSize: 10 },
      headStyles: { fillColor: [37, 99, 235] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    });

    y = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    doc.text('Détail Recettes', 14, y);
    doc.autoTable({
      startY: y + 2,
      head: [['Poste', { content: 'Prévu', styles: { halign: 'right' } }, { content: 'Réel', styles: { halign: 'right' } }, { content: 'Écart', styles: { halign: 'right' } }, { content: 'Exec.', styles: { halign: 'right' } }]],
      body: incRows,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [22, 163, 74] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    });

    y = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    doc.text('Détail Dépenses', 14, y);
    doc.autoTable({
      startY: y + 2,
      head: [['Poste', { content: 'Prévu', styles: { halign: 'right' } }, { content: 'Réel', styles: { halign: 'right' } }, { content: 'Écart', styles: { halign: 'right' } }, { content: 'Exec.', styles: { halign: 'right' } }]],
      body: exRows,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [220, 38, 38] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    });

    this._addFooter(doc, settings);
    doc.save(`rapport_budget_${year}.pdf`);
    Toast.show('Rapport budgétaire généré.', 'success');
  },

  _addFooter(doc, settings) {
    const pages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8); doc.setTextColor(150, 150, 150);
      doc.text(`${settings.clubName} – Document généré le ${new Date().toLocaleDateString('fr-FR')}`, 14, 287);
      doc.text(`Page ${i} / ${pages}`, 196, 287, { align: 'right' });
      doc.setTextColor(0, 0, 0);
    }
  },
};
