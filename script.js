// ============================================
// HIA IMAGE AI - ALL JAVASCRIPT
// ============================================

let creatorProvider = 'openai';
let editorProvider = 'openai';
let selectedFile = null;

// ===== NAVIGATION =====
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    
    const pageMap = { home: 'homePage', creator: 'creatorPage', editor: 'editorPage' };
    document.getElementById(pageMap[page]).classList.add('active');
    document.querySelector(`.nav-link[data-page="${page}"]`).classList.add('active');
    document.getElementById('mainNav').classList.remove('show');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMenu() {
    document.getElementById('mainNav').classList.toggle('show');
}

document.addEventListener('click', (e) => {
    const nav = document.getElementById('mainNav');
    const btn = document.querySelector('.btn-mobile-menu');
    if (nav.classList.contains('show') && !nav.contains(e.target) && !btn.contains(e.target)) {
        nav.classList.remove('show');
    }
});

// ===== PROVIDER =====
function selectCreatorProvider(p, btn) {
    creatorProvider = p;
    document.querySelectorAll('#creatorProviders .provider-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}
function selectEditorProvider(p, btn) {
    editorProvider = p;
    document.querySelectorAll('#editorProviders .provider-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// ===== PROMPT =====
function fillPrompt(id, text) {
    document.getElementById(id).value = text;
}

// ===== FILE =====
function handleFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 10*1024*1024) { alert('Max 10MB'); return; }
    selectedFile = f;
    document.getElementById('uploadPlaceholder').style.display = 'none';
    document.getElementById('uploadPreview').style.display = 'block';
    document.getElementById('previewImg').src = URL.createObjectURL(f);
}
function removeFile() {
    selectedFile = null;
    document.getElementById('fileInput').value = '';
    document.getElementById('uploadPlaceholder').style.display = 'block';
    document.getElementById('uploadPreview').style.display = 'none';
}

// ===== ERROR =====
function showErr(id, msg) {
    const el = document.getElementById(id);
    el.textContent = '❌ ' + msg;
    el.style.display = 'block';
}
function hideErr(id) { document.getElementById(id).style.display = 'none'; }

// ===== GENERATE IMAGE =====
async function generateImage() {
    const prompt = document.getElementById('creatorPrompt').value.trim();
    const size = document.getElementById('imageSize').value;
    const btn = document.getElementById('generateBtn');
    const errEl = document.getElementById('creatorError');
    const resultsCard = document.getElementById('creatorResults');
    const grid = document.getElementById('creatorResultsGrid');

    if (!prompt) { showErr('creatorError', 'Please enter a prompt'); return; }

    hideErr('creatorError');
    btn.disabled = true;
    btn.textContent = '⏳ Generating...';
    resultsCard.style.display = 'none';

    try {
        const res = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, size, provider: creatorProvider })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed');

        grid.innerHTML = '';
        if (data.openai) grid.innerHTML += resultCard(data.openai, 'OpenAI', 'openai');
        if (data.qwen) grid.innerHTML += resultCard(data.qwen, 'Qwen AI', 'qwen');
        if (data.openaiError) grid.innerHTML += `<div class="error" style="display:block">OpenAI: ${data.openaiError}</div>`;
        if (data.qwenError) grid.innerHTML += `<div class="error" style="display:block">Qwen: ${data.qwenError}</div>`;

        resultsCard.style.display = 'block';
        resultsCard.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
        showErr('creatorError', e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '🎨 Generate Image';
    }
}

function resultCard(url, provider, cls) {
    return `
        <div class="result-item">
            <img src="${url}" alt="Generated" onerror="this.style.display='none'">
            <div class="result-info">
                <span class="badge badge-${cls}">${provider}</span>
                <button class="btn-dl" onclick="downloadImg('${url}','hia-${Date.now()}.png')"><i class="fas fa-download"></i> Download</button>
            </div>
        </div>`;
}

// ===== EDIT IMAGE =====
async function editImage() {
    const prompt = document.getElementById('editorPrompt').value.trim();
    const btn = document.getElementById('editBtn');
    const errEl = document.getElementById('editorError');
    const resultsCard = document.getElementById('editorResults');
    const grid = document.getElementById('editorResultsGrid');

    if (!selectedFile) { showErr('editorError', 'Please upload an image'); return; }
    if (!prompt) { showErr('editorError', 'Please enter edit instructions'); return; }

    hideErr('editorError');
    btn.disabled = true;
    btn.textContent = '⏳ Editing...';
    resultsCard.style.display = 'none';

    try {
        const fd = new FormData();
        fd.append('image', selectedFile);
        fd.append('prompt', prompt);
        fd.append('provider', editorProvider);

        const res = await fetch('/api/edit', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed');

        const orig = data.originalImage || URL.createObjectURL(selectedFile);
        grid.innerHTML = '';
        if (data.openai) grid.innerHTML += comparison(orig, data.openai, 'OpenAI');
        if (data.qwen) grid.innerHTML += comparison(orig, data.qwen, 'Qwen AI');
        if (data.openaiError) grid.innerHTML += `<div class="error" style="display:block">OpenAI: ${data.openaiError}</div>`;
        if (data.qwenError) grid.innerHTML += `<div class="error" style="display:block">Qwen: ${data.qwenError}</div>`;

        resultsCard.style.display = 'block';
        resultsCard.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
        showErr('editorError', e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '✨ Edit Image';
    }
}

function comparison(orig, edited, provider) {
    return `
        <div class="comparison">
            <div>
                <div class="lbl lbl-original">Original</div>
                <img src="${orig}" alt="Original">
            </div>
            <div>
                <div class="lbl lbl-edited">${provider} Edited</div>
                <img src="${edited}" alt="Edited">
            </div>
        </div>
        <div style="text-align:center;margin-bottom:12px;">
            <button class="btn-dl" onclick="downloadImg('${edited}','hia-edited-${Date.now()}.png')"><i class="fas fa-download"></i> Download</button>
        </div>`;
}

// ===== DOWNLOAD =====async function downloadImg(url, name) {
    const r = await fetch(url);
    const b = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
}