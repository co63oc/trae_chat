let currentUser = null;
let ws = null;

const emojis = [
    '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂',
    '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛',
    '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨',
    '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔',
    '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵',
    '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕',
    '😟', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧',
    '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓',
    '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀',
    '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖', '😺',
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💔', '❣️',
    '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '🔥', '✨',
    '🌟', '⭐', '🌈', '☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️',
    '⛈️', '🌩️', '🌨️', '❄️', '☃️', '⛄', '🌬️', '💨', '🌪️', '🌫️',
    '🎉', '🎊', '🎈', '🎁', '🎀', '🎂', '🍰', '🍫', '🍭', '🍬',
    '🍪', '🍩', '🍕', '🍔', '🍟', '🌭', '🍿', '🍦', '🍧', '🍨',
    '🎮', '🎯', '🎲', '🎸', '🎹', '🎺', '🎻', '🎬', '🎤', '🎧',
    '👍', '👎', '👏', '🙌', '🤝', '✊', '💪', '🤞', '✌️', '🤟',
    '🤘', '👌', '🤏', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚',
    '🖐️', '🖖', '👋', '🖤', '💅', '🤳', '💃', '🕺', '👯', '🧘'
];

const giftIcons = {
    'clap': '👏',
    'flower': '💐',
    'balloon': '🎈',
    'like': '👍',
    'cake': '🎂'
};

const giftNames = {
    'clap': '鼓掌',
    'flower': '鲜花',
    'balloon': '气球',
    'like': '点赞',
    'cake': '蛋糕'
};

document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    initEmojiPicker();
});

function initEventListeners() {
    document.getElementById('login-btn').addEventListener('click', handleLogin);
    document.getElementById('username-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });

    document.getElementById('send-btn').addEventListener('click', sendMessage);
    document.getElementById('message-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    document.getElementById('emoji-btn').addEventListener('click', toggleEmojiPicker);
    document.getElementById('gift-btn').addEventListener('click', toggleGiftPicker);
    document.getElementById('file-input').addEventListener('change', handleFileUpload);

    document.querySelectorAll('.gift-item').forEach(item => {
        item.addEventListener('click', () => sendGift(item.dataset.gift));
    });

    document.addEventListener('click', (e) => {
        const emojiBtn = document.getElementById('emoji-btn');
        const emojiPicker = document.getElementById('emoji-picker');
        const giftBtn = document.getElementById('gift-btn');
        const giftPicker = document.getElementById('gift-picker');

        if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
            emojiPicker.classList.remove('show');
        }
        if (!giftPicker.contains(e.target) && e.target !== giftBtn) {
            giftPicker.classList.remove('show');
        }
    });
}

function initEmojiPicker() {
    const emojiPicker = document.getElementById('emoji-picker');
    emojis.forEach(emoji => {
        const span = document.createElement('span');
        span.className = 'emoji-item';
        span.textContent = emoji;
        span.addEventListener('click', () => {
            document.getElementById('message-input').value += emoji;
            document.getElementById('message-input').focus();
        });
        emojiPicker.appendChild(span);
    });
}

async function handleLogin() {
    const username = document.getElementById('username-input').value.trim();
    if (!username) {
        alert('请输入昵称');
        return;
    }

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        const data = await response.json();
        currentUser = data;
        
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('chat-screen').classList.remove('hidden');
        document.getElementById('current-user').textContent = `当前用户: ${currentUser.username}`;
        
        await loadHistory();
        await loadUsers();
        connectWebSocket();
    } catch (error) {
        console.error('登录失败:', error);
        alert('登录失败，请重试');
    }
}

function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${currentUser.user_id}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('WebSocket连接成功');
    };
    
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleMessage(message);
    };
    
    ws.onclose = () => {
        console.log('WebSocket连接关闭，尝试重连...');
        setTimeout(connectWebSocket, 3000);
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket错误:', error);
    };
}

function handleMessage(message) {
    if (message.type === 'system') {
        addSystemMessage(message.message);
        if (message.users) {
            updateUserList(message.users);
        }
    } else if (message.type === 'gift') {
        showGiftAnimation(message.gift, message.username);
    } else {
        addMessage(message);
    }
}

async function loadHistory() {
    try {
        const response = await fetch('/api/messages');
        const messages = await response.json();
        messages.forEach(msg => addMessage(msg));
    } catch (error) {
        console.error('加载历史消息失败:', error);
    }
}

async function loadUsers() {
    try {
        const response = await fetch('/api/users');
        const users = await response.json();
        updateUserList(users);
    } catch (error) {
        console.error('加载用户列表失败:', error);
    }
}

function updateUserList(users) {
    const userList = document.getElementById('user-list');
    userList.innerHTML = '';
    
    users.forEach(user => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span class="status-dot ${user.status}"></span>
            <span>${user.username}</span>
        `;
        userList.appendChild(li);
    });
}

function addMessage(message) {
    const container = document.getElementById('messages-container');
    const div = document.createElement('div');
    div.className = `message ${message.username === currentUser.username ? 'self' : ''}`;
    
    const time = new Date(message.timestamp).toLocaleString('zh-CN');
    const msgType = message.msg_type || message.type;
    
    let contentHtml = '';
    if (msgType === 'image') {
        contentHtml = `<img src="${message.content}" alt="图片" onclick="window.open('${message.content}')">`;
    } else if (msgType === 'file') {
        const fileName = message.content.split('|')[0];
        const fileUrl = message.content.split('|')[1];
        contentHtml = `<a href="${fileUrl}" target="_blank">📁 ${fileName}</a>`;
    } else {
        contentHtml = escapeHtml(message.content);
    }
    
    div.innerHTML = `
        <div class="message-header">${message.username} · ${time}</div>
        <div class="message-content">${contentHtml}</div>
    `;
    
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function addSystemMessage(text) {
    const container = document.getElementById('messages-container');
    const div = document.createElement('div');
    div.className = 'message system';
    
    const time = new Date().toLocaleString('zh-CN');
    div.innerHTML = `
        <div class="message-header">${time}</div>
        <div class="message-content">${escapeHtml(text)}</div>
    `;
    
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function sendMessage() {
    const input = document.getElementById('message-input');
    const content = input.value.trim();
    
    if (!content || !ws || ws.readyState !== WebSocket.OPEN) return;
    
    ws.send(JSON.stringify({
        type: 'text',
        content: content
    }));
    
    input.value = '';
}

async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        
        let msgType = 'file';
        let content = `${data.filename}|${data.file_url}`;
        
        if (file.type.startsWith('image/')) {
            msgType = 'image';
            content = data.file_url;
        }
        
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                type: msgType,
                content: content
            }));
        }
    } catch (error) {
        console.error('文件上传失败:', error);
        alert('文件上传失败');
    }
    
    event.target.value = '';
}

function sendGift(giftType) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        alert('未连接到服务器');
        return;
    }
    
    ws.send(JSON.stringify({
        type: 'gift',
        gift: giftType
    }));
    
    document.getElementById('gift-picker').classList.remove('show');
}

function showGiftAnimation(giftType, username) {
    const animationDiv = document.getElementById('gift-animation');
    const giftBig = document.getElementById('gift-big');
    const giftFrom = document.getElementById('gift-from');
    
    giftBig.textContent = giftIcons[giftType] || '🎁';
    giftFrom.textContent = `${username} 送出了${giftNames[giftType] || '礼物'}`;
    
    animationDiv.classList.remove('hidden');
    
    setTimeout(() => {
        animationDiv.classList.add('hidden');
    }, 3000);
}

function toggleEmojiPicker() {
    const emojiPicker = document.getElementById('emoji-picker');
    const giftPicker = document.getElementById('gift-picker');
    giftPicker.classList.remove('show');
    emojiPicker.classList.toggle('show');
}

function toggleGiftPicker() {
    const emojiPicker = document.getElementById('emoji-picker');
    const giftPicker = document.getElementById('gift-picker');
    emojiPicker.classList.remove('show');
    giftPicker.classList.toggle('show');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
