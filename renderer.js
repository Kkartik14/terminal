const { Terminal } = require('xterm');
const { FitAddon } = require('xterm-addon-fit');
const { WebLinksAddon } = require('xterm-addon-web-links');
const { SearchAddon } = require('xterm-addon-search');
const pty = require('node-pty');
const os = require('os');
const path = require('path');
const { ipcRenderer } = require('electron');
const axios = require('axios');
const WebSocket = require('ws');

// Add xterm CSS
require('xterm/css/xterm.css');

// Global state
let terminals = [];
let currentTerminal = null;
let terminalTabs = [];
let currentTabId = 1;
let aiPanelVisible = false;
let financePanelVisible = false;
let aiMessages = [];
let marketData = [];
let wsConnection = null;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    initializeApp().catch(error => {
        console.error('Failed to initialize application:', error);
        showError('Failed to initialize AIxFinance Terminal. Please check the console for details.');
    });
});

async function initializeApp() {
    console.log('Initializing AIxFinance Terminal...');

    try {
        // Check if we're in Electron
        if (typeof require === 'undefined') {
            throw new Error('This application must be run in Electron');
        }

        // Initialize terminal
        await initializeTerminal();

        // Setup event listeners
        setupEventListeners();

        // Initialize AI
        await initializeAI();

        // Initialize finance data
        await initializeFinance();

        // Setup WebSocket for real-time updates
        setupWebSocket();

        // Load settings
        loadSettings();

        updateStatusBar();

        console.log('AIxFinance Terminal initialized successfully!');
    } catch (error) {
        console.error('Initialization error:', error);
        throw error;
    }
}

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #ff4757;
        color: white;
        padding: 15px;
        border-radius: 5px;
        z-index: 10000;
        max-width: 300px;
        font-family: monospace;
    `;
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);

    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

async function initializeTerminal() {
    try {
        const terminalContainer = document.getElementById('terminal');

        if (!terminalContainer) {
            throw new Error('Terminal container not found');
        }

        // Create new terminal instance
        const terminal = new Terminal({
            fontSize: 14,
            fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Roboto Mono", "Consolas", monospace',
            cursorBlink: true,
            cursorStyle: 'bar',
            scrollback: 10000,
            tabStopWidth: 4,
            theme: {
                background: '#0a0a0a',
                foreground: '#e0e0e0',
                cursor: '#00b4d8',
                cursorAccent: '#0a0a0a',
                selection: '#333333',
                black: '#0a0a0a',
                red: '#ff4757',
                green: '#06ffa5',
                yellow: '#ff6b35',
                blue: '#00b4d8',
                magenta: '#8338ec',
                cyan: '#06ffa5',
                white: '#e0e0e0',
                brightBlack: '#666666',
                brightRed: '#ff6b6b',
                brightGreen: '#51cf66',
                brightYellow: '#ffd43b',
                brightBlue: '#339af0',
                brightMagenta: '#9775fa',
                brightCyan: '#62d4ff',
                brightWhite: '#ffffff'
            },
            allowTransparency: true,
            windowsMode: os.platform() === 'win32'
        });

        // Add addons
        const fitAddon = new FitAddon();
        const webLinksAddon = new WebLinksAddon();
        const searchAddon = new SearchAddon();

        terminal.loadAddon(fitAddon);
        terminal.loadAddon(webLinksAddon);
        terminal.loadAddon(searchAddon);

        // Open terminal
        terminal.open(terminalContainer);

        // Fit to container
        fitAddon.fit();

        // Get shell for current platform
        const shell = os.platform() === 'win32' ? 'powershell.exe' : os.platform() === 'darwin' ? 'zsh' : 'bash';
        const shellPath = os.platform() === 'win32' ? 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe' : undefined;

        // Spawn pty process
        const ptyProcess = pty.spawn(shell, [], {
            name: 'xterm-color',
            cwd: process.cwd(),
            env: {
                ...process.env,
                COLORTERM: 'truecolor',
                TERM: 'xterm-256color',
                PS1: '\\u@\\h:\\w\\$ ',  // Custom prompt: user@host:cwd$
                HOME: os.homedir(),
                USER: process.env.USER || 'user',
                SHELL: shell,
                PATH: process.env.PATH,
                LANG: process.env.LANG || 'en_US.UTF-8',
                LC_ALL: process.env.LC_ALL || 'en_US.UTF-8'
            },
            ...(shellPath && { executable: shellPath })
        });

        // Handle terminal input
        terminal.onData(data => {
            ptyProcess.write(data);
        });

        // Handle pty output
        ptyProcess.onData(data => {
            terminal.write(data);
        });

        // Add welcome message after a short delay
        setTimeout(() => {
            terminal.writeln('\r\n\x1b[1;36m=== AIxFinance Terminal v1.0.0 ===\x1b[0m');
            terminal.writeln('\x1b[1;32m✓ Terminal ready! You can run commands like:\x1b[0m');
            terminal.writeln('  • npm install <package>');
            terminal.writeln('  • cd <directory>');
            terminal.writeln('  • ls');
            terminal.writeln('  • pwd');
            terminal.writeln('  • git status');
            terminal.writeln('\x1b[1;32m✓ AI Assistant: Cmd/Ctrl + Shift + I\x1b[0m');
            terminal.writeln('\x1b[1;32m✓ Market Data: Cmd/Ctrl + Shift + F\x1b[0m');
            terminal.writeln('');
        }, 500);

        // Handle terminal resize
        const resizeObserver = new ResizeObserver(() => {
            fitAddon.fit();
            ptyProcess.resize(terminal.cols, terminal.rows);
        });

        resizeObserver.observe(terminalContainer);

        // Handle pty exit
        ptyProcess.onExit(({ exitCode }) => {
            terminal.writeln(`\r\nProcess exited with code ${exitCode}`);
        });

        // Store terminal instance
        const terminalData = {
            id: currentTabId,
            terminal: terminal,
            ptyProcess: ptyProcess,
            fitAddon: fitAddon,
            container: terminalContainer,
            cwd: process.cwd()
        };

        terminals.push(terminalData);
        currentTerminal = terminalData;
        terminalTabs.push({ id: currentTabId, name: `Terminal ${currentTabId}` });

        // Focus terminal
        terminal.focus();

        // Update UI
        updateTerminalTabs();
        updateStatusBar();

        return terminalData;
    } catch (error) {
        console.error('Failed to initialize terminal:', error);
        throw new Error(`Terminal initialization failed: ${error.message}`);
    }
}

function setupEventListeners() {
    // Sidebar actions
    document.querySelectorAll('.sidebar-item').forEach(item => {
        item.addEventListener('click', handleSidebarAction);
    });

    // Terminal actions
    document.getElementById('split-btn').addEventListener('click', () => {
        splitTerminal();
    });

    document.getElementById('clear-btn').addEventListener('click', () => {
        if (currentTerminal) {
            currentTerminal.terminal.clear();
        }
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
        togglePanel('settings');
    });

    // Tab close buttons
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('tab-close')) {
            const tabId = parseInt(e.target.dataset.tab);
            closeTab(tabId);
        }

        if (e.target.classList.contains('terminal-tab')) {
            const tabId = parseInt(e.target.dataset.tab);
            switchTab(tabId);
        }
    });

    // AI input
    const aiInput = document.getElementById('ai-input');
    aiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendAIMessage(aiInput.value.trim());
            aiInput.value = '';
        }
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Cmd/Ctrl + T - New tab
        if ((e.metaKey || e.ctrlKey) && e.key === 't') {
            e.preventDefault();
            createNewTab();
        }

        // Cmd/Ctrl + W - Close tab
        if ((e.metaKey || e.ctrlKey) && e.key === 'w') {
            e.preventDefault();
            if (terminalTabs.length > 1) {
                closeCurrentTab();
            }
        }

        // Cmd/Ctrl + K - Clear terminal
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
            e.preventDefault();
            if (currentTerminal) {
                currentTerminal.terminal.clear();
            }
        }

        // Cmd/Ctrl + Shift + I - AI chat
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'I') {
            e.preventDefault();
            togglePanel('ai');
        }
    });

    // Window resize
    window.addEventListener('resize', () => {
        terminals.forEach(term => {
            if (term.fitAddon) {
                term.fitAddon.fit();
                term.ptyProcess.resize(term.terminal.cols, term.terminal.rows);
            }
        });
    });
}

function handleSidebarAction(e) {
    const action = e.currentTarget.dataset.action;

    switch (action) {
        case 'new-terminal':
            createNewTab();
            break;
        case 'split-terminal':
            splitTerminal();
            break;
        case 'clear-terminal':
            if (currentTerminal) {
                currentTerminal.terminal.clear();
            }
            break;
        case 'ai-chat':
            togglePanel('ai');
            break;
        case 'code-assist':
            showCodeAssist();
            break;
        case 'explain-code':
            explainCurrentCode();
            break;
        case 'debug-help':
            showDebugHelp();
            break;
        case 'market-overview':
            togglePanel('finance');
            break;
        case 'portfolio':
            showPortfolio();
            break;
        case 'price-alerts':
            showPriceAlerts();
            break;
        case 'news-feed':
            showNewsFeed();
            break;
        case 'settings':
            showSettings();
            break;
        case 'themes':
            showThemes();
            break;
        case 'shortcuts':
            showShortcuts();
            break;
    }
}

function createNewTab() {
    currentTabId++;
    const terminalContainer = document.createElement('div');
    terminalContainer.className = 'terminal-wrapper';
    terminalContainer.style.display = 'none';
    terminalContainer.id = `terminal-${currentTabId}`;

    document.getElementById('terminal-wrapper').parentNode.appendChild(terminalContainer);

    // Create new terminal instance
    const terminal = new Terminal({
        fontSize: 14,
        fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Roboto Mono", "Consolas", monospace',
        cursorBlink: true,
        cursorStyle: 'bar',
        scrollback: 10000,
        tabStopWidth: 4,
        theme: {
            background: '#0a0a0a',
            foreground: '#e0e0e0',
            cursor: '#00b4d8',
            cursorAccent: '#0a0a0a',
            selection: '#333333',
            black: '#0a0a0a',
            red: '#ff4757',
            green: '#06ffa5',
            yellow: '#ff6b35',
            blue: '#00b4d8',
            magenta: '#8338ec',
            cyan: '#06ffa5',
            white: '#e0e0e0',
            brightBlack: '#666666',
            brightRed: '#ff6b6b',
            brightGreen: '#51cf66',
            brightYellow: '#ffd43b',
            brightBlue: '#339af0',
            brightMagenta: '#9775fa',
            brightCyan: '#62d4ff',
            brightWhite: '#ffffff'
        }
    });

    // Add addons
    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();
    const searchAddon = new SearchAddon();

    terminal.loadAddon(fitAddon);
    terminal.loadAddon(webLinksAddon);
    terminal.loadAddon(searchAddon);

    // Open terminal
    terminal.open(terminalContainer);

    // Fit to container
    fitAddon.fit();

    // Get shell
    const shell = os.platform() === 'win32' ? 'powershell.exe' : os.platform() === 'darwin' ? 'zsh' : 'bash';
    const shellPath = os.platform() === 'win32' ? 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe' : undefined;

    // Spawn pty process
    const ptyProcess = pty.spawn(shell, [], {
        name: 'xterm-color',
        cwd: process.cwd(),
        env: {
            ...process.env,
            COLORTERM: 'truecolor',
            TERM: 'xterm-256color',
            PS1: '\\u@\\h:\\w\\$ ',  // Custom prompt: user@host:cwd$
            HOME: os.homedir(),
            USER: process.env.USER || 'user',
            SHELL: shell,
            PATH: process.env.PATH,
            LANG: process.env.LANG || 'en_US.UTF-8',
            LC_ALL: process.env.LC_ALL || 'en_US.UTF-8'
        },
        ...(shellPath && { executable: shellPath })
    });

    // Handle terminal input
    terminal.onData(data => {
        ptyProcess.write(data);
    });

    // Handle pty output
    ptyProcess.onData(data => {
        terminal.write(data);
    });

    // Add welcome message for new tab after a short delay
    setTimeout(() => {
        terminal.writeln('\r\n\x1b[1;36m=== New Terminal Tab ===\x1b[0m');
        terminal.writeln('\x1b[1;32m✓ Terminal ready! Current directory:\x1b[0m ' + process.cwd());
        terminal.writeln('');
    }, 300);

    // Handle terminal resize
    const resizeObserver = new ResizeObserver(() => {
        fitAddon.fit();
        ptyProcess.resize(terminal.cols, terminal.rows);
    });

    resizeObserver.observe(terminalContainer);

    // Handle pty exit
    ptyProcess.onExit(({ exitCode }) => {
        terminal.writeln(`\r\nProcess exited with code ${exitCode}`);
    });

        // Store terminal instance
        const terminalData = {
            id: currentTabId,
            terminal: terminal,
            ptyProcess: ptyProcess,
            fitAddon: fitAddon,
            container: terminalContainer,
            cwd: process.cwd()
        };

        terminals.push(terminalData);
    terminalTabs.push({ id: currentTabId, name: `Terminal ${currentTabId}` });

    // Update UI
    updateTerminalTabs();

    // Switch to new tab
    switchTab(currentTabId);
}

function updateTerminalTabs() {
    const tabsContainer = document.querySelector('.terminal-tabs');
    tabsContainer.innerHTML = '';

    terminalTabs.forEach(tab => {
        const tabElement = document.createElement('div');
        tabElement.className = `terminal-tab ${tab.id === currentTerminal?.id ? 'active' : ''}`;
        tabElement.dataset.tab = tab.id;
        tabElement.innerHTML = `
            <span>${tab.name}</span>
            <div class="tab-close" data-tab="${tab.id}">×</div>
        `;
        tabsContainer.appendChild(tabElement);
    });
}

function switchTab(tabId) {
    // Hide all terminals
    terminals.forEach(term => {
        term.container.style.display = 'none';
    });

    // Show selected terminal
    const terminal = terminals.find(t => t.id === tabId);
    if (terminal) {
        terminal.container.style.display = 'block';
        currentTerminal = terminal;
        terminal.terminal.focus();

        // Update active tab
        document.querySelectorAll('.terminal-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');

        // Update status bar
        updateStatusBar();
    }
}

function closeTab(tabId) {
    if (terminalTabs.length <= 1) return; // Keep at least one tab

    // Find terminal
    const terminalIndex = terminals.findIndex(t => t.id === tabId);
    if (terminalIndex === -1) return;

    // Kill pty process
    terminals[terminalIndex].ptyProcess.kill();

    // Remove from arrays
    terminals.splice(terminalIndex, 1);
    terminalTabs = terminalTabs.filter(t => t.id !== tabId);

    // Remove DOM element
    const container = document.getElementById(`terminal-${tabId}`);
    if (container) {
        container.remove();
    }

    // Switch to another tab if closing current
    if (currentTerminal && currentTerminal.id === tabId) {
        const remainingTab = terminals[0];
        if (remainingTab) {
            switchTab(remainingTab.id);
        }
    }

    // Update UI
    updateTerminalTabs();
}

function closeCurrentTab() {
    if (currentTerminal) {
        closeTab(currentTerminal.id);
    }
}

function splitTerminal() {
    // For now, just create a new tab
    // TODO: Implement actual split view
    createNewTab();
}

function togglePanel(panel) {
    const aiPanel = document.getElementById('ai-panel');
    const financePanel = document.getElementById('finance-panel');

    if (panel === 'ai') {
        if (aiPanelVisible) {
            aiPanel.style.display = 'none';
            aiPanelVisible = false;
        } else {
            aiPanel.style.display = 'flex';
            financePanel.style.display = 'none';
            aiPanelVisible = true;
            financePanelVisible = false;
        }
    } else if (panel === 'finance') {
        if (financePanelVisible) {
            financePanel.style.display = 'none';
            financePanelVisible = false;
        } else {
            financePanel.style.display = 'flex';
            aiPanel.style.display = 'none';
            financePanelVisible = true;
            aiPanelVisible = false;
        }
    }
}

async function initializeAI() {
    try {
        // Initialize OpenAI
        console.log('AI system initialized');
        addAIMessage('assistant', 'AI Assistant ready! I can help with coding, debugging, and financial analysis.');
    } catch (error) {
        console.error('Failed to initialize AI:', error);
        addAIMessage('assistant', 'AI Assistant: Connection failed. Please check your API key in settings.');
    }
}

async function sendAIMessage(message) {
    if (!message.trim()) return;

    // Add user message
    addAIMessage('user', message);

    // Show typing indicator
    addAIMessage('assistant', '<div class="loading"></div> Thinking...');

    try {
        // Simple AI response for demo
        // In production, this would call OpenAI API
        setTimeout(() => {
            const lastMessage = document.querySelector('.ai-messages .ai-message:last-child');
            if (lastMessage) {
                lastMessage.remove();
            }

            let response = '';
            if (message.toLowerCase().includes('code') || message.toLowerCase().includes('programming')) {
                response = 'I can help you with coding! I understand multiple programming languages including JavaScript, Python, Java, C++, and more. What specific coding task are you working on?';
            } else if (message.toLowerCase().includes('finance') || message.toLowerCase().includes('trading') || message.toLowerCase().includes('stock')) {
                response = 'I can assist with financial analysis, trading strategies, and market insights. I have access to real-time market data and can help with portfolio optimization, risk assessment, and trading algorithms.';
            } else if (message.toLowerCase().includes('debug') || message.toLowerCase().includes('error')) {
                response = 'I can help debug your code! Please share the error message or problematic code, and I\'ll help identify and fix the issue.';
            } else {
                response = 'I\'m here to help with coding, finance, and technology! Feel free to ask me about programming concepts, financial markets, trading strategies, or anything tech-related.';
            }

            addAIMessage('assistant', response);
        }, 1500);

    } catch (error) {
        console.error('AI request failed:', error);
        const lastMessage = document.querySelector('.ai-messages .ai-message:last-child');
        if (lastMessage) {
            lastMessage.remove();
        }
        addAIMessage('assistant', 'Sorry, I encountered an error. Please try again.');
    }
}

function addAIMessage(sender, message) {
    const messagesContainer = document.getElementById('ai-messages');
    const messageElement = document.createElement('div');
    messageElement.className = `ai-message ${sender}`;

    if (sender === 'user') {
        messageElement.innerHTML = `<strong>You:</strong> ${message}`;
    } else {
        messageElement.innerHTML = `<strong>AI:</strong> ${message}`;
    }

    messagesContainer.appendChild(messageElement);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function initializeFinance() {
    // Mock financial data
    marketData = [
        { symbol: 'SPY', price: '445.23', change: '+1.23', changePercent: '+0.28%' },
        { symbol: 'QQQ', price: '378.91', change: '+3.45', changePercent: '+0.92%' },
        { symbol: 'AAPL', price: '175.43', change: '-1.23', changePercent: '-0.70%' },
        { symbol: 'MSFT', price: '378.85', change: '+2.15', changePercent: '+0.57%' },
        { symbol: 'TSLA', price: '238.45', change: '-5.67', changePercent: '-2.32%' }
    ];

    updateMarketData();
}

function updateMarketData() {
    const marketContainer = document.getElementById('market-data');
    marketContainer.innerHTML = '';

    marketData.forEach(stock => {
        const item = document.createElement('div');
        item.className = 'market-item';
        item.innerHTML = `
            <span class="market-symbol">${stock.symbol}</span>
            <div>
                <div class="market-price">$${stock.price}</div>
                <div class="market-change ${stock.change.startsWith('+') ? 'positive' : 'negative'}">
                    ${stock.change} (${stock.changePercent})
                </div>
            </div>
        `;
        marketContainer.appendChild(item);
    });
}

function setupWebSocket() {
    // Mock WebSocket connection for real-time updates
    setInterval(() => {
        // Simulate price updates
        marketData.forEach(stock => {
            const change = (Math.random() - 0.5) * 2; // Random change between -1 and 1
            const changePercent = change / 100;
            const currentPrice = parseFloat(stock.price);

            stock.change = (currentPrice * changePercent).toFixed(2);
            stock.price = (currentPrice + parseFloat(stock.change)).toFixed(2);
            stock.changePercent = ((parseFloat(stock.change) / (currentPrice - parseFloat(stock.change))) * 100).toFixed(2) + '%';
        });

        updateMarketData();
    }, 5000); // Update every 5 seconds
}

function updateStatusBar() {
    const platform = os.platform();
    const cwd = currentTerminal ? currentTerminal.cwd || process.cwd() : process.cwd();
    const shell = platform === 'win32' ? 'PowerShell' : platform === 'darwin' ? 'zsh' : 'bash';

    const bottomBar = document.querySelector('.bottom-bar .bottom-info');
    bottomBar.innerHTML = `
        <span>Ready</span>
        <span>•</span>
        <span>Shell: ${shell}</span>
        <span>•</span>
        <span>CWD: ${cwd}</span>
        <span>•</span>
        <span>AI: GPT-4</span>
        <span>•</span>
        <span>Markets: Live</span>
    `;
}

function loadSettings() {
    // Load user settings
    console.log('Loading settings...');
}

function showCodeAssist() {
    const message = 'Code Assistant: I can help you write, debug, and optimize code. What are you working on? Try asking me to:\n\n• Explain code snippets\n• Generate code examples\n• Debug error messages\n• Optimize performance\n• Refactor code\n• Write tests';
    addAIMessage('assistant', message);
    togglePanel('ai');
}

function explainCurrentCode() {
    if (currentTerminal) {
        // Get current selection or recent commands
        const message = 'Please paste the code you want me to explain, and I\'ll break it down for you step by step.';
        addAIMessage('assistant', message);
        togglePanel('ai');
    }
}

function showDebugHelp() {
    const message = '🐛 Debug Assistant: I can help you debug code! Common debugging tasks I can assist with:\n\n• Error message interpretation\n• Stack trace analysis\n• Logic error detection\n• Performance debugging\n• Memory leak detection\n\nPaste your error or problematic code for help.';
    addAIMessage('assistant', message);
    togglePanel('ai');
}

function showPortfolio() {
    addAIMessage('assistant', '💼 Portfolio Tracker: I can help you analyze your investment portfolio. Features include:\n\n• Portfolio performance analysis\n• Risk assessment\n• Diversification recommendations\n• Rebalancing suggestions\n• Tax optimization strategies\n\nWould you like me to help set up portfolio tracking?');
    togglePanel('ai');
}

function showPriceAlerts() {
    addAIMessage('assistant', '🚨 Price Alerts: I can help you set up price alerts for stocks, crypto, and other assets. I can monitor:\n\n• Price targets (above/below)\n• Percentage changes\n• Volume alerts\n• Technical indicators\n• Market news impact\n\nWhat alerts would you like to set up?');
    togglePanel('ai');
}

function showNewsFeed() {
    addAIMessage('assistant', '📰 Financial News: I can provide real-time financial news and analysis. I cover:\n\n• Market news and analysis\n• Earnings reports\n• Economic indicators\n• Central bank announcements\n• Geopolitical events\n• Industry trends\n\nWhat type of financial news are you interested in?');
    togglePanel('ai');
}

function showSettings() {
    addAIMessage('assistant', '⚙️ Settings: I can help you customize your terminal experience. Available settings:\n\n• Theme selection\n• Font size and family\n• Terminal colors\n• AI model preferences\n• Financial data sources\n• Keyboard shortcuts\n\nWhat would you like to configure?');
    togglePanel('ai');
}

function showThemes() {
    addAIMessage('assistant', '🎨 Themes: Choose from professional themes designed for developers and traders:\n\n• Bloomberg Dark (current)\n• Solarized Dark\n• Dracula\n• Nord\n• Gruvbox\n• Monokai\n• GitHub Dark\n\nWhich theme would you prefer?');
    togglePanel('ai');
}

function showShortcuts() {
    const shortcuts = `
⌨️ Keyboard Shortcuts:

Terminal:
• Cmd/Ctrl + T - New Tab
• Cmd/Ctrl + W - Close Tab
• Cmd/Ctrl + K - Clear Terminal
• Cmd/Ctrl + C - Interrupt Process
• Cmd/Ctrl + D - Exit Shell

Navigation:
• Cmd/Ctrl + Tab - Next Tab
• Cmd/Ctrl + Shift + Tab - Previous Tab

AI Assistant:
• Cmd/Ctrl + Shift + I - Toggle AI Chat
• Enter - Send Message
• Shift + Enter - New Line

Finance:
• Cmd/Ctrl + Shift + F - Market Overview
• Cmd/Ctrl + Shift + P - Portfolio

Split View:
• Cmd/Ctrl + Shift + H - Split Horizontal
• Cmd/Ctrl + Shift + V - Split Vertical
• Cmd/Ctrl + Shift + X - Close Split

Global:
• Cmd/Ctrl + , - Settings
• Cmd/Ctrl + Shift + T - Themes
• Cmd/Ctrl + ? - This Help
`;

    addAIMessage('assistant', shortcuts);
    togglePanel('ai');
}

// IPC listeners
ipcRenderer.on('new-tab', () => {
    createNewTab();
});

ipcRenderer.on('close-tab', () => {
    closeCurrentTab();
});

ipcRenderer.on('split-horizontal', () => {
    splitTerminal();
});

ipcRenderer.on('clear-terminal', () => {
    if (currentTerminal) {
        currentTerminal.terminal.clear();
    }
});

ipcRenderer.on('new-ai-chat', () => {
    togglePanel('ai');
});

ipcRenderer.on('code-assistant', () => {
    showCodeAssist();
});

ipcRenderer.on('market-overview', () => {
    togglePanel('finance');
});

ipcRenderer.on('portfolio-tracker', () => {
    showPortfolio();
});

ipcRenderer.on('price-alerts', () => {
    showPriceAlerts();
});

console.log('AIxFinance Terminal renderer loaded successfully!');
