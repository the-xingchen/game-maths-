const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/games', express.static('games'));

// 确保必要的目录存在
const dataDir = path.join(__dirname, 'data');
const gamesDir = path.join(__dirname, 'games');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(gamesDir)) fs.mkdirSync(gamesDir, { recursive: true });

// 数据文件路径
const gamesDataFile = path.join(dataDir, 'games.json');

// 初始化游戏数据
function initGamesData() {
    if (!fs.existsSync(gamesDataFile)) {
        fs.writeFileSync(gamesDataFile, JSON.stringify([], null, 2));
    }
}

// 读取游戏数据
function readGamesData() {
    initGamesData();
    const data = fs.readFileSync(gamesDataFile, 'utf8');
    return JSON.parse(data);
}

// 保存游戏数据
function saveGamesData(games) {
    fs.writeFileSync(gamesDataFile, JSON.stringify(games, null, 2));
}

// 配置文件上传
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, gamesDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, uniqueSuffix + ext);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.html', '.htm'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('只支持HTML文件'));
        }
    }
});

// API路由

// 获取所有游戏
app.get('/api/games', (req, res) => {
    const games = readGamesData();
    res.json(games);
});

// 按分类获取游戏
app.get('/api/games/category/:category', (req, res) => {
    const games = readGamesData();
    const filtered = games.filter(g => g.category === req.params.category);
    res.json(filtered);
});

// 搜索游戏
app.get('/api/games/search', (req, res) => {
    const { q } = req.query;
    if (!q) {
        return res.json([]);
    }
    const games = readGamesData();
    const filtered = games.filter(g => 
        g.name.toLowerCase().includes(q.toLowerCase())
    );
    res.json(filtered);
});

// 上传游戏文件
app.post('/api/games/upload', upload.single('gameFile'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '请上传文件' });
    }
    
    const { name, category } = req.body;
    if (!name || !category) {
        // 删除已上传的文件
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: '请填写游戏名称和分类' });
    }

    const games = readGamesData();
    const newGame = {
        id: Date.now().toString(),
        name: name,
        category: category,
        type: 'file',
        url: `/games/${req.file.filename}`,
        createdAt: new Date().toISOString()
    };
    
    games.push(newGame);
    saveGamesData(games);
    
    res.json(newGame);
});

// 添加游戏链接
app.post('/api/games/link', (req, res) => {
    const { name, category, url } = req.body;
    
    if (!name || !category || !url) {
        return res.status(400).json({ error: '请填写完整信息' });
    }

    // 验证URL格式
    try {
        new URL(url);
    } catch (e) {
        return res.status(400).json({ error: '请输入有效的URL地址' });
    }

    const games = readGamesData();
    const newGame = {
        id: Date.now().toString(),
        name: name,
        category: category,
        type: 'link',
        url: url,
        createdAt: new Date().toISOString()
    };
    
    games.push(newGame);
    saveGamesData(games);
    
    res.json(newGame);
});

// 删除游戏
app.delete('/api/games/:id', (req, res) => {
    const games = readGamesData();
    const index = games.findIndex(g => g.id === req.params.id);
    
    if (index === -1) {
        return res.status(404).json({ error: '游戏不存在' });
    }

    const game = games[index];
    
    // 如果是文件类型，删除文件
    if (game.type === 'file') {
        const filePath = path.join(__dirname, game.url);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
    
    games.splice(index, 1);
    saveGamesData(games);
    
    res.json({ message: '删除成功' });
});

// 启动服务器
// 获取端口，优先使用环境变量（云平台会自动提供），如果没有则用 3000
const port = process.env.PORT || 3000;

// 启动服务
// 注意：必须绑定 '0.0.0.0'，不能是 '127.0.0.1' 或 'localhost'
app.listen(port, '0.0.0.0', () => {
    console.log(`游戏服务已启动，端口：${port}`);
});