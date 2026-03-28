// ---------- KONFIGURASI ----------
const RANKING_URL = "https://raw.githubusercontent.com/fay23-dam/sazaraaax-script/refs/heads/main/wordworng/ranking_kata%20(1).json";
const WRONG_WORDS_URL = "https://raw.githubusercontent.com/fay23-dam/sazaraaax-script/refs/heads/main/wordworng/a3x.lua";
const TRAP_SUFFIXES = ["EA", "X", "Y", "W", "IF", "AH", "EH", "OX", "EX", "OH", "AX", "CY", "AO", "LY", "HY", "GY"];
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

// Internal backup dengan kata-kata keren
const INTERNAL_FALLBACK = [
    "SPECTRA", "DYNAMIC", "FORTEA", "NEXUS", "HYBRID", "WIZARD", "VELOCITY", "MASTER", "ELIXIR", "AETHER",
    "PHANTOM", "NEBULA", "CYBER", "MATRIX", "QUANTUM", "INFINITY", "LEGEND", "MYSTIC", "RADIANT"
];

let masterWords = [];
let bannedSet = new Set();
let activeFilter = { type: null, value: null };
let maxResults = 800;
let reverseMode = true;
let wordCacheReady = false;
let currentDisplayCount = 0;

// DOM elements
const searchInput = document.getElementById('searchInput');
const reverseBtn = document.getElementById('reverseBtn');
const resultDiv = document.getElementById('resultList');
const maxSlider = document.getElementById('maxWordsSlider');
const maxWordsSpan = document.getElementById('maxWordsVal');
const zoomSlider = document.getElementById('zoomSlider');
const zoomSpan = document.getElementById('zoomVal');
const startGrid = document.getElementById('startTrapGrid');
const endGrid = document.getElementById('endTrapGrid');
const alphaGrid = document.getElementById('alphabetGrid');
const wordCountSpan = document.getElementById('wordCount');
const trapCountSpan = document.getElementById('trapCount');
const resultCountSpan = document.getElementById('resultCount');
const modeLabel = document.getElementById('modeLabel');
const statusSpan = document.getElementById('status');

// Particle background
function initParticles() {
    const particleBg = document.getElementById('particleBg');
    if (!particleBg) return;
    
    for (let i = 0; i < 50; i++) {
        const particle = document.createElement('div');
        particle.style.position = 'absolute';
        particle.style.width = Math.random() * 3 + 1 + 'px';
        particle.style.height = particle.style.width;
        particle.style.background = `rgba(78, 255, 165, ${Math.random() * 0.3})`;
        particle.style.borderRadius = '50%';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.top = Math.random() * 100 + '%';
        particle.style.animation = `float ${Math.random() * 10 + 5}s infinite ease-in-out`;
        particleBg.appendChild(particle);
    }
}

// Add floating animation style
const style = document.createElement('style');
style.textContent = `
    @keyframes float {
        0%, 100% { transform: translateY(0px) translateX(0px); opacity: 0.3; }
        50% { transform: translateY(-20px) translateX(10px); opacity: 0.8; }
    }
`;
document.head.appendChild(style);

// Toast notification
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    const icon = toast.querySelector('i');
    
    toastMsg.textContent = message;
    if (isError) {
        icon.className = 'fas fa-exclamation-circle';
        toast.style.borderColor = '#f87171';
        toast.style.color = '#f87171';
    } else {
        icon.className = 'fas fa-check-circle';
        toast.style.borderColor = '#4effa5';
        toast.style.color = '#4effa5';
    }
    
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2000);
}

// Copy all results
function copyAllResults() {
    const wordCards = document.querySelectorAll('.word-card .word-text');
    if (wordCards.length === 0) {
        showToast('Tidak ada kata untuk disalin', true);
        return;
    }
    
    const words = Array.from(wordCards).map(card => card.textContent).join('\n');
    navigator.clipboard.writeText(words).then(() => {
        showToast(`${wordCards.length} kata tersalin!`);
    }).catch(() => {
        showToast('Gagal menyalin', true);
    });
}

// Reset all filters
function resetAllFilters() {
    activeFilter = { type: null, value: null };
    searchInput.value = '';
    reverseMode = true;
    reverseBtn.classList.add('active');
    searchInput.classList.add('reverse-active');
    searchInput.placeholder = "🔍 CARI AKHIRAN ...";
    modeLabel.textContent = 'Pencarian Akhiran';
    
    document.querySelectorAll('.trap-btn, .alpha-key').forEach(btn => btn.classList.remove('active'));
    updateWordDisplay();
    showToast('Filter direset');
}

// Update stats
function updateStats(displayCount) {
    if (wordCountSpan) wordCountSpan.textContent = masterWords.length.toLocaleString();
    if (trapCountSpan) trapCountSpan.textContent = TRAP_SUFFIXES.length;
    if (resultCountSpan) resultCountSpan.textContent = displayCount.toLocaleString();
}

// Helper functions
function togglePanel(panelId) {
    const el = document.getElementById(panelId);
    if (el) {
        el.classList.toggle('hidden');
        if (!el.classList.contains('hidden')) {
            el.style.animation = 'none';
            el.offsetHeight;
            el.style.animation = 'slideDown 0.3s ease';
        }
    }
}

function toggleReverseMode() {
    reverseMode = !reverseMode;
    if (reverseMode) {
        reverseBtn.classList.add('active');
        searchInput.classList.add('reverse-active');
        searchInput.placeholder = "🔍 CARI AKHIRAN ...";
        modeLabel.textContent = 'Pencarian Akhiran';
    } else {
        reverseBtn.classList.remove('active');
        searchInput.classList.remove('reverse-active');
        searchInput.placeholder = "🔍 CARI AWALAN ...";
        modeLabel.textContent = 'Pencarian Awalan';
    }
    
    if (activeFilter.type !== null) {
        activeFilter = { type: null, value: null };
        document.querySelectorAll('.trap-btn, .alpha-key').forEach(btn => btn.classList.remove('active'));
    }
    updateWordDisplay();
}

// Slider listeners
if (maxSlider) {
    maxSlider.addEventListener('input', (e) => {
        maxResults = parseInt(e.target.value);
        maxWordsSpan.innerText = maxResults;
        updateWordDisplay();
    });
}

if (zoomSlider) {
    zoomSlider.addEventListener('input', (e) => {
        const val = e.target.value;
        zoomSpan.innerText = val;
        document.body.style.transform = `scale(${val / 100})`;
        document.body.style.width = `${100 / (val / 100)}%`;
    });
}

// Build buttons
function buildTrapButtons() {
    if (!startGrid || !endGrid) return;
    startGrid.innerHTML = '';
    endGrid.innerHTML = '';
    
    TRAP_SUFFIXES.forEach(suffix => {
        const startBtn = document.createElement('button');
        startBtn.className = 'trap-btn';
        startBtn.innerHTML = `<i class="fas fa-arrow-right"></i> ${suffix}`;
        startBtn.onclick = () => setFilter('START', suffix, startBtn);
        startGrid.appendChild(startBtn);

        const endBtn = document.createElement('button');
        endBtn.className = 'trap-btn';
        endBtn.innerHTML = `${suffix} <i class="fas fa-arrow-left"></i>`;
        endBtn.onclick = () => setFilter('END', suffix, endBtn);
        endGrid.appendChild(endBtn);
    });
}

function buildAlphabetButtons() {
    if (!alphaGrid) return;
    alphaGrid.innerHTML = '';
    ALPHABET.forEach(ch => {
        const btn = document.createElement('button');
        btn.className = 'alpha-key';
        btn.textContent = ch;
        btn.onclick = () => setFilter('START', ch, btn);
        alphaGrid.appendChild(btn);
    });
}

function setFilter(type, value, btnElement) {
    if (activeFilter.type === type && activeFilter.value === value) {
        activeFilter = { type: null, value: null };
        document.querySelectorAll('.trap-btn, .alpha-key').forEach(el => el.classList.remove('active'));
    } else {
        document.querySelectorAll('.trap-btn, .alpha-key').forEach(el => el.classList.remove('active'));
        activeFilter = { type, value };
        btnElement.classList.add('active');
    }
    searchInput.value = '';
    updateWordDisplay();
}

function getWordStyleClass(word) {
    const upper = word.toUpperCase();
    if (upper.endsWith("EA")) return "trap-ea";
    if (upper.endsWith("EH")) return "trap-eh";
    if (upper.endsWith("X") || upper.endsWith("Y")) return "trap-xy";
    if (TRAP_SUFFIXES.some(suf => upper.endsWith(suf))) return "trap-others";
    return "normal";
}

function prioritySort(wordArray) {
    return wordArray.sort((a, b) => {
        const getPriority = (w) => {
            if (w.endsWith("EA")) return 0;
            if (w.endsWith("EH")) return 1;
            if (w.endsWith("X") || w.endsWith("Y")) return 2;
            if (TRAP_SUFFIXES.some(s => w.endsWith(s))) return 3;
            return 4;
        };
        const pA = getPriority(a);
        const pB = getPriority(b);
        if (pA !== pB) return pA - pB;
        return a.length - b.length;
    });
}

function updateWordDisplay() {
    if (!masterWords.length && !wordCacheReady) {
        if (resultDiv) {
            resultDiv.innerHTML = `<div class="mode-indicator"><i class="fas fa-spinner fa-pulse"></i> MEMUAT KAMUS TAKTIKAL ...</div>`;
        }
        return;
    }
    
    const query = searchInput.value.trim().toUpperCase();
    let filtered = [];

    if (query.length > 0) {
        if (reverseMode) {
            filtered = masterWords.filter(w => w.endsWith(query) && !bannedSet.has(w));
        } else {
            filtered = masterWords.filter(w => w.startsWith(query) && !bannedSet.has(w));
        }
        filtered = prioritySort(filtered);
    } else if (activeFilter.type === 'START') {
        const prefix = activeFilter.value;
        filtered = masterWords.filter(w => w.startsWith(prefix) && !bannedSet.has(w));
        filtered.sort((a, b) => a.length - b.length);
    } else if (activeFilter.type === 'END') {
        const suffix = activeFilter.value;
        filtered = masterWords.filter(w => w.endsWith(suffix) && !bannedSet.has(w));
        filtered.sort((a, b) => a.length - b.length);
    } else {
        const eaGroup = [], ehGroup = [], xyGroup = [], otherTraps = [], normalGroup = [];
        masterWords.forEach(w => {
            if (bannedSet.has(w)) return;
            if (w.endsWith("EA")) eaGroup.push(w);
            else if (w.endsWith("EH")) ehGroup.push(w);
            else if (w.endsWith("X") || w.endsWith("Y")) xyGroup.push(w);
            else if (TRAP_SUFFIXES.some(s => w.endsWith(s))) otherTraps.push(w);
            else normalGroup.push(w);
        });
        
        const shuffleArr = (arr) => arr.sort(() => Math.random() - 0.5);
        shuffleArr(eaGroup);
        shuffleArr(ehGroup);
        shuffleArr(xyGroup);
        shuffleArr(otherTraps);
        shuffleArr(normalGroup);
        
        const maxLen = Math.max(eaGroup.length, ehGroup.length, xyGroup.length, otherTraps.length, normalGroup.length);
        for (let i = 0; i < maxLen; i++) {
            if (eaGroup[i]) filtered.push(eaGroup[i]);
            if (ehGroup[i]) filtered.push(ehGroup[i]);
            if (xyGroup[i]) filtered.push(xyGroup[i]);
            if (otherTraps[i]) filtered.push(otherTraps[i]);
            if (normalGroup[i]) filtered.push(normalGroup[i]);
        }
        filtered = filtered.slice(0, maxResults);
    }

    const displayItems = filtered.slice(0, maxResults);
    currentDisplayCount = displayItems.length;
    updateStats(currentDisplayCount);
    
    if (resultDiv) {
        resultDiv.innerHTML = '';
        
        if (query.length > 0) {
            const modeText = reverseMode ? `Akhiran : "${query}"` : `Awalan : "${query}"`;
            resultDiv.innerHTML = `<div class="mode-indicator"><i class="fas fa-search"></i> ${modeText} · ${displayItems.length} kata ditemukan</div>`;
        } else if (activeFilter.type === 'START') {
            resultDiv.innerHTML = `<div class="mode-indicator"><i class="fas fa-bullseye"></i> AWALAN [${activeFilter.value}] · ${displayItems.length} entri</div>`;
        } else if (activeFilter.type === 'END') {
            resultDiv.innerHTML = `<div class="mode-indicator"><i class="fas fa-bullseye"></i> AKHIRAN [${activeFilter.value}] · ${displayItems.length} kata</div>`;
        } else {
            resultDiv.innerHTML = `<div class="mode-indicator"><i class="fas fa-chart-simple"></i> REKOMENDASI TAKTIKAL · ${displayItems.length} kata ditampilkan</div>`;
        }

        if (displayItems.length === 0 && (query.length || activeFilter.type)) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'mode-indicator';
            emptyMsg.innerHTML = '<i class="fas fa-exclamation-triangle"></i> TIDAK ADA KATA YANG COCOK / TERLARANG';
            emptyMsg.style.color = "#ffa098";
            resultDiv.appendChild(emptyMsg);
        }

        displayItems.forEach(word => {
            const card = document.createElement('div');
            const styleClass = getWordStyleClass(word);
            card.className = `word-card ${styleClass}`;
            card.innerHTML = `<span class="word-text">${word}</span><span class="word-length">${word.length}L</span>`;
            card.onclick = () => {
                navigator.clipboard.writeText(word);
                showToast(`"${word}" tersalin!`);
                card.style.backgroundColor = "#2c423a";
                setTimeout(() => card.style.backgroundColor = "", 200);
            };
            resultDiv.appendChild(card);
        });
    }
}

// Load data
async function loadWordDatabase() {
    try {
        const [rankRes, wrongRes] = await Promise.all([fetch(RANKING_URL), fetch(WRONG_WORDS_URL)]);
        if (!rankRes.ok || !wrongRes.ok) throw new Error("network partial");
        const rankingJson = await rankRes.json();
        const wrongText = await wrongRes.text();

        const wordSet = new Set();
        INTERNAL_FALLBACK.forEach(w => wordSet.add(w.toUpperCase()));
        
        if (Array.isArray(rankingJson)) {
            rankingJson.forEach(item => {
                let w = (item.word || "").toUpperCase();
                if (w && /^[A-Z]{3,}$/.test(w)) wordSet.add(w);
            });
        }
        
        const matches = wrongText.match(/"([^"]+)"/g);
        if (matches) {
            matches.forEach(m => {
                let bannedWord = m.replace(/"/g, '').toUpperCase();
                if (bannedWord.length >= 3) bannedSet.add(bannedWord);
            });
        }
        
        masterWords = Array.from(wordSet).filter(w => w.length >= 3);
        if (masterWords.length === 0) throw new Error("empty db");
        
        if (statusSpan) statusSpan.innerHTML = `<i class="fas fa-check-circle"></i> READY · ${masterWords.length} KATA`;
        wordCacheReady = true;
    } catch (err) {
        console.warn("fallback to internal lexicon", err);
        masterWords = [...new Set(INTERNAL_FALLBACK.map(w => w.toUpperCase()))];
        bannedSet.clear();
        if (statusSpan) statusSpan.innerHTML = `<i class="fas fa-database"></i> OFFLINE · ${masterWords.length} KATA`;
        wordCacheReady = true;
    } finally {
        buildTrapButtons();
        buildAlphabetButtons();
        updateWordDisplay();
        initParticles();
    }
}

// Event listeners
if (searchInput) {
    searchInput.addEventListener('input', () => {
        if (activeFilter.type !== null) {
            activeFilter = { type: null, value: null };
            document.querySelectorAll('.trap-btn, .alpha-key').forEach(btn => btn.classList.remove('active'));
        }
        updateWordDisplay();
    });
}

// Expose functions
window.togglePanel = togglePanel;
window.toggleReverseMode = toggleReverseMode;
window.setFilter = setFilter;
window.copyAllResults = copyAllResults;
window.resetAllFilters = resetAllFilters;

// Initialize
loadWordDatabase();