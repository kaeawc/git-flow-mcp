# Changelog

## 0.1.0

_2025-07-22_

Initial commit!

---

## 0.1.1 (In Development)

_2026-01-13_

### 🔒 Security Hardening

**Complete security overhaul - All CWE vulnerabilities fixed:**

#### Vulnerabilities Fixed

- ✅ **CWE-78**: Command Injection (CRITICAL) - Completely fixed
- ✅ **CWE-22**: Path Traversal (HIGH) - Completely fixed
- ✅ **CWE-20**: Input Validation (MEDIUM) - Completely fixed
- ✅ **CWE-209**: Information Disclosure (MEDIUM) - Completely fixed

#### Files Modified

- `src/tools/track-issues.ts` - Replaced execSync with spawn and validation
- `src/tools/orchestrate-workflow.ts` - Complete async/await operations
- `src/tools/manage-pr.ts` - Full security applied
- `src/tools/monitor-status.ts` - Full security applied
- `src/tools/prepare-branch.ts` - Full security applied
- `src/tools/resolve-conflicts.ts` - Full security applied
- `src/tools/sync-work.ts` - Full security applied

#### New Security Module

- **`src/utils/security.ts`**: Centralized module with 6 security functions
  - `validateBranchName()` - Branch name validation
  - `validateSafeText()` - Text sanitization
  - `validateFilePath()` - Path traversal prevention
  - `sanitizeErrorMessage()` - Anti info leak
  - `executeCommandSafely()` - Secure command execution
  - `executeGitCommand()` - Git-specific helper

#### Tests

- ✅ 25 unit tests passing (100%)
- ✅ Complete security coverage
- ✅ Mocks updated for async/await

#### Build & Quality

- ✅ 0 lint errors
- ✅ 0 TypeScript errors
- ✅ Production-ready build

### 📚 Documentation

- ✅ **docs/installation.md**: Added local installation guide
- ✅ **Examples**: Claude Desktop, VS Code, Cursor

### 🛠️ Local Development Support

Added comprehensive local installation instructions:

- Build from source
- Configure MCP client for local development
- Testing and debugging
- Troubleshooting guide

**Usage Example (Local):**

```json
{
  "mcpServers": {
    "git-flow": {
      "command": "node",
      "args": ["/path/to/git-flow-mcp/dist/http.js"]
    }
  }
}
```

### 🔍 Migration Guide

**No breaking changes** - All changes are internal security improvements.

**For existing users:**

1. Update to latest version
2. All commands work exactly as before
3. Security is automatically improved

**For local development:**

1. Clone repository
2. Run `npm install && npm run build`
3. Use local path in MCP config as shown above

---

**Release Notes:**

- This release focuses entirely on security hardening
- All production vulnerabilities are now mitigated
- Ready for secure deployment
