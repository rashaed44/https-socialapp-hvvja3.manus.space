// الاتصال بالسوكيت
const socket = io();

// عناصر DOM
const loginScreen = document.getElementById('loginScreen');
const chatContainer = document.getElementById('chatContainer');
const loginBtn = document.getElementById('loginBtn');
const userNameInput = document.getElementById('username');
const userAvatarInput = document.getElementById('avatar');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const connectionStatus = document.getElementById('connectionStatus');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const mediaBtn = document.getElementById('mediaBtn');
const mediaModal = document.getElementById('mediaModal');
const closeMediaModal = document.getElementById('closeMediaModal');
const imageOption = document.getElementById('imageOption');
const audioOption = document.getElementById('audioOption');
const menuBtn = document.getElementById('menuBtn');
const refreshBtn = document.getElementById('refreshBtn');
const sidebar = document.querySelector('.sidebar');
const typingIndicator = document.getElementById('typingIndicator');
const imageInput = document.getElementById('imageInput');
const usersList = document.getElementById('usersList');
const usersCount = document.getElementById('usersCount');

// بيانات التطبيق
let currentUser = null;
let isRecording = false;
let mediaRecorder;
let audioChunks = [];
let typingTimer = null;

// أحداث السوكيت
socket.on('connect', () => {
    console.log('متصل بالخادم');
    updateConnectionStatus('connected', 'متصل');
});

socket.on('disconnect', () => {
    console.log('انقطع الاتصال بالخادم');
    updateConnectionStatus('disconnected', 'غير متصل');
});

socket.on('connect_error', () => {
    console.log('خطأ في الاتصال بالخادم');
    updateConnectionStatus('connecting', 'جاري إعادة الاتصال...');
});

// استقبال رسائل جديدة
socket.on('new-message', (message) => {
    displayMessage(message);
});

// استقبال سجل الرسائل
socket.on('messages-history', (messages) => {
    messagesContainer.innerHTML = '';
    messages.forEach(message => displayMessage(message));
});

// تحديث قائمة المستخدمين
socket.on('users-updated', (users) => {
    updateUsersList(users);
});

// مؤشر الكتابة
socket.on('user-typing', (userName) => {
    if (userName) {
        typingIndicator.textContent = `${userName} يكتب...`;
    } else {
        typingIndicator.textContent = '';
    }
});

// تسجيل الدخول
loginBtn.addEventListener('click', function() {
    const name = userNameInput.value.trim();
    const avatar = userAvatarInput.value.trim();
    
    if (name && avatar) {
        currentUser = {
            name: name,
            avatar: avatar.charAt(0)
        };
        
        userName.textContent = name;
        userAvatar.textContent = avatar.charAt(0);
        
        loginScreen.classList.add('hidden');
        chatContainer.style.display = 'flex';
        
        // الانضمام للدردشة
        socket.emit('user-joined', currentUser);
    } else {
        alert('يرجى إدخال اسم المستخدم واختيار رمز!');
    }
});

// إرسال رسالة نصية
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

function sendMessage() {
    const content = messageInput.value.trim();
    if (content && currentUser) {
        const messageData = {
            content: content,
            type: 'text'
        };
        
        socket.emit('send-message', messageData);
        messageInput.value = '';
        stopTyping();
    }
}

// مؤشر الكتابة
messageInput.addEventListener('input', function() {
    if (messageInput.value.trim() !== '') {
        startTyping();
    } else {
        stopTyping();
    }
});

function startTyping() {
    socket.emit('typing-start');
    
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
        stopTyping();
    }, 2000);
}

function stopTyping() {
    socket.emit('typing-stop');
}

// فتح نافذة الوسائط
mediaBtn.addEventListener('click', function() {
    mediaModal.classList.add('active');
});

// إغلاق نافذة الوسائط
closeMediaModal.addEventListener('click', function() {
    mediaModal.classList.remove('active');
});

// إرسال صورة
imageOption.addEventListener('click', function() {
    imageInput.click();
    mediaModal.classList.remove('active');
});

imageInput.addEventListener('change', function(e) {
    if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        
        reader.onload = function(event) {
            const messageData = {
                content: 'صورة',
                type: 'media',
                mediaType: 'image',
                mediaUrl: event.target.result
            };
            
            socket.emit('send-message', messageData);
        };
        
        reader.readAsDataURL(file);
    }
});

// تسجيل صوت
audioOption.addEventListener('click', function() {
    if (!isRecording) {
        startRecording();
    } else {
        stopRecording();
    }
});

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        
        mediaRecorder.ondataavailable = event => {
            audioChunks.push(event.data);
        };
        
        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
            const audioUrl = URL.createObjectURL(audioBlob);
            
            // إرسال الرسالة الصوتية
            socket.emit('audio-message', { audioUrl: audioUrl });
            
            // إيقاف الميكروفون
            stream.getTracks().forEach(track => track.stop());
        };
        
        mediaRecorder.start();
        isRecording = true;
        
        // تغيير واجهة التسجيل
        audioOption.innerHTML = `
            <div class="media-icon" style="background-color: var(--danger-color);">
                <i class="fas fa-stop"></i>
            </div>
            <div class="media-text">
                <h4>إيقاف التسجيل</h4>
                <p>انقر لإيقاف التسجيل</p>
            </div>
        `;
        
    } catch (error) {
        console.error('خطأ في الوصول للميكروفون:', error);
        alert('تعذر الوصول إلى الميكروفون. يرجى التحقق من الأذونات.');
    }
}

function stopRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        isRecording = false;
        
        // إعادة واجهة التسجيل
        audioOption.innerHTML = `
            <div class="media-icon">
                <i class="fas fa-microphone"></i>
            </div>
            <div class="media-text">
                <h4>تسجيل صوت</h4>
                <p>تسجيل وإرسال رسالة صوتية</p>
            </div>
        `;
        
        mediaModal.classList.remove('active');
    }
}

// عرض الرسالة
function displayMessage(message) {
    const messageDiv = document.createElement('div');
    
    let messageClass = 'message ';
    if (message.type === 'system') {
        messageClass += 'system';
    } else if (message.sender && message.sender.id === socket.id) {
        messageClass += 'sent';
    } else {
        messageClass += 'received';
    }
    
    messageDiv.className = messageClass;
    
    let mediaHtml = '';
    if (message.mediaType === 'image') {
        mediaHtml = `<img src="${message.mediaUrl}" alt="صورة مرسلة">`;
    } else if (message.mediaType === 'audio') {
        mediaHtml = `
            <div class="audio-message">
                <audio controls>
                    <source src="${message.mediaUrl}" type="audio/wav">
                    متصفحك لا يدعم تشغيل الصوت.
                </audio>
            </div>
        `;
    }
    
    const time = new Date(message.timestamp).toLocaleTimeString('ar-EG', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    let senderHtml = '';
    if (message.sender && messageClass.includes('received')) {
        senderHtml = `<div class="message-sender">${message.sender.name}</div>`;
    }
    
    messageDiv.innerHTML = `
        ${senderHtml}
        <div class="message-content">
            ${message.content}
            ${mediaHtml}
        </div>
        <div class="message-time">${time}</div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// تحديث قائمة المستخدمين
function updateUsersList(users) {
    usersList.innerHTML = '';
    usersCount.textContent = users.length;
    
    users.forEach(user => {
        const userDiv = document.createElement('div');
        userDiv.className = 'user-item';
        
        userDiv.innerHTML = `
            <div class="user-item-avatar">${user.avatar}</div>
            <div class="user-item-name">${user.name}</div>
            <div class="user-status"></div>
        `;
        
        usersList.appendChild(userDiv);
    });
}

// تحديث حالة الاتصال
function updateConnectionStatus(status, text) {
    connectionStatus.textContent = text;
    connectionStatus.className = `connection-status ${status}`;
}

// تبديل القائمة في الشاشات الصغيرة
menuBtn.addEventListener('click', function() {
    sidebar.classList.toggle('active');
});

// تحديث الصفحة
refreshBtn.addEventListener('click', function() {
    location.reload();
});

// السماح بإرسال الرسالة بالضغط على Enter
messageInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});