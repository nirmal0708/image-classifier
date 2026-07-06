# DocuMind - Full-Stack AI Document Classifier

DocuMind is a premium, highly interactive full-stack document classifier. It features a stunning glassmorphic dark-mode frontend dashboard, a Node.js/Express API backend, and an SQLite database connection to store training data, model configurations, and prediction history logs.

## Features
- **Stunning UI/UX**: Dark glassmorphic interface with vibrant gradients and micro-animations.
- **Classification Engine**: Custom text preprocessing (tokenization, lowercase conversion, and stopwords filtering) and Naive Bayes machine learning classifier.
- **Interactive Controls**: File dropzone supporting text files, document template buttons, confidence charts, and highlighted influential keywords.
- **Database Connection**: Persists training items and classification history logs using SQLite3.
- **Live Dataset Manager**: Interactive interface to add new examples, delete items, and retrain the classifier dynamically.

## Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed.

### Installation
1. Clone this repository or download the files.
2. Open your terminal in the project directory.
3. Install dependencies:
   ```bash
   npm install
   ```

### Running the App
1. Start the server:
   ```bash
   npm start
   ```
2. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```
