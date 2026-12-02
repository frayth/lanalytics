/* ==========================================================================
   LAnalytics - Script de consultation des données (show.js)
   ========================================================================== */

const isAnalysis = document.body.dataset.view === 'analyses';
const months = 'Janvier Février Mars Avril Mai Juin Juillet Août Septembre Octobre Novembre Décembre'.split(' ');

document.addEventListener('DOMContentLoaded', () => {
    initUI();
});

/**
 * Initialisation de l'interface et contrôle d'accès
 */
function initUI() {
    const btnDisconnect = document.querySelector('#userDisconnect');
    if (btnDisconnect) {
        btnDisconnect.addEventListener('click', () => {
            localStorage.removeItem('userAnalytics');
            localStorage.removeItem('dataAnalytics');
        });
    }

    const userConnect = document.querySelector('#userConnect');
    if (userConnect && userConnect.textContent.trim() !== 'Connexion') {
        if (btnDisconnect) btnDisconnect.hidden = false;
        userConnect.href = '/Profil/profil.html';
        requestData('getYears');
    } else {
        if (btnDisconnect) btnDisconnect.hidden = true;
    }
}

/**
 * Création dynamique du composant Bilan pour une année donnée
 */
function creatediv(year, years) {
    const mainContent = document.querySelector('#showContent') || document.body;

    const mainDiv = document.createElement('div');
    mainDiv.className = 'mainDiv';

    const firstDiv = document.createElement('div');
    firstDiv.className = 'firstDiv';

    const secondDiv = document.createElement('div');
    secondDiv.className = 'secondDiv';

    mainDiv.append(firstDiv, secondDiv);

    const resultDiv = document.createElement('div');
    resultDiv.className = 'resultDiv';
    resultDiv.innerHTML = `<p class="result">${year}</p><p style="text-align:center; color:#64748b;">Sélectionnez une période pour afficher le bilan.</p>`;
    secondDiv.append(resultDiv);

    const yearDiv = document.createElement('div');
    yearDiv.className = 'yearDiv';

    const monthDiv = document.createElement('div');
    monthDiv.className = 'monthDiv';

    const dayDiv = document.createElement('div');
    dayDiv.className = 'dayDiv';

    const monthLabel = document.createElement('label');
    monthLabel.className = 'mobile-month';
    monthLabel.textContent = 'Période';
    const monthSelect = document.createElement('select');
    monthSelect.add(new Option('Année entière', ''));
    months.forEach((name, i) => monthSelect.add(new Option(name, String(i + 1))));
    monthLabel.append(monthSelect);
    firstDiv.append(yearDiv, monthLabel, monthDiv, dayDiv);
    monthSelect.addEventListener('change', () => {
        if (monthSelect.value) monthDiv.children[Number(monthSelect.value) - 1].click();
        else showYear();
    });

    // Bouton de l'Année
    const yearButton = document.createElement('button');
    yearButton.className = 'button';
    yearButton.style.width = '100%';
    yearButton.style.fontWeight = 'bold';
    yearButton.textContent = isAnalysis ? 'Bilan annuel' : String(year);
    yearDiv.append(yearButton);

    mainContent.append(mainDiv);

    let requestId = 0;
    const comparison = document.createElement('label');
    comparison.className = 'comparison-year';
    comparison.textContent = 'Comparer avec ';
    comparison.hidden = true;
    const select = document.createElement('select');
    if (isAnalysis) {
        const yearLabel = document.createElement('label');
        yearLabel.className = 'comparison-year';
        yearLabel.textContent = 'Année à analyser ';
        const yearSelect = document.createElement('select');
        for (const value of years) yearSelect.add(new Option(value, value));
        yearSelect.value = String(year);
        yearLabel.append(yearSelect);
        comparison.append(select);
        yearDiv.prepend(yearLabel, comparison);

        function setAnalysisYear() {
            year = yearSelect.value;
            const previous = String(Number(year) - 1);
            const choices = new Set([previous, ...years.map(String)]);
            choices.delete(year);
            select.replaceChildren();
            for (const value of [...choices].sort((a, b) => Number(b) - Number(a))) {
                select.add(new Option(value, value));
            }
            select.value = previous;
            showYear();
        }
        yearSelect.addEventListener('change', setAnalysisYear);
        setAnalysisYear();
        select.addEventListener('change', showYear);
    }

    yearButton.addEventListener('click', showYear);
    function showYear() {
        monthSelect.value = '';
        monthDiv.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        const id = ++requestId;
        const priorYear = isAnalysis ? select.value : String(Number(year) - 1);
        comparison.hidden = !isAnalysis;
        requestData('getData', year, null, null, { comparisonYear: priorYear }).then(response => {
            if (id !== requestId) return;
            if (!response?.body) {
                resultDiv.textContent = 'Impossible de charger le bilan annuel.';
                return;
            }
            const { depense, revenu, previousTotals } = response.body;
            const balance = revenu - depense;
            const priorBalance = previousTotals.revenu - previousTotals.depense;
            const annualAmount = (value, prior) => isAnalysis ?
                `<span class="montant">${euro.format(value)}<small class="annual-change">${changeEuro.format(value - prior)} vs ${priorYear}</small></span>` : `<span class="montant">${euro.format(value)}</span>`;

            resultDiv.innerHTML = `
                <p class="result">${year}</p>
                <p class="depense"><span>Dépenses annuelles</span> ${annualAmount(depense, previousTotals.depense)}</p>
                <p class="revenu"><span>Revenus annuels</span> ${annualAmount(revenu, previousTotals.revenu)}</p>
                <p class="balance"><span>Balance</span> ${annualAmount(balance, priorBalance)}</p>
            `;
            const today = new Date();
            const endMonth = Number(year) === today.getFullYear() ? today.getMonth() + 1 : 12;
            if (isAnalysis) renderExpenseBreakdown(resultDiv, response.body, String(priorYear), 'cette année', year, String(endMonth).padStart(2, '0'), String(year));
            else renderCategoryTotals(resultDiv, response.body.expenses);
            dayDiv.innerHTML = '';
        });
    }

    // Génération des boutons Mois
    months.forEach((monthName, i) => {
        const monthButton = document.createElement('button');
        monthButton.textContent = monthName;
        monthButton.className = 'button';
        monthDiv.append(monthButton);

        monthButton.setAttribute('aria-pressed', 'false');
        monthButton.addEventListener('click', () => {
            monthSelect.value = String(i + 1);
            monthDiv.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
            monthButton.setAttribute('aria-pressed', 'true');
            const id = ++requestId;
            comparison.hidden = true;
            const currentMonth = (i + 1).toString().padStart(2, '0');

            requestData('getData', year, currentMonth).then(response => {
                if (id !== requestId || !response?.body) return;
                const { depense, revenu, validDay } = response.body;

                resultDiv.innerHTML = `
                    <p class="result">${months[i]} ${year}</p>
                    <p class="depense"><span>Dépenses Mensuelles :</span> <span class="montant">${depense.toFixed(2)} €</span></p>
                    <p class="revenu"><span>Revenus Mensuels :</span> <span class="montant">${revenu.toFixed(2)} €</span></p>
                    <p class="balance"><span>Balance :</span> <span class="montant">${(revenu - depense).toFixed(2)} €</span></p>
                `;

                if (isAnalysis) {
                    dayDiv.replaceChildren();
                    renderExpenseBreakdown(resultDiv, response.body, months[(i + 11) % 12].toLowerCase(), 'ce mois-ci', year, currentMonth, `${monthName} ${year}`);
                    return;
                }

                renderCategoryTotals(resultDiv, response.body.expenses);

                // Génération de la grille des jours
                dayDiv.innerHTML = '';
                const totalDays = daysInMonth(year, parseInt(currentMonth));

                for (let d = 1; d <= totalDays; d++) {
                    const currentDay = d.toString().padStart(2, '0');
                    const button = document.createElement('button');
                    
                    button.textContent = d;
                    button.className = validDay.includes(currentDay) ? 'buttonValid' : 'button';
                    dayDiv.append(button);

                    button.addEventListener('click', () => {
                        requestData('getData', year, currentMonth, currentDay).then(resDay => {
                            if (id !== requestId || !resDay?.body) return;
                            const { depense: dDep, revenu: dRev, infoDay } = resDay.body;

                            resultDiv.innerHTML = `
                                <p class="result">${d} ${months[parseInt(currentMonth) - 1]} ${year}</p>
                                <p class="depense"><span>Dépenses Journalières :</span> <span class="montant">${dDep.toFixed(2)} €</span></p>
                                <p class="revenu"><span>Revenus Journaliers :</span> <span class="montant">${dRev.toFixed(2)} €</span></p>
                                <p class="balance"><span>Balance :</span> <span class="montant">${(dRev - dDep).toFixed(2)} €</span></p>
                            `;
                            renderCategoryTotals(resultDiv, infoDay.filter(row => row.type === 'depense'));
                            showAdd(infoDay, resultDiv, year, currentMonth, currentDay);
                        });
                    });
                }
            });
        });
    });
}

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const changeEuro = new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'EUR', signDisplay: 'exceptZero'
});

function groupExpenses(current, previous, key) {
    const groups = new Map();
    function getGroup(row) {
        const label = row[key] || (key === 'categorie' ? 'Sans catégorie' : 'Sans sous-catégorie');
        if (!groups.has(label)) {
            groups.set(label, { label, total: 0, priorTotal: 0, current: [], previous: [] });
        }
        return groups.get(label);
    }
    for (const row of current) {
        const group = getGroup(row);
        group.current.push(row);
        group.total += Math.round(row.montant * 100);
    }
    for (const row of previous) {
        const group = getGroup(row);
        group.previous.push(row);
        group.priorTotal += Math.round(row.montant * 100);
    }
    return [...groups.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'fr'));
}

function renderCategoryTotals(parent, expenses) {
    if (!expenses.length) return;

    const section = document.createElement('section');
    section.className = 'category-totals';
    const title = document.createElement('h3');
    title.textContent = 'Dépenses par catégorie';
    const list = document.createElement('dl');
    for (const { label, total } of groupExpenses(expenses, [], 'categorie')) {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = label;
        const amount = document.createElement('dd');
        amount.textContent = euro.format(total / 100);
        row.append(name, amount);
        list.append(row);
    }
    section.append(title, list);
    parent.append(section);
}

function expenseDetails(parent, group, openPayments) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const label = document.createElement('strong');
    label.textContent = group.label;
    const amounts = document.createElement('span');
    amounts.className = 'expense-amounts';
    const delta = document.createElement('small');
    delta.textContent = changeEuro.format((group.total - group.priorTotal) / 100);
    amounts.append(euro.format(group.total / 100), delta);
    if (openPayments) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'expense-category-button';
        button.setAttribute('aria-haspopup', 'dialog');
        button.append(label, amounts);
        button.addEventListener('click', openPayments);
        summary.className = 'expense-category-trend';
        summary.textContent = 'Évolution et sous-catégories';
        parent.append(button);
    } else {
        summary.append(label, amounts);
    }
    details.append(summary);
    parent.append(details);
    return details;
}

function attachExpenseTrend(details, year, month, filters) {
    const panel = document.createElement('div');
    panel.className = 'expense-trend';
    details.append(panel);
    let loaded = false;
    details.addEventListener('toggle', async () => {
        if (!details.open || loaded) return;
        loaded = true;
        panel.textContent = 'Chargement de l’évolution…';
        const response = await requestData('expenseTrend', year, month, null, filters);
        if (!Array.isArray(response?.rows)) {
            loaded = false;
            panel.textContent = 'Chargement impossible. Refermez puis rouvrez pour réessayer.';
            return;
        }
        const table = document.createElement('table');
        table.createCaption().textContent = 'Évolution sur 12 mois';
        const header = table.createTHead().insertRow();
        for (const title of ['Mois', 'Dépenses', 'Paiements', 'Panier moyen']) {
            const cell = document.createElement('th');
            cell.scope = 'col';
            cell.textContent = title;
            header.append(cell);
        }
        const labels = [];
        const body = table.createTBody();
        for (const { month: period, total, count } of response.rows) {
            const row = body.insertRow();
            const [y, m] = period.split('-');
            const date = new Date(Number(y), Number(m) - 1, 1);
            row.insertCell().textContent = date.toLocaleString('fr-FR', { month: 'short', year: '2-digit' });
            labels.push(row.cells[0].textContent);
            const amount = row.insertCell();
            amount.textContent = euro.format(total);
            row.insertCell().textContent = count;
            row.insertCell().textContent = count ? euro.format(total / count) : '—';
        }
        const chart = document.createElement('expense-chart');
        panel.replaceChildren(chart, table);
        chart.draw('Dépenses sur 12 mois', labels, [
            { label: 'Dépenses', data: response.rows.map(row => row.total), backgroundColor: '#116858' },
            { type: 'line', label: 'Panier moyen', data: response.rows.map(row => row.count ? row.total / row.count : null), borderColor: '#a34d17' }
        ]);
    });
}

function openCategoryPayments(category, period) {
    const dialog = document.createElement('dialog');
    dialog.className = 'expense-payments';
    dialog.setAttribute('aria-labelledby', 'expense-payments-title');
    dialog.innerHTML = `
        <header>
            <div>
                <h2 id="expense-payments-title"></h2>
                <p></p>
            </div>
            <form method="dialog"><button autofocus>Fermer</button></form>
        </header>
        <div class="expense-payments-controls">
            <label class="expense-payments-search">
                Rechercher une dépense
                <input type="search" placeholder="Sous-catégorie ou description">
            </label>
            <button type="button" class="expense-payments-sort" aria-label="Trier par prix croissant">€</button>
        </div>
        <div class="expense-payments-content"></div>
    `;
    dialog.querySelector('h2').textContent = category.label;
    dialog.querySelector('p').textContent = `${period} · ${euro.format(category.total / 100)} au total`;
    const content = dialog.querySelector('.expense-payments-content');
    const search = dialog.querySelector('input');
    const sortButton = dialog.querySelector('.expense-payments-sort');
    if (!category.current.length) {
        dialog.querySelector('.expense-payments-controls').hidden = true;
        content.textContent = 'Aucune dépense pour cette période.';
    } else {
        const list = document.createElement('ul');
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.hidden = true;
        const normalize = value => String(value ?? '').normalize('NFD')
            .replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
        const rows = category.current.map(payment => {
            const item = document.createElement('li');
            const date = document.createElement('time');
            date.dateTime = payment.date;
            date.textContent = payment.date.split('-').reverse().join('/');
            const name = document.createElement('strong');
            name.textContent = payment.name || 'Sans sous-catégorie';
            const amount = document.createElement('strong');
            amount.textContent = euro.format(payment.montant);
            const details = document.createElement('div');
            details.append(name, date);
            if (payment.description) {
                const description = document.createElement('span');
                description.textContent = payment.description;
                details.append(description);
            }
            item.append(details, amount);
            return { item, amount: payment.montant, fields: [name.textContent, payment.description].map(normalize) };
        });
        let priceOrder = 0;
        content.append(list, status);
        function updateList() {
            const query = normalize(search.value).trim();
            const matches = rows.filter(row => row.fields.some(field => field.includes(query)));
            if (priceOrder) matches.sort((a, b) => priceOrder * (a.amount - b.amount));
            list.replaceChildren(...matches.map(row => row.item));
            status.hidden = matches.length > 0;
            status.textContent = matches.length ? '' : 'Aucune dépense ne correspond à la recherche.';
            content.scrollTop = 0;
        }

        search.addEventListener('input', updateList);
        sortButton.addEventListener('click', () => {
            priceOrder = priceOrder === 1 ? -1 : 1;
            sortButton.textContent = priceOrder === 1 ? '€ ↑' : '€ ↓';
            sortButton.setAttribute('aria-label', priceOrder === 1
                ? 'Prix croissant. Trier par prix décroissant'
                : 'Prix décroissant. Trier par prix croissant');
            updateList();
        });
        updateList();
    }

    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
}

function renderExpenseBreakdown(parent, { expenses, previousExpenses }, previousPeriod, periodLabel, year, endMonth, period) {
    const section = document.createElement('section');
    section.className = 'expense-breakdown';
    const title = document.createElement('h3');
    title.textContent = 'Dépenses par catégorie';
    const caption = document.createElement('p');
    caption.textContent = expenses.length ? `Total ${periodLabel} et écart avec ${previousPeriod}.`
        : `Aucune dépense ${periodLabel}. Comparaison avec ${previousPeriod}.`;
    section.append(title, caption);
    const groups = groupExpenses(expenses, previousExpenses, 'categorie');
    parent.append(section);
    if (groups.length) {
        const chart = document.createElement('expense-chart');
        section.append(chart);
        chart.style.height = `${Math.max(180, 60 + groups.length * 52)}px`;
        chart.draw('Comparaison par catégorie', groups.map(group => group.label), [
            { label: 'Période sélectionnée', data: groups.map(group => group.total / 100), backgroundColor: '#116858' },
            { label: previousPeriod, data: groups.map(group => group.priorTotal / 100), backgroundColor: '#81938a' }
        ], true);
    }
    for (const category of groups) {
        const details = expenseDetails(section, category, () => openCategoryPayments(category, period));
        attachExpenseTrend(details, year, endMonth, { category: category.label });
        for (const sub of groupExpenses(category.current, category.previous, 'name')) {
            const payments = expenseDetails(details, sub);
            attachExpenseTrend(payments, year, endMonth, { category: category.label, sub: sub.label });
            const list = document.createElement('ul');
            for (const row of sub.current) {
                const payment = document.createElement('li');
                const date = row.date.split('-').reverse().join('/');
                payment.textContent = [date, euro.format(row.montant), row.description].filter(Boolean).join(' · ');
                list.append(payment);
            }
            if (sub.current.length) payments.append(list);
            else payments.append(`Aucun paiement ${periodLabel}.`);
        }
    }
}

/**
 * Affichage des transactions du jour sélectionné
 */
function showAdd(infoDay, parent, year, month, day) {
    if (!Array.isArray(infoDay)) return;

    infoDay.forEach((item) => {
        const { categorie, timestamp, name, type, montant, description, date } = item;
        const subdiv = document.createElement('div');

        let typeClass = 'type-depense';
        if (type === 'delete') typeClass = 'type-delete';
        else if (type === 'revenue') typeClass = 'type-revenue';

        subdiv.className = `subdiv ${typeClass}`;

        const formattedDate = date ? date.split('-').reverse().join('-') : '';
        const actionHtml = type === 'delete' 
            ? `<p style="color:#ef4444; font-weight:bold; font-size:0.8rem;">Supprimé</p>` 
            : `<button class="btn-edit">Modifier</button>`;

        subdiv.innerHTML = `
            <div class="firstInfoSubdiv">
                <p class="dateShowDiv">Ajouté le ${new Date(timestamp).toLocaleString()}</p>
                ${actionHtml}
            </div>
            <div class="secondInfoSubdiv">
                <div class="categorieShow"><p>${categorie || ''}</p></div>
                <div class="infoShowDiv">
                    <p><strong>${name || ''}</strong> (${formattedDate})</p>
                    <p class="montantShow">${montant} €</p>
                </div>
            </div>
            ${description ? `<p>${description}</p>` : ''}
        `;

        const btnEdit = subdiv.querySelector('.btn-edit');
        if (btnEdit) {
            btnEdit.addEventListener('click', () => openEditModal(item, year, month, day));
        }

        parent.appendChild(subdiv);
    });
}

/**
 * Remplissage dynamique des catégories dans un sélecteur
 */
function populateCategoriesSelect(selectElem, typeValue, selectedCatValue = '') {
    selectElem.innerHTML = '<option value="">Choisir la catégorie</option>';

    const storedData = localStorage.getItem('dataAnalytics');
    if (!storedData) return;

    const dataUser = JSON.parse(storedData);
    if (!dataUser || !dataUser.categories) return;

    const key = typeValue === 'depense' ? 'depense' : 'revenue';
    const categoriesObj = dataUser.categories[key] || {};

    Object.entries(categoriesObj).forEach(([mainCat, subCats]) => {
        const optGroup = document.createElement('optgroup');
        optGroup.label = mainCat;

        subCats.forEach(subCat => {
            const option = document.createElement('option');
            const val = `${mainCat}-${subCat}`;
            option.value = val;
            option.textContent = subCat;
            if (val === selectedCatValue || subCat === selectedCatValue) {
                option.selected = true;
            }
            optGroup.appendChild(option);
        });

        selectElem.appendChild(optGroup);
    });
}

/**
 * Ouverture de la modale d'édition ergonomique
 */
function openEditModal(item, year, month, day) {
    const existingModal = document.querySelector('#editModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('dialog');
    modal.id = 'editModal';
    modal.setAttribute('aria-labelledby', 'editTitle');
    modal.addEventListener('close', () => modal.remove());

    const itemType = item.type || 'depense';

    modal.innerHTML = `
        <div>
            <h3 id="editTitle">Modifier la transaction</h3>
            
            <label for="modalType">Type</label>
            <select id="modalType">
                <option value="depense" ${itemType === 'depense' ? 'selected' : ''}>Dépense</option>
                <option value="revenue" ${itemType === 'revenue' ? 'selected' : ''}>Revenu</option>
            </select>

            <label for="modalCategorie">Catégorie</label>
            <select id="modalCategorie"></select>
            
            <label for="modalMontant">Montant (€)</label>
            <input type="number" step="0.01" id="modalMontant" value="${item.montant || 0}">
            
            <label for="modalDescription">Description</label>
            <textarea id="modalDescription" rows="3">${item.description || ''}</textarea>
            
            <div>
                <button id="btnModalDelete">Supprimer</button>
                <div>
                    <button id="btnModalCancel">Annuler</button>
                    <button id="btnModalSave">Enregistrer</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    modal.showModal();

    const typeSelect = modal.querySelector('#modalType');
    const catSelect = modal.querySelector('#modalCategorie');

    // Initialisation des catégories
    populateCategoriesSelect(catSelect, typeSelect.value, item.categorie);

    // Changement de type => mise à jour des catégories
    typeSelect.addEventListener('change', () => {
        populateCategoriesSelect(catSelect, typeSelect.value);
    });

    // Annuler
    modal.querySelector('#btnModalCancel').addEventListener('click', () => modal.remove());

    // Enregistrer
    modal.querySelector('#btnModalSave').addEventListener('click', () => {
        const selectedCat = catSelect.value;
        const updatedData = {
            id: item.id,
            type: typeSelect.value,
            categorie: selectedCat,
            name: item.name, // conserve le champ d'origine
            montant: parseFloat(modal.querySelector('#modalMontant').value) || 0,
            description: modal.querySelector('#modalDescription').value
        };

        requestData('updateItem', year, month, day, updatedData).then(res => {
            modal.remove();
            if (res && res.success) {
                refreshDayView(year, month, day);
            }
        });
    });

    // Supprimer
    modal.querySelector('#btnModalDelete').addEventListener('click', () => {
        const userStorage = localStorage.getItem('userAnalytics');
        if (!userStorage) return;

        const user = JSON.parse(userStorage);
        const deletePayload = {
            user: user.mail,
            element: {
                timeStamp: item.timestamp,
                date: item.date,
                categorie: item.categorie,
                name: item.name,
                montant: item.montant,
                frais: item.frais,
                description: item.description
            }
        };

        fetch('/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(deletePayload)
        })
        .then(res => res.json())
        .then(res => {
            modal.remove();
            if (res && res.statut === 'success') {
                refreshDayView(year, month, day);
            }
        });
    });
}

/**
 * Rafraîchit la vue du jour sélectionné après suppression ou édition
 */
function refreshDayView(year, month, day) {
    requestData('getData', year, month, day).then(resDay => {
        if (!resDay || !resDay.body) return;
        const parent = document.querySelector('.resultDiv');
        if (!parent) return;

        const { depense: dDep, revenu: dRev, infoDay } = resDay.body;

        parent.innerHTML = `
            <p class="result">${parseInt(day)} ${months[parseInt(month) - 1]} ${year}</p>
            <p class="depense"><span>Dépenses Journalières :</span> <span class="montant">${dDep.toFixed(2)} €</span></p>
            <p class="revenu"><span>Revenus Journaliers :</span> <span class="montant">${dRev.toFixed(2)} €</span></p>
            <p class="balance"><span>Balance :</span> <span class="montant">${(dRev - dDep).toFixed(2)} €</span></p>
        `;
        showAdd(infoDay, parent, year, month, day);
    });
}

/**
 * Nombre de jours dans un mois donné
 */
function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
}

/**
 * Envoi des requêtes au serveur (/requestData)
 */
async function requestData(type, year = null, month = null, day = null, extraData = null) {
    const userStorage = localStorage.getItem('userAnalytics');
    if (!userStorage) return;

    const user = JSON.parse(userStorage);
    const data = { 
        user: user.mail, 
        request: { type, options: { year, month, day, extraData } } 
    };

    const options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    };

    try {
        const response = await fetch('/requestData', options);
        const json = await response.json();

        if (type === 'getYears') {
            const years = json.years || [];
            if (isAnalysis) {
                if (years.length) creatediv(years[0], years);
                else document.querySelector('#showContent').textContent = 'Aucune activité à analyser.';
            } else {
                years.forEach(el => creatediv(el, years));
            }
            return;
        }
        return json;
    } catch (err) {
        console.error("Erreur lors de la récupération des données :", err);
    }
}
