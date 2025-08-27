
(() => {
  const $ = (id) => document.getElementById(id);
  const formatCurrency = (v) => '₹' + Number(v).toLocaleString('en-IN', {maximumFractionDigits:2});

  const form = $('transaction-form');
  const desc = $('description');
  const cat = $('category');
  const amt = $('amount');
  const dateEl = $('date');
  const txList = $('transactions');
  const balanceEl = $('balance');
  const incomeEl = $('total-income');
  const expenseEl = $('total-expense');
  const seedBtn = $('seedDataBtn');
  const exportBtn = $('exportCsv');

  const search = $('search');
  const filterCategory = $('filterCategory');
  const fromDate = $('fromDate');
  const toDate = $('toDate');
  const applyFilter = $('applyFilter');
  const resetFilter = $('resetFilter');
  const clearAll = $('clearAll');
  let transactions = [];
  let pieChart = null;
  let lineChart = null;
  const LS_KEY = 'pf_transactions_v1';
  function init(){
    load();
    render();
    attachEvents();
  }

  function attachEvents(){
    form.addEventListener('submit', onAdd);
    seedBtn.addEventListener('click', seedSample);
    exportBtn.addEventListener('click', exportCSV);
    applyFilter.addEventListener('click', applyFilters);
    resetFilter.addEventListener('click', resetFilters);
    clearAll.addEventListener('click', clearAllTxns);
    search.addEventListener('input', render);
    filterCategory.addEventListener('change', render);
    fromDate.addEventListener('change', render);
    toDate.addEventListener('change', render);
  }

  function uid(){ return Math.random().toString(36).slice(2,9); }
  function onAdd(e){
    e.preventDefault();
    const value = Number(amt.value);
    if (!desc.value || !amt.value || isNaN(value)) return alert('Please enter valid values');
    const t = {
      id: uid(),
      description: desc.value.trim(),
      category: cat.value,
      amount: value,
      date: dateEl.value || new Date().toISOString().slice(0,10)
    };
    transactions.unshift(t);
    save();
    form.reset();
    render();
  }

  function removeTxn(id){
    if(!confirm('Delete this transaction?')) return;
    transactions = transactions.filter(t => t.id !== id);
    save();
    render();
  }

  function clearAllTxns(){
    if(!confirm('Clear all transactions?')) return;
    transactions = [];
    save();
    render();
  }
  function save(){ localStorage.setItem(LS_KEY, JSON.stringify(transactions)); }
  function load(){ const raw = localStorage.getItem(LS_KEY); transactions = raw ? JSON.parse(raw) : []; }
  function render(){
    const q = search.value.trim().toLowerCase();
    const catFilter = filterCategory.value;
    const from = fromDate.value ? new Date(fromDate.value) : null;
    const to = toDate.value ? new Date(toDate.value) : null;

    const filtered = transactions.filter(t => {
      if(q && !t.description.toLowerCase().includes(q)) return false;
      if(catFilter && t.category !== catFilter) return false;
      if(from && new Date(t.date) < from) return false;
      if(to && new Date(t.date) > to) return false;
      return true;
    });

    // List
    txList.innerHTML = '';
    if(filtered.length === 0){
      txList.innerHTML = '<li class="empty">No transactions yet — add one!</li>';
    } else {
      filtered.forEach(t => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div class="txn-meta">
            <div>
              <div style="font-weight:800">${t.description}</div>
              <div style="font-size:12px;color:#9fb3d6">${t.date} • <span class="txn-cat">${t.category}</span></div>
            </div>
          </div>
          <div>
            <div class="txn-amount ${t.amount < 0 ? 'negative' : 'positive'}">${formatCurrency(t.amount)}</div>
            <div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end">
              <button data-id="${t.id}" class="btn small edit">Edit</button>
              <button data-id="${t.id}" class="btn ghost small delete">Delete</button>
            </div>
          </div>
        `;
        txList.appendChild(li);
      });
      txList.querySelectorAll('.delete').forEach(b => b.addEventListener('click', e => removeTxn(e.target.dataset.id)));
      txList.querySelectorAll('.edit').forEach(b => b.addEventListener('click', onEdit));
    }

    updateStats(filtered);
    updateCharts(filtered);
  }

  function onEdit(e){
    const id = e.target.dataset.id;
    const t = transactions.find(x => x.id === id);
    if(!t) return;
    const newDesc = prompt('Edit description', t.description);
    if(newDesc === null) return;
    const newAmt = prompt('Edit amount', t.amount);
    if(newAmt === null) return;
    const newCat = prompt('Edit category', t.category);
    if(newCat === null) return;
    t.description = newDesc.trim();
    t.amount = Number(newAmt);
    t.category = newCat;
    save();
    render();
  }

  function updateStats(list){
    const income = list.filter(t => t.amount > 0).reduce((s,a) => s + a.amount, 0);
    const expense = list.filter(t => t.amount < 0).reduce((s,a) => s + a.amount, 0);
    const balance = income + expense;
    incomeEl.textContent = formatCurrency(income);
    expenseEl.textContent = formatCurrency(Math.abs(expense));
    balanceEl.textContent = formatCurrency(balance);
  }
  function updateCharts(list){
    const expenseOnly = list.filter(t => t.amount < 0);
    const byCategory = expenseOnly.reduce((acc,t)=>{
      acc[t.category] = (acc[t.category] || 0) + Math.abs(t.amount); return acc;
    },{});
    const labels = Object.keys(byCategory);
    const data = Object.values(byCategory);
    if(!pieChart){
      const ctx = document.getElementById('pieChart').getContext('2d');
      pieChart = new Chart(ctx, {
        type:'pie',
        data:{labels, datasets:[{label:'Expenses',data,backgroundColor:[]}]},
        options:{plugins:{legend:{position:'bottom'}}}
      });
    } else {
      pieChart.data.labels = labels;
      pieChart.data.datasets[0].data = data;
      pieChart.update();
    }
    const byDate = expenseOnly.reduce((acc,t)=>{
      acc[t.date] = (acc[t.date] || 0) + Math.abs(t.amount); return acc;
    },{});
    const dateLabels = Object.keys(byDate).sort();
    const dateValues = dateLabels.map(d=>byDate[d]);

    if(!lineChart){
      const ctx2 = document.getElementById('lineChart').getContext('2d');
      lineChart = new Chart(ctx2, {
        type:'line',
        data:{labels:dateLabels, datasets:[{label:'Daily Spending', data:dateValues, fill:true}]},
        options:{plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}}}
      });
    } else {
      lineChart.data.labels = dateLabels;
      lineChart.data.datasets[0].data = dateValues;
      lineChart.update();
    }
  }
  function applyFilters(){ render(); }
  function resetFilters(){ search.value=''; filterCategory.value=''; fromDate.value=''; toDate.value=''; render(); }
  function seedSample(){
    const sample = [
      {id:uid(),description:'Salary',category:'Salary',amount:50000,date:'2025-08-01'},
      {id:uid(),description:'Groceries',category:'Food',amount:-2200,date:'2025-08-03'},
      {id:uid(),description:'Electricity Bill',category:'Bills',amount:-1800,date:'2025-08-05'},
      {id:uid(),description:'Uber',category:'Transport',amount:-450,date:'2025-08-06'},
      {id:uid(),description:'New Shoes',category:'Shopping',amount:-3200,date:'2025-08-08'},
      {id:uid(),description:'Freelance',category:'Salary',amount:8000,date:'2025-08-10'}
    ];
    transactions = sample.concat(transactions);
    save(); render();
  }

  function exportCSV(){
    if(transactions.length === 0) return alert('No data to export');
    const rows = [['id','description','category','amount','date'], ...transactions.map(t=>[t.id,t.description,t.category,t.amount,t.date])];
    const csv = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'transactions.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  init();

})();
