const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDb, dbOps } = require('./database');
const KnowledgeRetriever = require('./retriever');

const app = express();
const PORT = process.env.PORT || 3000;

// Instantiate retriever
const retriever = new KnowledgeRetriever();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to index documents from the database
async function updateRetrieverIndex() {
  try {
    const docs = await dbOps.getDocuments();
    retriever.indexDocuments(docs);
    console.log(`Knowledge base indexed: ${docs.length} documents segmented into ${retriever.chunks.length} chunks.`);
  } catch (error) {
    console.error('Error updating retriever index:', error.message);
  }
}

// REST API Endpoints

// 1. Get all documents in the knowledge base
app.get('/api/documents', async (req, res) => {
  try {
    const documents = await dbOps.getDocuments();
    res.json({ success: true, documents });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. Add a new document and update index
app.post('/api/documents', async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ success: false, error: 'Title and content are required.' });
  }
  try {
    const doc = await dbOps.addDocument(title, content);
    await updateRetrieverIndex();
    res.json({ success: true, document: doc, message: 'Document added to knowledge base.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. Delete a document and update index
app.delete('/api/documents/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await dbOps.deleteDocument(id);
    await updateRetrieverIndex();
    res.json({ success: true, message: 'Document deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Get chat history
app.get('/api/chat/history', async (req, res) => {
  try {
    const rawHistory = await dbOps.getChatHistory();
    // Parse sources JSON
    const history = rawHistory.map(msg => ({
      ...msg,
      retrieved_sources: msg.retrieved_sources ? JSON.parse(msg.retrieved_sources) : null
    }));
    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. Clear chat history
app.post('/api/chat/clear', async (req, res) => {
  try {
    await dbOps.clearChatHistory();
    res.json({ success: true, message: 'Chat history cleared.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Submit project
app.post('/api/submit-project', async (req, res) => {
  const { githubLink, liveLink } = req.body;
  if (!githubLink && !liveLink) {
    return res.status(400).json({ success: false, error: 'At least one link (GitHub or Live) is required.' });
  }
  try {
    const submission = await dbOps.addProjectSubmission(githubLink, liveLink);
    res.json({ success: true, submission, message: 'Project submitted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Helper: Parse base64 data string
function parseBase64Image(dataString) {
  const matches = dataString.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    return null;
  }
  return {
    mimeType: matches[1],
    base64Data: matches[2]
  };
}

// Helper: Generate realistic deterministic mock prediction based on filename
function generateMockImagePrediction(fileName) {
  const lower = (fileName || '').toLowerCase();
  if (lower.includes('cat') || lower.includes('kitten') || lower.includes('feline')) {
    return [
      { className: 'Tabby Cat', probability: 0.78 },
      { className: 'Egyptian Mau', probability: 0.15 },
      { className: 'Domestic Shorthair', probability: 0.07 }
    ];
  }
  if (lower.includes('dog') || lower.includes('puppy') || lower.includes('canine')) {
    return [
      { className: 'Golden Retriever', probability: 0.82 },
      { className: 'Labrador Retriever', probability: 0.12 },
      { className: 'Border Collie', probability: 0.06 }
    ];
  }
  if (lower.includes('car') || lower.includes('auto') || lower.includes('vehicle') || lower.includes('truck')) {
    return [
      { className: 'Sports Car', probability: 0.65 },
      { className: 'Sedan', probability: 0.25 },
      { className: 'Coupe', probability: 0.10 }
    ];
  }
  if (lower.includes('food') || lower.includes('dish') || lower.includes('meal') || lower.includes('pizza') || lower.includes('burger')) {
    return [
      { className: 'Pizza', probability: 0.70 },
      { className: 'Italian Food', probability: 0.20 },
      { className: 'Fast Food', probability: 0.10 }
    ];
  }
  if (lower.includes('flower') || lower.includes('plant') || lower.includes('tree') || lower.includes('garden')) {
    return [
      { className: 'Rose Flower', probability: 0.60 },
      { className: 'Garden Plant', probability: 0.30 },
      { className: 'Petal', probability: 0.10 }
    ];
  }
  // Generic fallback classes based on hash of filename
  const hash = (fileName || 'image').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const categories = [
    ['Landscape / Mountains', 'Nature / Outdoors', 'Horizon'],
    ['Office / Workspace', 'Laptop / Computer', 'Technology'],
    ['Abstract / Creative Art', 'Glow / Geometric', 'Gradient Pattern'],
    ['Portrait / Human Face', 'Person / Clothes', 'Indoor Setting'],
    ['City Street / Buildings', 'Architecture', 'Urban Traffic']
  ];
  const selected = categories[hash % categories.length];
  return [
    { className: selected[0], probability: 0.68 },
    { className: selected[1], probability: 0.22 },
    { className: selected[2], probability: 0.10 }
  ];
}

// 7. Image Prediction API Endpoint
app.post('/api/predict', async (req, res) => {
  const { image, name } = req.body;
  const apiKey = req.body.apiKey || req.headers['x-api-key'];

  if (!image) {
    return res.status(400).json({ success: false, error: 'Base64 image data is required.' });
  }

  const startTime = Date.now();
  const imageName = name || 'upload_' + Date.now() + '.jpg';

  const parsed = parseBase64Image(image);
  if (!parsed) {
    return res.status(400).json({ success: false, error: 'Invalid Base64 data URL format.' });
  }

  try {
    let predictions = [];
    let isMock = true;

    if (apiKey && apiKey.trim() !== '') {
      // Online mode using Gemini API
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    inlineData: {
                      mimeType: parsed.mimeType,
                      data: parsed.base64Data
                    }
                  },
                  {
                    text: "Classify this image. Return a JSON array containing the top 3 predictions. Each prediction must be an object with 'className' (string) and 'probability' (float between 0 and 1, where the sum of probabilities is 1.0). Return ONLY the raw JSON array inside a code block or as plain text. Do not include any other conversational text or markdown wrapper other than standard JSON. Example: [{\"className\": \"golden retriever\", \"probability\": 0.85}, {\"className\": \"labrador retriever\", \"probability\": 0.12}, {\"className\": \"tennis ball\", \"probability\": 0.03}]"
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 200
            }
          })
        });

        const data = await response.json();
        if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts[0]) {
          const rawText = data.candidates[0].content.parts[0].text.trim();
          // Strip any markdown code fence blocks if returned
          const cleanJson = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
          predictions = JSON.parse(cleanJson);
          isMock = false;
        } else if (data.error) {
          throw new Error(data.error.message || 'Gemini API Error');
        } else {
          throw new Error('Unexpected API response structure from Gemini.');
        }
      } catch (apiErr) {
        console.error('Gemini prediction failed, falling back to mock:', apiErr.message);
        predictions = generateMockImagePrediction(imageName);
      }
    } else {
      // Offline mock prediction
      predictions = generateMockImagePrediction(imageName);
    }

    const latencyMs = Date.now() - startTime;

    // Log in database
    await dbOps.addPredictionLog(imageName, predictions, latencyMs);

    res.json({
      success: true,
      imageName,
      predictions,
      latencyMs,
      isMock,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 8. Get Prediction History Logs
app.get('/api/predictions', async (req, res) => {
  try {
    const rawLogs = await dbOps.getPredictionLogs();
    const logs = rawLogs.map(log => ({
      ...log,
      predictions: JSON.parse(log.predictions)
    }));
    res.json({ success: true, history: logs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 9. Clear Prediction History Logs
app.post('/api/predictions/clear', async (req, res) => {
  try {
    await dbOps.clearPredictionLogs();
    res.json({ success: true, message: 'Prediction history logs cleared.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 7. Main Chat RAG Endpoint
app.post('/api/chat', async (req, res) => {
  const { message, apiKey } = req.body;
  if (!message || message.trim() === '') {
    return res.status(400).json({ success: false, error: 'Message is required.' });
  }

  try {
    // A. Retrieve relevant context
    const sources = retriever.search(message, 3);
    
    // Save user message to database
    await dbOps.addChatMessage('user', message);

    let assistantResponse = '';
    
    // B. Build RAG prompt
    const contextText = sources.length > 0 
      ? sources.map(s => `[Document Source: ${s.title}]\n${s.content}`).join('\n\n')
      : 'No relevant context documents found in the database.';

    const systemPrompt = `You are a helpful Retrieval-Augmented Generation (RAG) assistant. 
Use the following retrieved context chunks from the user's knowledge base to answer their question. 
Keep your response concise, structured, and helpful. 

If the answer is found in the context, explain it clearly and cite the sources.
If the answer is not in the context, answer using your general knowledge but politely prefix or suffix your response with a brief note stating that the answer was not found in the local knowledge base.

Retrieved Context:
${contextText}

Question:
${message}

Answer:`;

    // C. Request LLM generation
    if (apiKey && apiKey.trim() !== '') {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: systemPrompt }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 800
            }
          })
        });

        const data = await response.json();
        if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts[0]) {
          assistantResponse = data.candidates[0].content.parts[0].text;
        } else if (data.error) {
          throw new Error(data.error.message || 'Gemini API Error');
        } else {
          throw new Error('Unexpected API response structure from Gemini.');
        }
      } catch (apiError) {
        console.error('Gemini API call failed, falling back to mock:', apiError.message);
        assistantResponse = `⚠️ [Gemini API Error: ${apiError.message}]\n\nFalling back to local mock response:\n\n` + generateMockResponse(message, sources);
      }
    } else {
      // Offline / Local mock model response
      assistantResponse = generateMockResponse(message, sources);
    }

    // Save assistant reply to database
    await dbOps.addChatMessage('assistant', assistantResponse, sources);

    res.json({
      success: true,
      response: assistantResponse,
      sources
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// A local mock response generator when no API key is specified
function generateMockResponse(query, sources) {
  const lowercaseQuery = query.toLowerCase();

  // If we matched sources, summarize them nicely
  if (sources.length > 0) {
    const topSource = sources[0];
    let responseText = `[RAG Retrieval Active - Local Mock Model]\n\nBased on your document **"${topSource.title}"**, here is what I found:\n\n`;
    responseText += `> "${topSource.content}"\n\n`;
    
    if (sources.length > 1) {
      responseText += `Additional relevant context was found in **"${sources[1].title}"**:\n`;
      responseText += `> "${sources[1].content.slice(0, 150)}..."\n\n`;
    }
    
    responseText += `*Note: To enable full AI reasoning with these sources, please insert your Gemini API Key in the settings dialog.*`;
    return responseText;
  }

  // Conversational fallbacks
  if (lowercaseQuery.includes('hello') || lowercaseQuery.includes('hi ')) {
    return "Hello! I am your RAG Chatbot. Upload documents in the sidebar, and I'll retrieve details from them to answer your questions. Since no Gemini API key is currently set, I am running in local sandbox mode.";
  }
  
  if (lowercaseQuery.includes('clear') || lowercaseQuery.includes('reset')) {
    return "You can clear the chat log or reset the knowledge documents using the buttons in the dashboard.";
  }

  return `I performed a similarity search on your knowledge documents, but did not find any highly relevant matches for "${query}".\n\nTo allow me to answer general questions using AI intelligence, please click the "API Settings" gear at the top right and supply a valid Google Gemini API Key.`;
}

// Start Express server and initialize DB
async function startServer() {
  try {
    await initDb();
    await updateRetrieverIndex();
    app.listen(PORT, () => {
      console.log(`RAG Chatbot API running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
