import { spawn } from "child_process";
import { resolve, relative } from "path";

/**
 * Security utilities for safe command execution and input validation
 * Implements secure patterns to prevent command injection and path traversal
 */

// Regex patterns for safe input validation
const SAFE_BRANCH_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/;
const DANGEROUS_CHARS = /[;&|`$(){}[\]<>]/g;

/**
 * Validates and sanitizes branch names
 * @param branchName - Branch name to validate
 * @returns Sanitized branch name or throws error
 */
export function validateBranchName(branchName: string): string {
  if (!branchName || typeof branchName !== "string") {
    throw new Error("Branch name must be a non-empty string");
  }

  // Remove dangerous characters
  const sanitized = branchName.replace(DANGEROUS_CHARS, "").trim();

  if (!SAFE_BRANCH_NAME_PATTERN.test(sanitized)) {
    throw new Error(`Invalid branch name format: ${branchName}`);
  }

  // Additional length check
  if (sanitized.length > 255) {
    throw new Error("Branch name exceeds maximum length (255 characters)");
  }

  return sanitized;
}

/**
 * Validates and sanitizes text input (titles, comments, descriptions)
 * @param text - Text to validate
 * @param fieldName - Name of the field for error messages
 * @returns Sanitized text
 */
export function validateSafeText(text: string, fieldName: string = "text"): string {
  if (typeof text !== "string") {
    throw new Error(`${fieldName} must be a string`);
  }

  // Remove dangerous shell characters
  const sanitized = text.replace(DANGEROUS_CHARS, "").trim();

  // Check for reasonable length
  if (sanitized.length > 10000) {
    throw new Error(`${fieldName} exceeds maximum length (10000 characters)`);
  }

  return sanitized;
}

/**
 * Validates file paths to prevent path traversal attacks
 * @param filePath - File path to validate
 * @param baseDir - Base directory to resolve against (default: process.cwd())
 * @returns Resolved absolute path if valid, throws error otherwise
 */
export async function validateFilePath(
  filePath: string,
  baseDir: string = process.cwd()
): Promise<string> {
  if (!filePath || typeof filePath !== "string") {
    throw new Error("File path must be a non-empty string");
  }

  // Resolve to absolute path
  const resolvedPath = resolve(baseDir, filePath);
  const baseResolved = resolve(baseDir);

  // Check if resolved path is within base directory
  const relativePath = relative(baseResolved, resolvedPath);
  if (relativePath.startsWith("..") || relativePath.startsWith("/")) {
    throw new Error(`Path traversal detected: ${filePath}`);
  }

  // Additional check: ensure path doesn't contain dangerous patterns
  if (filePath.includes("..") || filePath.includes("~")) {
    throw new Error(`Invalid path pattern: ${filePath}`);
  }

  return resolvedPath;
}

/**
 * Sanitizes error messages to prevent information disclosure
 * @param error - Error object or message
 * @returns Sanitized error message
 */
export function sanitizeErrorMessage(error: unknown): string {
  let message = "An error occurred";

  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  // Remove sensitive patterns
  const sensitivePatterns = [
    /\/home\/[^\/]+/g, // Home directory paths
    /\/root\//g, // Root directory
    /\/etc\/[^\/]+/g, // System config files
    /\/var\/[^\/]+/g, // System var files
    /password[=:]\s*[^\s]+/gi, // Passwords
    /token[=:]\s*[^\s]+/gi, // Tokens
    /api[_-]?key[=:]\s*[^\s]+/gi, // API keys
    /secret[=:]\s*[^\s]+/gi, // Secrets
  ];

  let sanitized = message;
  for (const pattern of sensitivePatterns) {
    sanitized = sanitized.replace(pattern, "[REDACTED]");
  }

  // Limit message length
  if (sanitized.length > 500) {
    sanitized = sanitized.substring(0, 497) + "...";
  }

  return sanitized;
}

/**
 * Executes a command safely using spawn with argument arrays
 * Prevents command injection by avoiding string concatenation
 * @param command - Command to execute
 * @param args - Array of arguments (will be properly escaped)
 * @param options - Execution options
 * @returns Promise with stdout, stderr, and success status
 */
export async function executeCommandSafely(
  command: string,
  args: string[] = [],
  options: {
    cwd?: string;
    encoding?: BufferEncoding;
    timeout?: number;
  } = {}
): Promise<{ stdout: string; stderr: string; success: boolean; error?: string }> {
  return new Promise((resolve) => {
    const { cwd = process.cwd(), encoding = "utf8", timeout = 30000 } = options;

    // Validate command
    if (!command || typeof command !== "string") {
      resolve({
        stdout: "",
        stderr: "",
        success: false,
        error: "Command must be a non-empty string",
      });
      return;
    }

    // Validate all arguments are strings
    const validArgs = args.filter((arg) => typeof arg === "string");
    if (validArgs.length !== args.length) {
      resolve({
        stdout: "",
        stderr: "",
        success: false,
        error: "All arguments must be strings",
      });
      return;
    }

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const child = spawn(command, validArgs, {
      cwd,
      encoding,
      stdio: ["pipe", "pipe", "pipe"],
    });

    // Set timeout
    const timeoutId = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeout);

    child.stdout?.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      clearTimeout(timeoutId);

      if (timedOut) {
        resolve({
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          success: false,
          error: "Command execution timed out",
        });
      } else {
        resolve({
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          success: code === 0,
          error: code !== 0 ? sanitizeErrorMessage(stderr || `Command failed with code ${code}`) : undefined,
        });
      }
    });

    child.on("error", (error) => {
      clearTimeout(timeoutId);
      resolve({
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        success: false,
        error: sanitizeErrorMessage(error),
      });
    });
  });
}

/**
 * Helper to execute git commands safely
 * @param args - Git command arguments (e.g., ["status", "--porcelain"])
 * @param options - Execution options
 * @returns Promise with result
 */
export async function executeGitCommand(
  args: string[],
  options: {
    cwd?: string;
    timeout?: number;
  } = {}
): Promise<{ stdout: string; success: boolean; error?: string }> {
  const result = await executeCommandSafely("git", args, options);
  return {
    stdout: result.stdout,
    success: result.success,
    error: result.error,
  };
}
