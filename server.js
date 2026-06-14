// ============================================
// ⚠️ خپل API Keys دلته واچوئ
// ============================================

const OPENAI_API_KEY = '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';  // <-- OpenAI Key
const QWEN_API_KEY = 'sk-ws-H.IRHEPY.hSui.MEYCIQDiK2-tuF51VD1_O2uN6WudTu_AQK85sXR7Hqo6TVHzJgIhAKJ-3OhGD1TxKyXKjaMhSXSAT5hc629TbFfJul1MHimf';          // <-- Qwen Key

// ============================================

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10*1024*1024 } });

// ===== GENERATE IMAGE =====
app.post('/api/generate', async (req, res) => {
    try {
        const { prompt, size, provider } = req.body;
        if (!prompt) return res.status(400).json({ error: 'Prompt required' });

        const results = {};

        // OpenAI
        if ((provider === 'openai' || provider === 'both') && OPENAI_API_KEY !== 'sk-your-openai-key-here') {
            try {
                const r = await axios.post('https://api.openai.com/v1/images/generations', {
                    model: 'dall-e-3', prompt, n: 1, size: size || '1024x1024', quality: 'standard'
                }, { headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' } });
                results.openai = r.data.data[0].url;
            } catch (e) {
                results.openaiError = e.response?.data?.error?.message || 'OpenAI failed';
            }
        }

        // Qwen
        if ((provider === 'qwen' || provider === 'both') && QWEN_API_KEY !== 'your-qwen-key-here') {
            try {
                const r = await axios.post('https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis', {
                    model: 'qwen-max', input: { prompt },
                    parameters: { size: (size || '1024x1024').replace('x', '*'), n: 1 }
                }, {
                    headers: {
                        'Authorization': `Bearer ${QWEN_API_KEY}`,
                        'Content-Type': 'application/json',
                        'X-DashScope-Async': 'enable'
                    }
                });
                results.qwen = await pollQwen(r.data.output.task_id);
            } catch (e) {
                results.qwenError = e.response?.data?.message || 'Qwen failed';
            }
        }

        res.json({ success: true, ...results });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ===== EDIT IMAGE =====
app.post('/api/edit', upload.single('image'), async (req, res) => {
    try {
        const { prompt, provider } = req.body;
        const file = req.file;
        if (!file) return res.status(400).json({ error: 'Image required' });
        if (!prompt) return res.status(400).json({ error: 'Prompt required' });

        const results = { originalImage: `data:${file.mimetype};base64,${file.buffer.toString('base64')}` };

        // OpenAI
        if ((provider === 'openai' || provider === 'both') && OPENAI_API_KEY !== 'sk-your-openai-key-here') {
            try {
                const fd = new FormData();
                fd.append('image', file.buffer, { filename: file.originalname, contentType: file.mimetype });
                fd.append('prompt', prompt);
                fd.append('n', '1');
                fd.append('size', '1024x1024');
                fd.append('model', 'dall-e-2');
                const r = await axios.post('https://api.openai.com/v1/images/edits', fd, {
                    headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}`, ...fd.getHeaders() },
                    maxContentLength: Infinity, maxBodyLength: Infinity
                });
                results.openai = r.data.data[0].url;
            } catch (e) {
                results.openaiError = e.response?.data?.error?.message || 'OpenAI edit failed';
            }
        }

        // Qwen
        if ((provider === 'qwen' || provider === 'both') && QWEN_API_KEY !== 'your-qwen-key-here') {
            try {
                const r = await axios.post('https://dashscope.aliyuncs.com/api/v1/services/aigc/image2image/image-synthesis', {
                    model: 'qwen-vl-max',
                    input: { image: file.buffer.toString('base64'), prompt },
                    parameters: { style: 'auto', size: '1024*1024' }
                }, {
                    headers: {
                        'Authorization': `Bearer ${QWEN_API_KEY}`,
                        'Content-Type': 'application/json',
                        'X-DashScope-Async': 'enable'
                    }
                });
                results.qwen = await pollQwen(r.data.output.task_id);
            } catch (e) {
                results.qwenError = e.response?.data?.message || 'Qwen edit failed';
            }
        }

        res.json({ success: true, ...results });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ===== POLL QWEN =====
async function pollQwen(taskId) {
    for (let i = 0; i < 30; i++) {
        const r = await axios.get(`https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`, {
            headers: { 'Authorization': `Bearer ${QWEN_API_KEY}` }
        });
        if (r.data.output.task_status === 'SUCCEEDED') return r.data.output.results[0].url;
        if (r.data.output.task_status === 'FAILED') throw new Error('Qwen task failed');
        await new Promise(res => setTimeout(res, 2000));
    }
    throw new Error('Timeout');
}

// Serve HTML
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, () => console.log(`✅ Server running: http://localhost:${PORT}`));