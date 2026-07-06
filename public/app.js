// API Base URL
const API_URL = '';

// Pre-defined templates for quick testing
const templates = {
  tech: `Silicon Valley startups are rapidly adopting serverless architectures and containerized deployments via Kubernetes. By moving computation workloads to edge servers, latency is minimized for international end-users. Cybersecurity specialists warn that these distributed networks require advanced end-to-end encryption protocols and zero-trust authentication models to prevent security breaches.`,
  
  finance: `Following the Federal Reserve's announcement regarding interest rate adjustments, global stock market indices witnessed high volatility. Major hedge funds rearranged their investment portfolios, shifting capital from high-yield tech equities into government bonds and defensive commodities like gold. Corporate earnings reports indicate lower profit margins due to rising supply chain inflation.`,
  
  medical: `A double-blind randomized clinical trial was conducted to evaluate the efficacy of the novel gene therapy for cardiovascular disease. Over six months, patients receiving the active therapeutic dosage showed a significant reduction in arterial plaque density compared to the placebo group. The primary side effects reported were minor fatigue and elevated blood pressure, which resolved within 48 hours.`,
  
  legal: `This Non-Disclosure Agreement (the "Agreement") is entered into by and between the disclosing party and the receiving party. The receiving party agrees to hold all proprietary trade secrets, technical source code, and market strategy documents in strict confidence. Any unauthorized replication, dissemination, or distribution of this intellectual property shall constitute a material breach of contract, subjecting the breaching party to immediate injunctive relief.`,
  
  sports: `In a thrilling championship final, the underdog team captured the league cup after scoring a decisive goal in the 88th minute. The head coach credited their success to an aggressive high-pressing tactical formation and rigorous physical training regimens during the mid-season break. The star striker, who secured the golden boot award, signed a multi-year contract renewal shortly after the trophy presentation.`
};

// DOM Elements
const docTextInput = document.getElementById('doc-text-input');
const classifyBtn = document.getElementById('classify-btn');
const classifyLoader = document.getElementById('classify-loader');
const presetBtns = document.querySelectorAll('.preset-btn');
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const browseBtn = document.getElementById('browse-btn');
const fileInfo = document.getElementById('file-info');
const selectedFileName = document.getElementById('selected-file-name');
const clearFileBtn = document.getElementById('clear-file');

// Results elements
const resultPlaceholder = document.getElementById('result-placeholder');
const resultDashboard = document.getElementById('result-dashboard');
const predCategory = document.getElementById('pred-category');
const predConfidence = document.getElementById('pred-confidence');
const barChartContainer = document.getElementById('bar-chart-container');
const keywordTagsContainer = document.getElementById('keyword-tags-container');

// Stats elements
const statTotalDocs = document.getElementById('stat-total-docs');
const statVocabSize = document.getElementById('stat-vocab-size');
const statCategories = document.getElementById('stat-categories');
const dbStatusDot = document.getElementById('db-status-dot');
const dbStatusText = document.getElementById('db-status-text');

// Dataset form elements
const addExampleToggle = document.getElementById('add-example-toggle');
const addExampleForm = document.getElementById('add-example-form');
const cancelExampleBtn = document.getElementById('cancel-example-btn');
const datasetTbody = document.getElementById('dataset-tbody');

// History logs
const historyTbody = document.getElementById('history-tbody');
const clearHistoryBtn = document.getElementById('clear-history-btn');

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
  fetchStats();
  fetchDataset();
  fetchHistory();
  setupEventListeners();
});

// Event Listeners setup
function setupEventListeners() {
  // Preset buttons
  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-type');
      docTextInput.value = templates[type];
      // clear any loaded file info
      clearFile();
    });
  });

  // Classify Button
  classifyBtn.addEventListener('click', classifyDocument);

  // File Upload Handlers
  browseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  dropZone.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', handleFileSelect);

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      fileInput.files = e.dataTransfer.files;
      handleFileSelect();
    }
  });

  clearFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearFile();
  });

  // Form toggle
  addExampleToggle.addEventListener('click', () => {
    const isHidden = addExampleForm.style.display === 'none';
    addExampleForm.style.display = isHidden ? 'flex' : 'none';
    addExampleToggle.innerText = isHidden ? 'Cancel' : '+ Add Example';
  });

  cancelExampleBtn.addEventListener('click', () => {
    addExampleForm.style.display = 'none';
    addExampleToggle.innerText = '+ Add Example';
    addExampleForm.reset();
  });

  addExampleForm.addEventListener('submit', addExampleSubmit);

  // Clear History
  clearHistoryBtn.addEventListener('click', clearHistory);
}

// Fetch & Update stats
async function fetchStats() {
  try {
    const res = await fetch(`${API_URL}/api/stats`);
    const data = await res.json();
    if (data.success) {
      statTotalDocs.innerText = data.stats.totalDocuments;
      statVocabSize.innerText = data.stats.vocabularySize;
      const categoryCount = Object.keys(data.stats.categories).length;
      statCategories.innerText = categoryCount;
      
      updateStatus(true);
    }
  } catch (error) {
    console.error('Error fetching stats:', error);
    updateStatus(false);
  }
}

// Fetch & Update dataset table
async function fetchDataset() {
  try {
    const res = await fetch(`${API_URL}/api/dataset`);
    const data = await res.json();
    if (data.success) {
      renderDataset(data.data);
    }
  } catch (error) {
    console.error('Error fetching dataset:', error);
  }
}

// Fetch & Update History logs table
async function fetchHistory() {
  try {
    const res = await fetch(`${API_URL}/api/history`);
    const data = await res.json();
    if (data.success) {
      renderHistory(data.history);
    }
  } catch (error) {
    console.error('Error fetching history:', error);
  }
}

// Handle file loading
function handleFileSelect() {
  const file = fileInput.files[0];
  if (!file) return;

  selectedFileName.innerText = file.name;
  fileInfo.style.display = 'flex';
  document.querySelector('.drop-zone-content').style.display = 'none';

  const reader = new FileReader();
  reader.onload = function(e) {
    docTextInput.value = e.target.result;
  };
  reader.readAsText(file);
}

// Clear File Input
function clearFile() {
  fileInput.value = '';
  fileInfo.style.display = 'none';
  document.querySelector('.drop-zone-content').style.display = 'block';
}

// Classify Document
async function classifyDocument() {
  const text = docTextInput.value.trim();
  if (text.length < 15) {
    alert('Please enter at least 15 characters of text to classify.');
    return;
  }

  // Visual loading state
  classifyBtn.disabled = true;
  classifyLoader.style.display = 'inline-block';

  try {
    const res = await fetch(`${API_URL}/api/classify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ text })
    });
    
    const data = await res.json();
    if (data.success) {
      displayResults(data.result);
      fetchStats();
      fetchHistory();
    } else {
      alert('Error during classification: ' + data.error);
    }
  } catch (error) {
    console.error('Error classifying:', error);
    alert('Unable to connect to the classification server.');
  } finally {
    classifyBtn.disabled = false;
    classifyLoader.style.display = 'none';
  }
}

// Display classification predictions
function displayResults(result) {
  resultPlaceholder.style.display = 'none';
  resultDashboard.style.display = 'flex';

  predCategory.innerText = result.prediction;
  predConfidence.innerText = (result.confidence * 100).toFixed(1) + '%';

  // Category Accent Colors mapping
  const categoryColors = {
    'Technology': 'var(--color-tech)',
    'Finance': 'var(--color-finance)',
    'Medical': 'var(--color-medical)',
    'Legal': 'var(--color-legal)',
    'Sports': 'var(--color-sports)'
  };
  const activeColor = categoryColors[result.prediction] || 'var(--primary)';
  predCategory.style.backgroundImage = `linear-gradient(135deg, ${activeColor} 0%, #fff 100%)`;

  // Draw chart bars
  barChartContainer.innerHTML = '';
  const sortedScores = Object.entries(result.scores).sort((a, b) => b[1] - a[1]);
  
  sortedScores.forEach(([catName, score]) => {
    const barRow = document.createElement('div');
    barRow.className = 'chart-bar-row';
    
    const accent = categoryColors[catName] || 'var(--primary)';
    const percentage = (score * 100).toFixed(1);
    
    barRow.innerHTML = `
      <div class="bar-label-row">
        <span>${catName}</span>
        <strong>${percentage}%</strong>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: 0%; background: ${accent};"></div>
      </div>
    `;
    
    barChartContainer.appendChild(barRow);
    
    // Trigger animation frame for transition
    setTimeout(() => {
      barRow.querySelector('.bar-fill').style.width = `${percentage}%`;
    }, 50);
  });

  // Render highlighted keywords
  keywordTagsContainer.innerHTML = '';
  if (result.highlights.length === 0) {
    keywordTagsContainer.innerHTML = `<span class="features-desc" style="font-style: italic;">No key feature terms extracted.</span>`;
  } else {
    result.highlights.forEach(hl => {
      const tag = document.createElement('span');
      tag.className = 'keyword-tag';
      tag.innerHTML = `
        <span>${hl.word}</span>
        <span class="keyword-tag-weight">${hl.score.toFixed(1)}</span>
      `;
      keywordTagsContainer.appendChild(tag);
    });
  }
}

// Add Custom Training Example Form Submit
async function addExampleSubmit(e) {
  e.preventDefault();
  const category = document.getElementById('example-category').value;
  const text = document.getElementById('example-text').value.trim();

  if (text.length < 10) {
    alert('Please enter a longer example (at least 10 characters).');
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/dataset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ category, text })
    });
    
    const data = await res.json();
    if (data.success) {
      addExampleForm.reset();
      addExampleForm.style.display = 'none';
      addExampleToggle.innerText = '+ Add Example';
      
      // Update data and stats
      fetchStats();
      fetchDataset();
      alert('Example added! Classifier model has been retrained.');
    } else {
      alert('Error adding item: ' + data.error);
    }
  } catch (error) {
    console.error('Error adding dataset item:', error);
  }
}

// Delete Training Item
async function deleteDatasetItem(id) {
  if (!confirm('Are you sure you want to delete this training document? The model will automatically retrain.')) {
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/dataset/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (data.success) {
      fetchStats();
      fetchDataset();
    } else {
      alert('Error deleting item: ' + data.error);
    }
  } catch (error) {
    console.error('Error deleting dataset item:', error);
  }
}

// Clear History
async function clearHistory() {
  if (!confirm('Are you sure you want to purge classification logs from the SQLite history table?')) {
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/history/clear`, {
      method: 'POST'
    });
    const data = await res.json();
    if (data.success) {
      fetchHistory();
    }
  } catch (error) {
    console.error('Error clearing history:', error);
  }
}

// Render Dataset Table rows
function renderDataset(dataList) {
  datasetTbody.innerHTML = '';
  if (dataList.length === 0) {
    datasetTbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: var(--text-muted);">No documents in dataset.</td></tr>`;
    return;
  }

  dataList.forEach(item => {
    const tr = document.createElement('tr');
    const tagClass = `tag-${item.category.toLowerCase()}`;
    
    tr.innerHTML = `
      <td><span class="tag ${tagClass}">${item.category}</span></td>
      <td><div class="text-snippet" title="${item.text.replace(/"/g, '&quot;')}">${item.text}</div></td>
      <td>
        <button class="action-icon-btn delete-item-btn" data-id="${item.id}">🗑</button>
      </td>
    `;
    
    tr.querySelector('.delete-item-btn').addEventListener('click', () => deleteDatasetItem(item.id));
    datasetTbody.appendChild(tr);
  });
}

// Render History Table rows
function renderHistory(historyList) {
  historyTbody.innerHTML = '';
  if (historyList.length === 0) {
    historyTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No history logs yet.</td></tr>`;
    return;
  }

  historyList.forEach(item => {
    const tr = document.createElement('tr');
    const time = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tagClass = `tag-${item.predicted_category.toLowerCase()}`;
    const percentage = (item.confidence * 100).toFixed(0) + '%';
    
    tr.innerHTML = `
      <td style="color: var(--text-muted);">${time}</td>
      <td><span class="tag ${tagClass}">${item.predicted_category}</span></td>
      <td style="font-weight: 500;">${percentage}</td>
      <td><div class="text-snippet" title="${item.text.replace(/"/g, '&quot;')}">${item.text}</div></td>
    `;
    
    historyTbody.appendChild(tr);
  });
}

// Update DB connection status in UI
function updateStatus(isOnline) {
  if (isOnline) {
    dbStatusDot.className = 'status-indicator online';
    dbStatusText.innerText = 'SQLite Database: Connected';
  } else {
    dbStatusDot.className = 'status-indicator offline';
    dbStatusText.innerText = 'SQLite Database: Offline';
  }
}
