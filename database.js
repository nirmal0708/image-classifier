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

// Default knowledge base documents to seed if the database is newly initialized
const defaultKnowledgeDocuments = [
  {
    title: "About DocuMind & RAG",
    content: "DocuMind is a premium AI assistant dashboard built using Node.js, Express, and SQLite. It implements a Retrieval-Augmented Generation (RAG) pipeline. RAG is a method that enhances LLM generation by retrieving relevant context snippets from a local database before constructing the final prompt for the AI."
  },
  {
    title: "How Local Retrieval Works",
    content: "To perform semantic document retrieval without external cloud databases, this application uses a custom TF-IDF (Term Frequency-Inverse Document Frequency) and Cosine Similarity engine implemented directly in JavaScript. It tokenizes, filters stopwords, and weights term importance relative to the overall document corpus."
  },
  {
    title: "System Instructions & Guidelines",
    content: "When answering user questions, prioritize facts retrieved from the uploaded documents. If the retrieved context is relevant, reference it clearly. If the answer is not present in the retrieved documents, use general knowledge but politely specify that the information was not found in the local knowledge base."
  },
  {
    title: "Supported Upload Formats",
    content: "The DocuMind knowledge base supports raw text files (.txt), structure JSON files (.json), or comma-separated values (.csv) containing document strings. Uploaded files are segmented into paragraph-sized chunks to ensure the most specific and accurate context is retrieved during chats."
  }
];

function initDb() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 1. Create knowledge_documents table
      db.run(`
        CREATE TABLE IF NOT EXISTS knowledge_documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // 2. Create chat_messages table
      db.run(`
        CREATE TABLE IF NOT EXISTS chat_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          retrieved_sources TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // 3. Create project_submissions table
      db.run(`
        CREATE TABLE IF NOT EXISTS project_submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          github_link TEXT,
          live_link TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // 4. Create prediction_history table
      db.run(`
        CREATE TABLE IF NOT EXISTS prediction_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          image_name TEXT,
          predictions TEXT,
          latency_ms INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) return reject(err);
      });

      // Check if knowledge_documents is empty to seed it
      db.get("SELECT COUNT(*) as count FROM knowledge_documents", (err, row) => {
        if (err) return reject(err);
        
        if (row && row.count === 0) {
          console.log("Seeding default knowledge base documents...");
          const stmt = db.prepare("INSERT INTO knowledge_documents (title, content) VALUES (?, ?)");
          defaultKnowledgeDocuments.forEach(doc => {
            stmt.run(doc.title, doc.content);
          });
          stmt.finalize((err) => {
            if (err) return reject(err);
            resolve();
          });
        } else {
          resolve();
        }
      });
    });
  });
}

// Database helper operations wrapped in promises
const dbOps = {
  getDocuments: () => {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM knowledge_documents ORDER BY id DESC", [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  addDocument: (title, content) => {
    return new Promise((resolve, reject) => {
      db.run("INSERT INTO knowledge_documents (title, content) VALUES (?, ?)", [title, content], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, title, content });
      });
    });
  },

  deleteDocument: (id) => {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM knowledge_documents WHERE id = ?", [id], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  },

  getChatHistory: () => {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM chat_messages ORDER BY id ASC LIMIT 100", [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  addChatMessage: (role, content, retrievedSources = null) => {
    const sourcesStr = retrievedSources ? JSON.stringify(retrievedSources) : null;
    return new Promise((resolve, reject) => {
      db.run(
        "INSERT INTO chat_messages (role, content, retrieved_sources) VALUES (?, ?, ?)",
        [role, content, sourcesStr],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, role, content, retrieved_sources: retrievedSources });
        }
      );
    });
  },

  clearChatHistory: () => {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM chat_messages", [], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  },

  addProjectSubmission: (githubLink, liveLink) => {
    return new Promise((resolve, reject) => {
      db.run(
        "INSERT INTO project_submissions (github_link, live_link) VALUES (?, ?)",
        [githubLink, liveLink],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, githubLink, liveLink });
        }
      );
    });
  },

  addPredictionLog: (imageName, predictions, latencyMs) => {
    const predictionsStr = JSON.stringify(predictions);
    return new Promise((resolve, reject) => {
      db.run(
        "INSERT INTO prediction_history (image_name, predictions, latency_ms) VALUES (?, ?, ?)",
        [imageName, predictionsStr, latencyMs],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, imageName, predictions, latencyMs });
        }
      );
    });
  },

  getPredictionLogs: () => {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM prediction_history ORDER BY id DESC LIMIT 50", [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  clearPredictionLogs: () => {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM prediction_history", [], (err) => {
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
