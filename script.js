
let currentFilter = "all";

let cashFlowChart = null;

const currencySymbols = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    INR: "₹",
    JPY: "¥"
};

function login() {
    let nameInput = document.querySelector("#loginName").value.trim();

    if (nameInput === "") {
        alert("Please enter your name to continue");
        return;
    }

    // save logged in state and the name they typed
    localStorage.setItem("ftp_loggedIn", "true");

    // only overwrite the saved name if there isn't one already
    if (!localStorage.getItem("ftp_name")) {
        localStorage.setItem("ftp_name", nameInput);
    }

    checkLogin();
}

function logout() {
    localStorage.setItem("ftp_loggedIn", "false");
    checkLogin();
}

function checkLogin() {
    let loggedIn = localStorage.getItem("ftp_loggedIn");

    if (loggedIn === "true") {
        document.querySelector("#loginPage").style.display = "none";
        document.querySelector("#navbar").style.display = "flex";
        showPage("dashboard");
        loadSettingsIntoForm();
        applyDarkModeOnLoad();
        refreshEverything();
    } else {
        document.querySelector("#loginPage").style.display = "flex";
        document.querySelector("#navbar").style.display = "none";
        document.querySelector("#dashboard").style.display = "none";
        document.querySelector("#settings").style.display = "none";
    }
}
function showPage(pageName) {
    document.querySelector("#dashboard").style.display = "none";
    document.querySelector("#settings").style.display = "none";
    document.getElementById(pageName).style.display = "block";
}
function loadTransactions() {
    let saved = localStorage.getItem("ftp_transactions");
    if (saved === null) {
        return [];
    }
    return JSON.parse(saved);
}

function saveTransactions(list) {
    localStorage.setItem("ftp_transactions", JSON.stringify(list));
}
function openModal() {
    document.querySelector("#modalOverlay").style.display = "flex";
}

function closeModal() {
    document.querySelector("#modalOverlay").style.display = "none";
    document.querySelector("#txnDesc").value = "";
    document.querySelector("#txnAmount").value = "";
    document.querySelector("#txnDate").value = "";
}

function closeModalOutside(event) {
    if (event.target.id === "modalOverlay") {
        closeModal();
    }
}

function saveTransaction() {
    let type = document.querySelector("#txnType").value;
    let desc = document.querySelector("#txnDesc").value.trim();
    let amount = document.querySelector("#txnAmount").value;
    let date = document.querySelector("#txnDate").value;
    let category = document.querySelector("#txnCategory").value;


    if (desc === "" || amount === "" || date === "") {
        alert("Please fill in all the fields before saving");
        return;
    }

    if (Number(amount) <= 0) {
        alert("Amount must be greater than 0");
        return;
    }

    let newTxn = {
        id: Date.now(),
        type: type,
        description: desc,
        amount: Number(amount),
        date: date,
        category: category
    };

    let list = loadTransactions();
    list.push(newTxn);
    saveTransactions(list);

    closeModal();
    refreshEverything();
}

function deleteTransaction(id) {
    let list = loadTransactions();
    let updatedList = list.filter(function (txn) {
        return txn.id !== id;
    });
    saveTransactions(updatedList);
    refreshEverything();
}

// ------------------------------------------------------------------
// FILTER BUTTONS
// ------------------------------------------------------------------
function setFilter(type, btnElement) {
    currentFilter = type;

    // remove active class from all filter buttons, then add to the clicked one
    let buttons = document.querySelectorAll(".filter-buttons button");
    buttons.forEach(function (b) {
        b.classList.remove("active");
    });
    btnElement.classList.add("active");

    renderTable();
}

// ------------------------------------------------------------------
// CALCULATE TOTALS
// ------------------------------------------------------------------
function calculateTotals(list) {
    let income = 0;
    let expense = 0;

    for (let i = 0; i < list.length; i++) {
        if (list[i].type === "income") {
            income += list[i].amount;
        } else {
            expense += list[i].amount;
        }
    }

    return {
        income: income,
        expense: expense,
        balance: income - expense
    };
}

// ------------------------------------------------------------------
// UPDATE THE SUMMARY CARDS
// ------------------------------------------------------------------
function updateCards() {
    let list = loadTransactions();
    let totals = calculateTotals(list);
    let symbol = getCurrencySymbol();

    document.querySelector("#balanceValue").textContent = symbol + totals.balance.toFixed(2);
    document.querySelector("#incomeValue").textContent = symbol + totals.income.toFixed(2);
    document.querySelector("#expenseValue").textContent = symbol + totals.expense.toFixed(2);
    document.querySelector("#countValue").textContent = list.length;
}

// ------------------------------------------------------------------
// RENDER THE TRANSACTION TABLE
// ------------------------------------------------------------------
function renderTable() {
    let list = loadTransactions();
    let symbol = getCurrencySymbol();
    let tbody = document.querySelector("#transactionTableBody");

    // apply the active filter
    let filteredList = list;
    if (currentFilter !== "all") {
        filteredList = list.filter(function (txn) {
            return txn.type === currentFilter;
        });
    }

    // clear existing rows
    tbody.innerHTML = "";

    if (filteredList.length === 0) {
        tbody.innerHTML = "<tr><td colspan='5' class='empty-msg'>No transactions to show yet</td></tr>";
        return;
    }

    // newest first
    filteredList = filteredList.slice().reverse();

    for (let i = 0; i < filteredList.length; i++) {
        let txn = filteredList[i];
        let amountClass = txn.type === "income" ? "amount-income" : "amount-expense";
        let amountSign = txn.type === "income" ? "+" : "-";

        let row = document.createElement("tr");
        row.innerHTML =
            "<td>" + txn.date + "</td>" +
            "<td>" + txn.description + "</td>" +
            "<td>" + txn.category + "</td>" +
            "<td class='" + amountClass + "'>" + amountSign + symbol + txn.amount.toFixed(2) + "</td>" +
            "<td><button class='delete-btn' onclick='deleteTransaction(" + txn.id + ")'>Delete</button></td>";

        tbody.appendChild(row);
    }
}

// ------------------------------------------------------------------
// RENDER THE CASH FLOW CHART
// ------------------------------------------------------------------
function renderChart() {
    let list = loadTransactions();
    let ctx = document.querySelector("#cashFlowChart").getContext("2d");

    let labels = [];
    for (let i = 0; i < list.length; i++) {
        labels.push(list[i].date);
    }

    let incomeData = [];
    for (let i = 0; i < list.length; i++) {
        if (list[i].type === "income") {
            incomeData.push(list[i].amount);
        } else {
            incomeData.push(0);
        }
    }

    let expenseData = [];
    for (let i = 0; i < list.length; i++) {
        if (list[i].type === "expense") {
            expenseData.push(list[i].amount);
        } else {
            expenseData.push(0);
        }
    }
    // destroy old chart first, otherwise they stack on top of each other
    if (cashFlowChart !== null) {
        cashFlowChart.destroy();
    }

    cashFlowChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels: labels,
            datasets: [
                {
                    label: "Income",
                    data: incomeData,
                    backgroundColor: "#16a34a"
                },
                {
                    label: "Expense",
                    data: expenseData,
                    backgroundColor: "#dc2626"
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}
function refreshEverything() {
    updateCards();
    renderTable();
    renderChart();
}
function getCurrencySymbol() {
    let code = localStorage.getItem("ftp_currency") || "USD";
    return currencySymbols[code];
}
function loadSettingsIntoForm() {
    let name = localStorage.getItem("ftp_name") || "";
    let currency = localStorage.getItem("ftp_currency") || "USD";
    let darkMode = localStorage.getItem("ftp_darkMode") === "true";

    document.querySelector("#settingsName").value = name;
    document.querySelector("#settingsCurrency").value = currency;
    document.querySelector("#darkModeToggle").checked = darkMode;
}

function saveSettings() {
    let name = document.querySelector("#settingsName").value.trim();
    let currency = document.querySelector("#settingsCurrency").value;

    if (name === "") {
        alert("Please enter a display name");
        return;
    }

    localStorage.setItem("ftp_name", name);
    localStorage.setItem("ftp_currency", currency);

    alert("Settings saved!");
    refreshEverything();
}

function toggleDarkMode() {
    let isChecked = document.querySelector("#darkModeToggle").checked;

    if (isChecked) {
        document.body.classList.add("dark");
    } else {
        document.body.classList.remove("dark");
    }

    localStorage.setItem("ftp_darkMode", isChecked);
}

function applyDarkModeOnLoad() {
    let darkMode = localStorage.getItem("ftp_darkMode") === "true";
    if (darkMode) {
        document.body.classList.add("dark");
    }
}

function resetAllData() {
    let confirmReset = confirm("This will delete all your transactions. Are you sure?");
    if (confirmReset) {
        localStorage.removeItem("ftp_transactions");
        refreshEverything();
        alert("All data has been cleared");
    }
}
checkLogin();

