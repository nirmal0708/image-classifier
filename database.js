const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'classifier.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to the SQLite database at:', dbPath);
  }
});

// Default dataset to populate if the database is newly initialized
const defaultTrainingData = [
  // Technology
  { text: "Artificial intelligence and machine learning models are shaping the future of software development.", category: "Technology" },
  { text: "Cloud computing services like AWS, Google Cloud, and Azure offer scalable infrastructure.", category: "Technology" },
  { text: "Python, JavaScript, and Rust are highly popular programming languages for developers.", category: "Technology" },
  { text: "New updates to smartphone operating systems introduce advanced cybersecurity protocols.", category: "Technology" },
  { text: "Quantum computing represents a major paradigm shift in processing power and cryptographic security.", category: "Technology" },
  
  // Finance
  { text: "The stock market experienced high volatility ahead of the Federal Reserve interest rate announcement.", category: "Finance" },
  { text: "Investment portfolios should be diversified across equities, bonds, and real estate assets.", category: "Finance" },
  { text: "Cryptocurrency prices fluctuated sharply as regulatory authorities proposed new guidelines.", category: "Finance" },
  { text: "Corporate inflation, revenues, and quarterly earning reports drive stock valuations.", category: "Finance" },
  { text: "Commercial banks are updating their interest rates on savings accounts and mortgage loans.", category: "Finance" },

  // Medical
  { text: "Medical researchers have developed a new vaccine targeting modern variants of the virus.", category: "Medical" },
  { text: "Cardiovascular health is heavily influenced by regular exercise, balanced nutrition, and genetics.", category: "Medical" },
  { text: "The hospital upgraded its MRI and CT scan equipment for more precise clinical diagnoses.", category: "Medical" },
  { text: "Doctors prescribe antibiotics specifically to treat bacterial infections, not viral illnesses.", category: "Medical" },
  { text: "Neurological studies show promising advances in treating chronic alzheimer disease symptoms.", category: "Medical" },

  // Legal
  { text: "The supreme court issued a landmark ruling regarding digital privacy and individual rights.", category: "Legal" },
  { text: "A legally binding contract requires mutual agreement, consideration, and competent parties.", category: "Legal" },
  { text: "Corporate lawyers are reviewing the merger agreement for compliance with antitrust legislation.", category: "Legal" },
  { text: "Intellectual property rights protect inventors from unauthorized copyright infringement.", category: "Legal" },
  { text: "The defendant filed an appeal alleging procedural errors during the initial jury trial.", category: "Legal" },

  // Sports
  { text: "The star athlete signed a record-breaking contract after winning the championship tournament.", category: "Sports" },
  { text: "The coach adjusted the team's tactical formation ahead of the international soccer match.", category: "Sports" },
  { text: "Olympic training regimes focus on high-intensity training, recovery, and peak performance.", category: "Sports" },
  { text: "Fans gathered in the stadium to cheer for their home basketball team during the playoffs.", category: "Sports" },
  { text: "The tennis tournament final was delayed due to inclement weather conditions.", category: "Sports" }
];

function initDb() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 1. Create training_data table
      db.run(`
        CREATE TABLE IF NOT EXISTS training_data (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          text TEXT NOT NULL,
          category TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // 2. Create classification_history table
      db.run(`
        CREATE TABLE IF NOT EXISTS classification_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          text TEXT NOT NULL,
          predicted_category TEXT NOT NULL,
          confidence REAL NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // Check if dataset is empty
      db.get("SELECT COUNT(*) as count FROM training_data", (err, row) => {
        if (err) return reject(err);
        resolve();
      });
    });
  });
}

// Database helper operations wrapped in promises
const dbOps = {
  getTrainingData: () => {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM training_data ORDER BY id DESC", [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  addTrainingItem: (text, category) => {
    return new Promise((resolve, reject) => {
      db.run("INSERT INTO training_data (text, category) VALUES (?, ?)", [text, category], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, text, category });
      });
    });
  },

  deleteTrainingItem: (id) => {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM training_data WHERE id = ?", [id], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  },

  getHistory: () => {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM classification_history ORDER BY id DESC LIMIT 50", [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  addHistoryItem: (text, predictedCategory, confidence) => {
    return new Promise((resolve, reject) => {
      db.run(
        "INSERT INTO classification_history (text, predicted_category, confidence) VALUES (?, ?, ?)",
        [text, predictedCategory, confidence],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, text, predictedCategory, confidence });
        }
      );
    });
  },

  clearHistory: () => {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM classification_history", [], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }
};

module.exports = {
  db,
  initDb,
  dbOps
};
