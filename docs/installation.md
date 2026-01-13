# Installation

## 📦 Install from NPM (Recommended)

```json
{
  "mcpServers": {
    "git-flow": {
      "command": "npx",
      "args": [
        "-y",
        "git-flow-mcp@latest"
      ]
    }
  }
}
```

### Prerequisites

- Node.js 20 or later

## 🛠️ Local Development (Development Mode)

If you want to run the MCP server from local source code or build:

### 1. Build from Source

```bash
# Clone the repository
git clone https://github.com/your-org/git-flow-mcp.git
cd git-flow-mcp

# Install dependencies
npm install

# Build the project
npm run build

# The build output will be in dist/ directory
ls dist/
# dist/http.js (main entry point)
```

### 2. Configure MCP Client to Use Local Build

Add this configuration to your MCP client settings (e.g., Claude Desktop, VS Code):

```json
{
  "mcpServers": {
    "git-flow": {
      "command": "node",
      "args": [
        "/path/to/git-flow-mcp/dist/http.js"
      ],
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

**Replace `/path/to/git-flow-mcp/` with the absolute path to your local repository.**

### 3. Alternative: Run in Development Mode

For development with hot-reload:

```bash
# In one terminal
npm run dev

# The server will be running on the configured port
# Then configure your MCP client to connect to localhost
```

### 4. Testing Local Installation

After configuring, verify the installation:

1. **Restart your MCP client** (Claude Desktop, VS Code, etc.)
2. **Check logs** for connection status
3. **Test a command**: Try `git-flow` tools to verify they work

### 5. Debug Mode

For troubleshooting:

```bash
# Run with debug output
DEBUG=* node dist/http.js

# Or set in your MCP config
{
  "mcpServers": {
    "git-flow": {
      "command": "node",
      "args": ["/path/to/dist/http.js"],
      "env": {
        "DEBUG": "mcp:*"
      }
    }
  }
}
```

## 📝 Configuration Examples

### **Claude Desktop** (`~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "git-flow": {
      "command": "node",
      "args": ["/Users/YOUR_USERNAME/git-flow-mcp/dist/http.js"]
    }
  }
}
```

### **VS Code** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "git-flow": {
      "command": "node",
      "args": ["/Users/YOUR_USERNAME/git-flow-mcp/dist/http.js"],
      "type": "stdio"
    }
  }
}
```

### **Cursor** (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "git-flow": {
      "command": "node",
      "args": ["/Users/YOUR_USERNAME/git-flow-mcp/dist/http.js"]
    }
  }
}
```

## 🔍 Troubleshooting

### Issue: `Command not found`
**Solution**: Use absolute path to dist/http.js

### Issue: `Module not found` errors
**Solution**: Run `npm install` and `npm run build` again

### Issue: Permission denied
**Solution**: 
```bash
chmod +x dist/http.js
# Or run with node directly
```

### Issue: Port conflicts
**Solution**: The MCP server uses stdio transport by default, no port needed

## 📚 Advanced: Custom Build

For specific build configurations:

```bash
# Clean build
rm -rf dist/ && npm run build

# Production build with optimizations
NODE_ENV=production npm run build

# Check what's in the build
ls -lh dist/
```

The `dist/http.js` file is the entry point that your MCP client will execute via Node.js.
