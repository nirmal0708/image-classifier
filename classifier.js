const stopwords = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'arent', 'as', 'at', 
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'cant', 'cannot', 'could', 
  'couldnt', 'did', 'didnt', 'do', 'does', 'doesnt', 'doing', 'dont', 'down', 'during', 'each', 'few', 'for', 'from', 
  'further', 'had', 'hadnt', 'has', 'hasnt', 'have', 'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her', 'here', 
  'heres', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in', 
  'into', 'is', 'isnt', 'it', 'its', 'itself', 'lets', 'me', 'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor', 
  'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 
  'same', 'shant', 'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so', 'some', 'such', 'than', 'that', 
  'thats', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'theres', 'these', 'they', 'theyd', 
  'theyll', 'theyre', 'theyve', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 
  'wasnt', 'we', 'wed', 'well', 'were', 'weve', 'werent', 'what', 'whats', 'when', 'whens', 'where', 'wheres', 
  'which', 'while', 'who', 'whos', 'whom', 'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you', 'youd', 
  'youll', 'youre', 'youve', 'your', 'yours', 'yourself', 'yourselves'
]);

class DocumentClassifier {
  constructor() {
    this.vocabulary = new Set();
    this.categoryCounts = {}; // Number of docs per category
    this.wordCounts = {};     // { category: { word: count } }
    this.totalDocs = 0;
    this.categories = new Set();
  }

  tokenize(text) {
    if (!text) return [];
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, '') // remove punctuation
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopwords.has(word));
  }

  train(dataset) {
    // Reset model parameters
    this.vocabulary = new Set();
    this.categoryCounts = {};
    this.wordCounts = {};
    this.totalDocs = dataset.length;
    this.categories = new Set();

    if (dataset.length === 0) return;

    dataset.forEach(item => {
      const category = item.category;
      this.categories.add(category);
      
      // Initialize category stats
      this.categoryCounts[category] = (this.categoryCounts[category] || 0) + 1;
      if (!this.wordCounts[category]) {
        this.wordCounts[category] = {};
      }

      // Tokenize and count words
      const tokens = this.tokenize(item.text);
      tokens.forEach(token => {
        this.vocabulary.add(token);
        this.wordCounts[category][token] = (this.wordCounts[category][token] || 0) + 1;
      });
    });
  }

  classify(text) {
    const tokens = this.tokenize(text);
    
    if (this.totalDocs === 0 || this.categories.size === 0) {
      return {
        prediction: 'Unclassified',
        confidence: 0,
        scores: {},
        highlights: []
      };
    }

    const scores = {};
    const logScores = {};
    const vocabSize = this.vocabulary.size;

    // Calculate conditional probabilities for each category
    this.categories.forEach(category => {
      // Prior probability: P(Category)
      const docCount = this.categoryCounts[category] || 0;
      let logProbability = Math.log(docCount / this.totalDocs);

      // Total words count in this category
      let totalCategoryWords = 0;
      if (this.wordCounts[category]) {
        totalCategoryWords = Object.values(this.wordCounts[category]).reduce((sum, val) => sum + val, 0);
      }

      // Calculate sum of log conditional word probabilities: P(Word|Category)
      tokens.forEach(token => {
        // Laplace smoothing
        const wordCount = (this.wordCounts[category] && this.wordCounts[category][token]) || 0;
        const wordCondProb = (wordCount + 1) / (totalCategoryWords + vocabSize + 1);
        logProbability += Math.log(wordCondProb);
      });

      logScores[category] = logProbability;
    });

    // To prevent underflow and calculate probabilities, we perform softmax-like normalization
    // on log probabilities to get standard relative probabilities (0 to 1)
    const maxLog = Math.max(...Object.values(logScores));
    let sumExp = 0;
    const categoryProbabilities = {};

    this.categories.forEach(category => {
      const expScore = Math.exp(logScores[category] - maxLog);
      categoryProbabilities[category] = expScore;
      sumExp += expScore;
    });

    // Normalize probabilities to sum up to 1.0
    this.categories.forEach(category => {
      scores[category] = sumExp > 0 ? (categoryProbabilities[category] / sumExp) : (1 / this.categories.size);
    });

    // Determine predicted category
    let prediction = 'Unclassified';
    let maxProb = -1;
    this.categories.forEach(category => {
      if (scores[category] > maxProb) {
        maxProb = scores[category];
        prediction = category;
      }
    });

    // Identify which words contributed the most to the prediction
    // Words are highlights if their probability in the predicted category is high
    const highlights = [];
    const predCategoryWords = this.wordCounts[prediction] || {};
    const totalPredWords = Object.values(predCategoryWords).reduce((sum, val) => sum + val, 0);

    // Keep unique tokens to analyze
    const uniqueTokens = Array.from(new Set(tokens));
    uniqueTokens.forEach(token => {
      if (this.vocabulary.has(token)) {
        // Find how unique it is to the predicted category compared to others
        const countInPred = predCategoryWords[token] || 0;
        let countInOthers = 0;
        this.categories.forEach(cat => {
          if (cat !== prediction) {
            countInOthers += (this.wordCounts[cat] && this.wordCounts[cat][token]) || 0;
          }
        });

        // Compute a score based on presence in prediction vs others
        const score = countInPred / (countInOthers + 1);
        if (score > 0.5) {
          highlights.push({ word: token, score });
        }
      }
    });

    // Sort highlights by contribution score desc
    highlights.sort((a, b) => b.score - a.score);

    return {
      prediction,
      confidence: maxProb,
      scores,
      highlights: highlights.slice(0, 10) // Top 10 words
    };
  }

  getStats() {
    const categoryDetails = {};
    this.categories.forEach(category => {
      const docCount = this.categoryCounts[category] || 0;
      const totalWords = this.wordCounts[category] 
        ? Object.values(this.wordCounts[category]).reduce((sum, val) => sum + val, 0)
        : 0;
      categoryDetails[category] = {
        documents: docCount,
        uniqueWords: Object.keys(this.wordCounts[category] || {}).length,
        totalWords
      };
    });

    return {
      totalDocuments: this.totalDocs,
      vocabularySize: this.vocabulary.size,
      categories: categoryDetails
    };
  }
}

module.exports = DocumentClassifier;
