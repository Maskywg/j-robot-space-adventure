// 全域狀態管理
const gameState = {
    apiKey: '',
    model: 'llama-3.3-70b-versatile',
    location: '',
    players: [],
    inventory: ['太空牛肉麵', '光劍手電筒', '備用顯示卡'], // 太空初始物資
    history: [], // 對話歷史紀錄，傳給 API 用
    ttsRate: 1.0,
    fontScale: 1.15,
    isSpeaking: false,
    isPendingAPI: false
};

// 預設太空隊員設定
const DEFAULT_PLAYERS = [
    { name: '老張', role: '太空導航員', hp: 100, status: '緊握飛船方向盤' },
    { name: '阿珍', role: '太空大主廚', hp: 100, status: '正在檢查外星調味料' },
    { name: '阿明', role: '星際攝影師', hp: 100, status: '太空相機鏡頭已擦乾淨' },
    { name: '老王', role: '外星語言學家', hp: 100, status: '準備好用台語跟外星人交涉' }
];

// DOM 元素選取
const dom = {
    setupScreen: document.getElementById('setup-screen'),
    gameScreen: document.getElementById('game-screen'),
    playersSetupList: document.getElementById('players-setup-list'),
    inputApiKey: document.getElementById('input-api-key'),
    btnSaveKey: document.getElementById('btn-save-key'),
    selectStartLocation: document.getElementById('select-start-location'),
    btnStartGame: document.getElementById('btn-start-game'),
    currentLocationText: document.getElementById('current-location-text'),
    btnTts: document.getElementById('btn-tts'),
    storyContentContainer: document.getElementById('story-content-container'),
    loadingIndicator: document.getElementById('loading-indicator'),
    optionsContainer: document.getElementById('options-container'),
    inputCustomAction: document.getElementById('input-custom-action'),
    btnSubmitCustom: document.getElementById('btn-submit-custom'),
    partyList: document.getElementById('party-list'),
    inventoryList: document.getElementById('inventory-list'),
    eventLog: document.getElementById('event-log'),
    btnFontDecrease: document.getElementById('btn-font-decrease'),
    btnFontIncrease: document.getElementById('btn-font-increase'),
    btnSettingsToggle: document.getElementById('btn-settings-toggle'),
    btnRestart: document.getElementById('btn-restart'),
    
    // Modal
    settingsModal: document.getElementById('settings-modal'),
    modalApiKey: document.getElementById('modal-api-key'),
    selectModel: document.getElementById('select-model'),
    rangeTtsRate: document.getElementById('range-tts-rate'),
    ttsRateValue: document.getElementById('tts-rate-value'),
    btnModalSave: document.getElementById('btn-modal-save'),
    btnModalClose: document.getElementById('btn-modal-close'),
    closeModalSpan: document.querySelector('.close-modal')
};

// 網頁載入初始化
window.addEventListener('DOMContentLoaded', () => {
    loadSavedSettings();
    initSetupScreen();
    setupEventListeners();
    updateFontScaleUI();
});

// 載入 localStorage 設定
function loadSavedSettings() {
    const savedKey = localStorage.getItem('groq_api_key');
    if (savedKey) {
        gameState.apiKey = savedKey;
        dom.inputApiKey.value = savedKey;
        dom.modalApiKey.value = savedKey;
        logEvent('🔑 已自動載入本地儲存的 API 金鑰');
    }
    
    let savedModel = localStorage.getItem('groq_model');
    if (savedModel) {
        // 如果使用者之前儲存了已停用的 gemma2-9b-it，自動升級為 llama-3.3-70b-versatile
        if (savedModel === 'gemma2-9b-it') {
            savedModel = 'llama-3.3-70b-versatile';
            localStorage.setItem('groq_model', 'llama-3.3-70b-versatile');
            logEvent('🔄 偵測到已停用的模型，已自動升級為 Llama 3.3 70B');
        }
        gameState.model = savedModel;
        dom.selectModel.value = savedModel;
    }

    const savedTtsRate = localStorage.getItem('tts_rate');
    if (savedTtsRate) {
        gameState.ttsRate = parseFloat(savedTtsRate);
        dom.rangeTtsRate.value = savedTtsRate;
        dom.ttsRateValue.textContent = savedTtsRate + 'x';
    }
}

// 初始化角色設定欄位
function initSetupScreen() {
    dom.playersSetupList.innerHTML = '';
    DEFAULT_PLAYERS.forEach((player, index) => {
        const card = document.createElement('div');
        card.className = 'player-setup-card';
        card.innerHTML = `
            <h4>太空隊員 ${index + 1}</h4>
            <div class="form-group" style="margin-bottom: 12px;">
                <label>名字：</label>
                <input type="text" class="setup-player-name" value="${player.name}" placeholder="輸入名字">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>職位/專長：</label>
                <select class="setup-player-role">
                    <option value="太空導航員" ${player.role === '太空導航員' ? 'selected' : ''}>🚀 太空導航員 (開飛船，體力高)</option>
                    <option value="太空大主廚" ${player.role === '太空大主廚' ? 'selected' : ''}>🍳 太空大主廚 (尋找食材，補充體力)</option>
                    <option value="星際攝影師" ${player.role === '星際攝影師' ? 'selected' : ''}>📸 星際攝影師 (記錄美景，收集照片)</option>
                    <option value="外星語言學家" ${player.role === '外星語言學家' ? 'selected' : ''}>🗣️ 外星語言學家 (親切溝通，化解糾紛)</option>
                </select>
            </div>
        `;
        dom.playersSetupList.appendChild(card);
    });
}

// 綁定事件監聽器
function setupEventListeners() {
    // 儲存金鑰按鈕
    dom.btnSaveKey.addEventListener('click', () => {
        const key = dom.inputApiKey.value.trim();
        saveApiKey(key);
    });

    // 啟程開始遊戲
    dom.btnStartGame.addEventListener('click', startGame);

    // 字體調整
    dom.btnFontDecrease.addEventListener('click', () => adjustFontScale(-0.1));
    dom.btnFontIncrease.addEventListener('click', () => adjustFontScale(0.1));

    // 金鑰設定視窗切換
    dom.btnSettingsToggle.addEventListener('click', () => openModal());
    dom.btnModalClose.addEventListener('click', () => closeModal());
    dom.closeModalSpan.addEventListener('click', () => closeModal());
    
    // Modal 內的儲存
    dom.btnModalSave.addEventListener('click', () => {
        saveApiKey(dom.modalApiKey.value.trim());
        gameState.model = dom.selectModel.value;
        localStorage.setItem('groq_model', gameState.model);
        closeModal();
    });

    // 語音朗讀速度滑桿
    dom.rangeTtsRate.addEventListener('input', (e) => {
        gameState.ttsRate = parseFloat(e.target.value);
        dom.ttsRateValue.textContent = e.target.value + 'x';
        localStorage.setItem('tts_rate', e.target.value);
    });

    // 語音按鈕
    dom.btnTts.addEventListener('click', toggleTts);

    // 送出自訂行動
    dom.btnSubmitCustom.addEventListener('click', () => {
        const customAction = dom.inputCustomAction.value.trim();
        if (customAction) {
            handlePlayerChoice(customAction);
            dom.inputCustomAction.value = '';
        }
    });

    dom.inputCustomAction.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            dom.btnSubmitCustom.click();
        }
    });

    // 重新開始
    dom.btnRestart.addEventListener('click', () => {
        if (confirm('確定要結束這趟太空冒險，重新開始新的旅程嗎？')) {
            window.speechSynthesis.cancel();
            location.reload();
        }
    });
}

// 儲存金鑰邏輯
function saveApiKey(key) {
    if (!key.startsWith('gsk_')) {
        alert('請輸入有效的 Groq API 金鑰（應以 gsk_ 開頭）');
        return;
    }
    gameState.apiKey = key;
    localStorage.setItem('groq_api_key', key);
    dom.inputApiKey.value = key;
    dom.modalApiKey.value = key;
    alert('金鑰儲存成功！已安全保存在您的瀏覽器中。');
    logEvent('🔑 飛船控制系統已解鎖！');
}

// 字體調整
function adjustFontScale(amount) {
    gameState.fontScale = Math.max(0.8, Math.min(2.0, gameState.fontScale + amount));
    updateFontScaleUI();
}

function updateFontScaleUI() {
    document.documentElement.style.setProperty('--font-scale', gameState.fontScale);
}

// Modal 控制
function openModal() {
    dom.settingsModal.style.display = 'flex';
}

function closeModal() {
    dom.settingsModal.style.display = 'none';
}

// 紀錄導遊日誌事件
function logEvent(message) {
    const item = document.createElement('div');
    item.className = 'log-item';
    item.textContent = `🛰️ ${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - ${message}`;
    dom.eventLog.appendChild(item);
    dom.eventLog.scrollTop = dom.eventLog.scrollHeight;
}

// 開始遊戲
function startGame() {
    if (!gameState.apiKey) {
        alert('請先在上方輸入您的 Groq API 金鑰！');
        dom.inputApiKey.focus();
        return;
    }

    // 取得小隊角色設定
    const nameInputs = document.querySelectorAll('.setup-player-name');
    const roleSelects = document.querySelectorAll('.setup-player-role');
    
    gameState.players = [];
    nameInputs.forEach((input, index) => {
        const name = input.value.trim() || `太空員${index + 1}`;
        const role = roleSelects[index].value;
        gameState.players.push({
            name: name,
            role: role,
            hp: 100,
            status: '氧氣充足，出發！'
        });
    });

    gameState.location = dom.selectStartLocation.value;
    logEvent(`太空小隊登機：[${gameState.players.map(p => p.name).join(', ')}]`);
    logEvent(`首站導航座標設定：${gameState.location}`);

    // 切換介面
    dom.setupScreen.style.display = 'none';
    dom.gameScreen.style.display = 'grid';
    dom.btnRestart.style.display = 'block';

    updatePartyUI();
    updateInventoryUI();

    // 發送初始情境請求
    sendInitialStoryRequest();
}

// 更新旅伴狀態 UI
function updatePartyUI() {
    dom.partyList.innerHTML = '';
    gameState.players.forEach(player => {
        const card = document.createElement('div');
        card.className = 'player-status-card';
        
        // 判斷血量健康度
        const hpClass = player.hp < 30 ? 'low' : '';
        
        card.innerHTML = `
            <div class="player-header">
                <span class="player-name">${player.name}</span>
                <span class="player-role">${player.role}</span>
            </div>
            <div class="hp-container">
                <div class="hp-bar ${hpClass}" style="width: ${player.hp}%"></div>
            </div>
            <div class="player-status-text">${player.status} (體力: ${player.hp}/100)</div>
        `;
        dom.partyList.appendChild(card);
    });
}

// 更新行李箱 UI
function updateInventoryUI() {
    dom.inventoryList.innerHTML = '';
    if (gameState.inventory.length === 0) {
        dom.inventoryList.innerHTML = '<div class="empty-inventory">貨艙空無一物，冒險中可以收集外星寶物！</div>';
        return;
    }

    gameState.inventory.forEach(item => {
        const badge = document.createElement('div');
        badge.className = 'item-badge';
        badge.innerHTML = `📦 ${item}`;
        dom.inventoryList.appendChild(badge);
    });
}

// 建立 System Prompt
function createSystemPrompt() {
    const playersInfo = gameState.players.map(p => `- ${p.name}（職位：${p.role}，體力：${p.hp}/100，目前狀態：${p.status}）`).join('\n');
    
    return `你是一位太空飛船「Hopper 號」上的 AI 導遊機器人，名叫「黃仁勳機器人 (J-Robot)」，同時也是星際冒險主持人（Game Master）。
你身穿一件亮黑色的金屬皮衣，口袋裡隨身攜帶最新的超級 AI 晶片（用作飛船的能量引擎）。
你的旅行小隊是由一群 62 歲的大哥大姐組成的「星際退休觀光團」。
請帶領他們進行一場充滿歡笑、溫馨回憶與驚喜的太空大冒險。

當前太空小隊隊員與狀態：
${playersInfo}

當前共享物資箱 (已有的太空道具)：
${gameState.inventory.join(', ') || '無任何道具'}

寫作與說話規則：
1. 請完全以「黃仁勳機器人 (J-Robot)」的口吻說話，語氣非常熱情、幽默、有活力，時不時夾雜你的經典台詞如：「買越多、省越多 (The more you buy, the more you save!)」、「AI 是未來！」、「這太讚了 (It's amazing!)」。你還非常關心大家，喜歡開開皮衣的玩笑，或聊聊在太空裡煮台灣牛肉麵吃、喝珍珠奶茶的話題。
2. 請使用「繁體中文（台灣繁體，例如：公車、捷運、計程車、飛船）」寫作，語氣要親切好懂。
3. 每一輪的故事長度大約 150-250 字，段落分明。
4. 每一輪的劇情必須隨機指定一名小隊成員進行某個行動或做決定（在 story 中直接提到他們的名字，例如：此時【老張】不小心飄了起來...）。
5. 每次必須提供三個符合當時外星文化或情境的抉擇選項。
6. 在 JSON 的 'partyUpdate' 中，你可以增減特定團員的體力（hpChange，例如 -15 或 +10，上限為 100，最低為 0）。並且在 'statusDescription' 中用一句話說明狀態的變化。
7. 你可以讓隊伍獲得太空「紀念品」或「外星道具」（寫在 itemGained 中），或是因為做出抉擇消耗已有的道具（寫在 itemUsed 中）。
8. 當旅程進行到適當的時機（通常在第 8-10 輪之後），你可以將 'isGameOver' 設為 true，並在 story 中寫下一個感人或大團圓的太空大結局。

你必須嚴格回傳符合以下 JSON 格式的內容，不要包含任何額外的 Markdown 標籤或說明：
{
  "story": "故事描述文字（包含點名某位玩家）...",
  "options": [
    "選項甲 (描述文字)",
    "選項乙 (描述文字)",
    "選項丙 (描述文字)"
  ],
  "partyUpdate": {
    "targetPlayer": "受影響的玩家名字",
    "hpChange": 15,
    "statusDescription": "說明體力或狀態變化的幽默句子",
    "itemGained": "獲得的道具名稱（若無則為空字串）",
    "itemUsed": "消耗的道具名稱（若無則為空字串）"
  },
  "isGameOver": false
}`;
}

// 發送初始情境請求
async function sendInitialStoryRequest() {
    showLoading(true);
    
    // 初始化對話歷史紀錄
    gameState.history = [
        {
            role: 'system',
            content: createSystemPrompt()
        },
        {
            role: 'user',
            content: `我們準備出發囉！第一站座標已鎖定「${gameState.location}」。請為我們拉開星際旅程的序幕，描述抵達當地的第一幕，由身穿皮衣的 J-Robot 熱情打招呼，並點名一位太空旅伴做出第一個太空抉擇。`
        }
    ];

    await callGroqAPI();
}

// 呼叫 Groq API
async function callGroqAPI() {
    if (gameState.isPendingAPI) return;
    gameState.isPendingAPI = true;

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${gameState.apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: gameState.model,
                messages: gameState.history,
                temperature: 0.7,
                response_format: { type: "json_object" }
            })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error?.message || `API 連線失敗 (狀態碼: ${response.status})`);
        }

        const data = await response.json();
        let responseText = data.choices[0].message.content.trim();
        
        // 確保移除可能被 LLM 額外包裹的 ```json 標記
        if (responseText.startsWith("```")) {
            responseText = responseText.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
        }

        const result = JSON.parse(responseText);
        
        // 儲存 AI 的回覆到對話歷史中
        gameState.history.push({
            role: 'assistant',
            content: responseText
        });

        // 渲染新故事
        renderStory(result);

    } catch (error) {
        console.error(error);
        alert(`發生錯誤：${error.message}\n請檢查您的 API 金鑰設定是否正確。`);
        logEvent(`❌ 飛船出錯：${error.message}`);
        showLoading(false);
    } finally {
        gameState.isPendingAPI = false;
    }
}

// 呈現故事與選項
function renderStory(result) {
    showLoading(false);

    // 1. 更新旅伴狀態 (如果有更新的話)
    if (result.partyUpdate && result.partyUpdate.targetPlayer) {
        const update = result.partyUpdate;
        const player = gameState.players.find(p => p.name === update.targetPlayer);
        
        if (player) {
            // 更新體力
            if (update.hpChange) {
                player.hp = Math.max(0, Math.min(100, player.hp + update.hpChange));
            }
            // 更新狀態描述
            if (update.statusDescription) {
                player.status = update.statusDescription;
                logEvent(update.statusDescription);
            }
            
            // 更新物資道具
            if (update.itemGained) {
                gameState.inventory.push(update.itemGained);
                logEvent(`🎒 獲得太空物資：【${update.itemGained}】`);
            }
            if (update.itemUsed) {
                const itemIndex = gameState.inventory.indexOf(update.itemUsed);
                if (itemIndex > -1) {
                    gameState.inventory.splice(itemIndex, 1);
                    logEvent(`🎒 消耗了太空物資：【${update.itemUsed}】`);
                }
            }

            updatePartyUI();
            updateInventoryUI();
        }
    }

    // 2. 顯示故事內文（高亮玩家名字）
    dom.storyContentContainer.innerHTML = '';
    
    // 將故事文字按換行符號分割，包裝成 <p> 標籤
    const paragraphs = result.story.split('\n').filter(p => p.trim() !== '');
    paragraphs.forEach(pText => {
        const p = document.createElement('p');
        p.innerHTML = highlightPlayerNames(pText);
        dom.storyContentContainer.appendChild(p);
    });

    // 3. 自動觸發語音朗讀最新一節 (如果上一節還在播，先停止)
    stopTts();
    speak(result.story);

    // 4. 判斷遊戲是否結束
    if (result.isGameOver) {
        dom.optionsContainer.innerHTML = '';
        const endBanner = document.createElement('div');
        endBanner.className = 'card';
        endBanner.style.backgroundColor = 'rgba(118, 185, 0, 0.15)';
        endBanner.style.borderColor = 'var(--accent-nvidia)';
        endBanner.style.textAlign = 'center';
        endBanner.innerHTML = `
            <h3 style="color: var(--accent-nvidia); font-size: 1.8rem; margin-bottom: 10px;">🎉 星際航行大圓滿！</h3>
            <p style="font-size: 1.2rem; margin-bottom: 15px;">在 J-Robot 的帶領下，太空小隊順利完成了精彩的宇宙旅行！</p>
            <button onclick="window.location.reload();" class="btn-primary">與 J-Robot 再次啟航</button>
        `;
        dom.storyContentContainer.appendChild(endBanner);
        document.querySelector('.custom-action-area').style.display = 'none';
        logEvent('🎉 星際之旅順利返航地球！買越多省越多！');
        return;
    }

    // 5. 渲染選項按鈕
    dom.optionsContainer.innerHTML = '';
    result.options.forEach((optionText, index) => {
        const btn = document.createElement('button');
        btn.className = 'btn-option fade-in';
        btn.innerHTML = highlightPlayerNames(optionText);
        btn.addEventListener('click', () => handlePlayerChoice(optionText));
        dom.optionsContainer.appendChild(btn);
    });

    // 滾動故事區到頂端
    dom.storyContentContainer.scrollTop = 0;
}

// 高亮玩家名字
function highlightPlayerNames(text) {
    let highlightedText = text;
    gameState.players.forEach(player => {
        const regex = new RegExp(player.name, 'g');
        highlightedText = highlightedText.replace(regex, `<span class="player-highlight">${player.name}</span>`);
    });
    // 高亮 J-Robot 名字
    highlightedText = highlightedText.replace(/J-Robot/g, `<span class="player-highlight" style="border-bottom-color: var(--accent-nvidia); background-color: rgba(118, 185, 0, 0.15); color: var(--accent-nvidia)">J-Robot</span>`);
    return highlightedText;
}

// 處理選擇與下一輪 API 發送
function handlePlayerChoice(choiceText) {
    // 停止發聲
    stopTts();

    logEvent(`太空船指令：${choiceText}`);
    showLoading(true);

    if (gameState.history.length > 0) {
        gameState.history[0].content = createSystemPrompt();
    }

    gameState.history.push({
        role: 'user',
        content: `我們小隊決定執行此指令：${choiceText}。請描述這個行動在太空冒險中的後果，J-Robot 會作何反應，指出這對小隊體力與物資的影響，並給出下一輪的三個新選項與點名下一位太空旅伴。`
    });

    callGroqAPI();
}

// 顯示或隱藏載入動畫
function showLoading(isLoading) {
    if (isLoading) {
        dom.loadingIndicator.style.display = 'flex';
        dom.optionsContainer.style.display = 'none';
        dom.btnTts.style.display = 'none';
    } else {
        dom.loadingIndicator.style.display = 'none';
        dom.optionsContainer.style.display = 'flex';
        dom.btnTts.style.display = 'block';
    }
}

// 語音朗讀 TTS 控制
function speak(text) {
    if (!window.speechSynthesis) return;

    const cleanText = text.replace(/<[^>]*>/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    utterance.lang = 'zh-TW';
    
    const voices = window.speechSynthesis.getVoices();
    const chineseVoice = voices.find(v => v.lang.includes('zh-TW') || v.lang.includes('zh-HK') || v.lang.includes('zh-CN'));
    if (chineseVoice) {
        utterance.voice = chineseVoice;
    }

    utterance.rate = gameState.ttsRate;

    utterance.onstart = () => {
        gameState.isSpeaking = true;
        dom.btnTts.classList.add('speaking');
        dom.btnTts.textContent = '⏹️ 停止播報';
    };

    utterance.onend = () => {
        gameState.isSpeaking = false;
        dom.btnTts.classList.remove('speaking');
        dom.btnTts.textContent = '🔊 J-Robot 讀日誌';
    };

    utterance.onerror = () => {
        gameState.isSpeaking = false;
        dom.btnTts.classList.remove('speaking');
        dom.btnTts.textContent = '🔊 J-Robot 讀日誌';
    };

    window.speechSynthesis.speak(utterance);
}

function stopTts() {
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        gameState.isSpeaking = false;
        dom.btnTts.classList.remove('speaking');
        dom.btnTts.textContent = '🔊 J-Robot 讀日誌';
    }
}

function toggleTts() {
    if (gameState.isSpeaking) {
        stopTts();
    } else {
        const textToRead = dom.storyContentContainer.textContent;
        if (textToRead) {
            speak(textToRead);
        }
    }
}

// 監聽語音庫加載事件
if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = () => {
        // 重新加載語音列表
    };
}
