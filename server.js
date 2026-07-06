const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDb, dbOps } = require('./database');
const DocumentClassifier = require('./classifier');

const app = express();
const PORT = process.env.PORT || 3000;

// Instantiate classifier
const classifier = new DocumentClassifier();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to train classifier with current database contents
async function retrainModel() {
  try {
    const data = await dbOps.getTrainingData();
    classifier.train(data);
    console.log(`Classifier trained with ${data.length} documents. Vocab size: ${classifier.vocabulary.size}`);
  } catch (error) {
    console.error('Error during classifier training:', error.message);
  }
}

// REST API Endpoints

// 1. Get model and dataset statistics
app.get('/api/stats', (req, res) => {
  try {
    const stats = classifier.getStats();
    res.json({ success: true, stats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. Get current training dataset
app.get('/api/dataset', async (req, res) => {
  try {
    const data = await dbOps.getTrainingData();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. Add a training instance and trigger model retrain
app.post('/api/dataset', async (req, res) => {
  const { text, category } = req.body;
  if (!text || !category) {
    return res.status(400).json({ success: false, error: 'Text and category are required.' });
  }
  try {
    const item = await dbOps.addTrainingItem(text, category);
    await retrainModel();
    res.json({ success: true, item, message: 'Training item added and model retrained.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Delete a training instance and retrain
app.delete('/api/dataset/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await dbOps.deleteTrainingItem(id);
    await retrainModel();
    res.json({ success: true, message: 'Training item deleted and model retrained.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. Classify document text and save record to history DB
app.post('/api/classify', async (req, res) => {
  const { text } = req.body;
  if (!text || text.trim() === '') {
    return res.status(400).json({ success: false, error: 'Document text is required.' });
  }
  try {
    const result = classifier.classify(text);
    // Store in history
    await dbOps.addHistoryItem(text, result.prediction, result.confidence);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Get classification history
app.get('/api/history', async (req, res) => {
  try {
    const history = await dbOps.getHistory();
    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 7. Clear classification history
app.post('/api/history/clear', async (req, res) => {
  try {
    await dbOps.clearHistory();
    res.json({ success: true, message: 'History cleared successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 8. Explicit retrain endpoint
app.post('/api/train', async (req, res) => {
  try {
    await retrainModel();
    const stats = classifier.getStats();
    res.json({ success: true, stats, message: 'Model retrained successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start Express server and initialize DB
async function startServer() {
  try {
    await initDb();
    await retrainModel();
    app.listen(PORT, () => {
      console.log(`Document Classifier API running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
