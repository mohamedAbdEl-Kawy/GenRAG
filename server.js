import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { 
    extractTextFromPDFBuffer, 
    chunkText, 
    createEmbedding, 
    generateAnswer, 
    findTopChunks 
} from './src/rag.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Setup multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// In-memory storage for document embeddings
let documentEmbeddings = [];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Upload Endpoint
app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded.' });
        }

        if (req.file.mimetype !== 'application/pdf') {
            return res.status(400).json({ error: 'Only PDF files are supported.' });
        }

        // Reset embeddings for new document
        documentEmbeddings = [];

        // 1. Extract text
        const text = await extractTextFromPDFBuffer(req.file.buffer);
        
        // 2. Chunk text
        const chunks = chunkText(text, 500);

        // 3. Create embeddings for each chunk
        for (const chunk of chunks) {
            if (chunk.trim()) { // Skip empty chunks
                const embedding = await createEmbedding(chunk);
                documentEmbeddings.push({
                    text: chunk,
                    embedding: embedding
                });
            }
        }

        res.json({ message: 'Document processed successfully!', chunksCount: documentEmbeddings.length });
    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ error: 'Failed to process document.' });
    }
});

// Chat Endpoint
app.post('/api/chat', async (req, res) => {
    try {
        const { question } = req.body;

        if (!question) {
            return res.status(400).json({ error: 'Question is required.' });
        }

        if (documentEmbeddings.length === 0) {
            return res.status(400).json({ error: 'Please upload a document first.' });
        }

        // 1. Embed question
        const questionEmbedding = await createEmbedding(question);

        // 2. Find top chunks
        const topChunks = findTopChunks(questionEmbedding, documentEmbeddings, 3);

        // 3. Generate answer
        const answer = await generateAnswer(question, topChunks);

        res.json({ answer, contextUsed: topChunks });
    } catch (error) {
        console.error('Chat Error:', error);
        res.status(500).json({ error: 'Failed to generate answer.' });
    }
});

app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});
