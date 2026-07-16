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

class KnowledgeRetriever {
  constructor() {
    this.chunks = []; // Array of { id, title, content }
  }

  tokenize(text) {
    if (!text) return [];
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // replace punctuation with spaces
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopwords.has(word));
  }

  // Prepares documents by splitting them into smaller paragraphs (chunks)
  indexDocuments(documents) {
    this.chunks = [];
    documents.forEach(doc => {
      // Split by double newline (paragraphs) or simple newlines if no double newline
      let paragraphs = doc.content.split(/\n\s*\n+/);
      if (paragraphs.length === 1) {
        paragraphs = doc.content.split(/\n+/);
      }
      
      paragraphs.forEach((para, idx) => {
        const cleanedPara = para.trim();
        if (cleanedPara.length > 20) { // filter out very short sentences or empty lines
          this.chunks.push({
            docId: doc.id,
            title: doc.title,
            content: cleanedPara,
            chunkId: `${doc.id}_${idx}`
          });
        }
      });
    });
  }

  // Computes similarity search using TF-IDF & Cosine Similarity
  search(query, k = 3) {
    if (!query || this.chunks.length === 0) {
      return [];
    }

    const queryTokens = this.tokenize(query);
    if (queryTokens.length === 0) {
      return [];
    }

    // 1. Calculate TF for all chunks
    const chunkTfs = this.chunks.map(chunk => {
      const tokens = this.tokenize(chunk.content);
      const counts = {};
      tokens.forEach(t => counts[t] = (counts[t] || 0) + 1);
      return { chunk, counts, length: tokens.length };
    });

    // 2. Calculate IDF for each term in the query
    const idfs = {};
    const totalChunks = this.chunks.length;

    queryTokens.forEach(term => {
      if (idfs[term] !== undefined) return;
      
      // Count chunks containing the term
      let docCount = 0;
      chunkTfs.forEach(item => {
        if (item.counts[term]) docCount++;
      });

      // Compute IDF with smoothing
      idfs[term] = Math.log(1 + (totalChunks - docCount + 0.5) / (docCount + 0.5));
    });

    // 3. Vectorize query
    const queryVector = {};
    queryTokens.forEach(term => {
      queryVector[term] = (queryVector[term] || 0) + 1;
    });
    // Apply IDF to query vector
    Object.keys(queryVector).forEach(term => {
      queryVector[term] = queryVector[term] * idfs[term];
    });

    // Compute magnitude of query vector
    const queryMag = Math.sqrt(Object.values(queryVector).reduce((sum, val) => sum + val * val, 0));

    if (queryMag === 0) return [];

    // 4. Calculate Cosine Similarity for each chunk
    const results = chunkTfs.map(item => {
      let dotProduct = 0;
      let chunkMagSq = 0;

      // Calculate term-frequency * IDF values for the chunk terms
      const chunkVector = {};
      Object.keys(item.counts).forEach(term => {
        const tf = item.counts[term] / item.length;
        const idf = idfs[term] !== undefined ? idfs[term] : 0.1; // fallback IDF for non-query terms
        chunkVector[term] = tf * idf;
        chunkMagSq += chunkVector[term] * chunkVector[term];
      });

      // Dot product only for query terms present in query vector
      Object.keys(queryVector).forEach(term => {
        if (chunkVector[term]) {
          dotProduct += queryVector[term] * chunkVector[term];
        }
      });

      const chunkMag = Math.sqrt(chunkMagSq);
      const similarity = (queryMag * chunkMag) > 0 ? (dotProduct / (queryMag * chunkMag)) : 0;

      return {
        ...item.chunk,
        score: similarity
      };
    });

    // 5. Filter zero similarities and sort descending
    return results
      .filter(res => res.score > 0.01)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}

module.exports = KnowledgeRetriever;
