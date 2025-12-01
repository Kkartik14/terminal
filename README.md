# AIxFinance Terminal

The world's first AI-powered financial terminal for developers and traders. Combining the functionality of professional terminals like Bloomberg with modern AI assistance and developer tools.

## Features

### 💻 Terminal Emulator
- Full-featured terminal with xterm.js
- Multi-tab support
- Split pane functionality
- Cross-platform shell support (zsh, bash, PowerShell)
- Customizable themes and fonts

### 🤖 AI Assistant
- Integrated AI chat interface
- Code explanation and debugging
- Financial analysis and insights
- Trading strategy assistance
- Real-time code assistance

### 📊 Financial Tools
- Real-time market data
- Portfolio tracking
- Price alerts and notifications
- Financial news integration
- Market analysis tools

### 🎨 Bloomberg-Style UI
- Professional dark theme
- Multi-panel layout
- Customizable workspace
- Keyboard shortcuts
- Status indicators

## Installation

### Prerequisites
- Node.js 16+
- npm or yarn

### Quick Start
```bash
# Clone the repository
git clone https://github.com/aixfinance/terminal.git
cd terminal

# Install dependencies
npm install

# Start development
npm run dev

# Build for production
npm run build
```

## Usage

### Keyboard Shortcuts

**Terminal**
- `Cmd/Ctrl + T` - New Tab
- `Cmd/Ctrl + W` - Close Tab
- `Cmd/Ctrl + K` - Clear Terminal
- `Cmd/Ctrl + C` - Interrupt Process

**AI Assistant**
- `Cmd/Ctrl + Shift + I` - Toggle AI Chat
- `Enter` - Send Message
- `Shift + Enter` - New Line

**Finance**
- `Cmd/Ctrl + Shift + F` - Market Overview
- `Cmd/Ctrl + Shift + P` - Portfolio

**Navigation**
- `Cmd/Ctrl + Tab` - Next Tab
- `Cmd/Ctrl + Shift + Tab` - Previous Tab

### AI Commands

The AI assistant can help with:
- **Code Analysis**: Explain code, find bugs, optimize performance
- **Financial Analysis**: Market insights, portfolio optimization, trading strategies
- **Development**: Generate code, write tests, refactor code
- **Debugging**: Error analysis, stack trace interpretation

Example queries:
```
"Explain this JavaScript code"
"Analyze AAPL stock performance"
"Debug this Python error"
"Generate a React component"
"What's the market sentiment on TSLA?"
```

## Configuration

### Settings
Access settings via `Cmd/Ctrl + ,` or the settings menu to customize:
- Theme selection
- Font preferences
- AI model settings
- Terminal colors
- Financial data sources

### Themes
Built-in themes:
- **Bloomberg Dark** (default) - Professional financial terminal theme
- **Solarized Dark** - Popular developer theme
- **Dracula** - Dark theme with purple accents
- **Nord** - Arctic-inspired theme
- **Gruvbox** - Retro groove theme

## API Integration

### AI Services
- OpenAI GPT-4 (default)
- Configurable API endpoints
- Custom model selection

### Financial Data
- Real-time market data
- Multiple data providers
- Customizable refresh rates
- Historical data access

## Development

### Project Structure
```
├── main.js              # Electron main process
├── index.html           # Main UI
├── renderer.js          # Terminal and UI logic
├── package.json         # Dependencies and scripts
└── README.md           # Documentation
```

### Building
```bash
# Development
npm run dev

# Production builds
npm run build-mac     # macOS
npm run build-win     # Windows
npm run build-linux   # Linux
```

## Contributing

We welcome contributions! Areas for improvement:
- Additional AI model support
- More financial data providers
- Enhanced terminal features
- New themes and customization options
- Plugin system

## License

MIT License - see LICENSE file for details.

## Support

- **Documentation**: [GitHub Wiki](https://github.com/aixfinance/terminal/wiki)
- **Issues**: [GitHub Issues](https://github.com/aixfinance/terminal/issues)
- **Discussions**: [GitHub Discussions](https://github.com/aixfinance/terminal/discussions)

## Roadmap

- [ ] Plugin system for extensions
- [ ] Advanced charting capabilities
- [ ] Cryptocurrency integration
- [ ] Multi-monitor support
- [ ] Cloud synchronization
- [ ] Mobile companion app

---

**AIxFinance Terminal** - Where AI meets Finance meets Technology
