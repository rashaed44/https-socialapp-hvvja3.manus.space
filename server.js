import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const io = new Server(server);

// خدمة الملفات الثابتة
app.use(express.static(path.join(__dirname, 'public')));

// تخزين المستخدمين والرسائل
const users = new Map();
const messages = [];

io.on('connection', (socket) => {
    console.log('مستخدم متصل: ' + socket.id);

    // انضمام المستخدم للدردشة
    socket.on('user-joined', (userData) => {
        users.set(socket.id, {
            id: socket.id,
            name: userData.name,
            avatar: userData.avatar
        });

        // إرسال رسالة ترحيب
        const welcomeMessage = {
            id: Date.now(),
            content: `${userData.name} انضم إلى الدردشة`,
            type: 'system',
            timestamp: new Date().toISOString()
        };

        messages.push(welcomeMessage);
        io.emit('new-message', welcomeMessage);
        
        // إرسال قائمة المستخدمين المحدثة
        io.emit('users-updated', Array.from(users.values()));
    });

    // استقبال رسالة جديدة
    socket.on('send-message', (messageData) => {
        const user = users.get(socket.id);
        if (!user) return;

        const message = {
            id: Date.now(),
            content: messageData.content,
            type: 'text',
            mediaType: messageData.mediaType,
            mediaUrl: messageData.mediaUrl,
            sender: {
                id: user.id,
                name: user.name,
                avatar: user.avatar
            },
            timestamp: new Date().toISOString()
        };

        messages.push(message);
        io.emit('new-message', message);
    });

    // مؤشر الكتابة
    socket.on('typing-start', () => {
        const user = users.get(socket.id);
        if (user) {
            socket.broadcast.emit('user-typing', user.name);
        }
    });

    socket.on('typing-stop', () => {
        socket.broadcast.emit('user-typing', null);
    });

    // تسجيل الصوت
    socket.on('audio-message', (audioData) => {
        const user = users.get(socket.id);
        if (!user) return;

        const message = {
            id: Date.now(),
            content: 'رسالة صوتية',
            type: 'media',
            mediaType: 'audio',
            mediaUrl: audioData.audioUrl,
            sender: {
                id: user.id,
                name: user.name,
                avatar: user.avatar
            },
            timestamp: new Date().toISOString()
        };

        messages.push(message);
        io.emit('new-message', message);
    });

    // انقطاع الاتصال
    socket.on('disconnect', () => {
        const user = users.get(socket.id);
        if (user) {
            users.delete(socket.id);
            
            const leaveMessage = {
                id: Date.now(),
                content: `${user.name} غادر الدردشة`,
                type: 'system',
                timestamp: new Date().toISOString()
            };

            messages.push(leaveMessage);
            io.emit('new-message', leaveMessage);
            io.emit('users-updated', Array.from(users.values()));
        }
        
        console.log('مستخدم انقطع: ' + socket.id);
    });

    // إرسال سجل الرسائل عند الاتصال
    socket.emit('messages-history', messages.slice(-50));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ الخادم يعمل على http://localhost:${PORT}`);
});