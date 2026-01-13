import { z } from "zod";
import { type ToolMetadata, type InferSchema } from "xmcp";
import {
  executeGitCommand,
  executeCommandSafely,
  validateBranchName,
  validateSafeText,
  sanitizeErrorMessage,
} from "../utils/security";

// Define the schema for tool parameters
export const schema = {
  action: z.enum(["create", "update", "review", "merge", "close"]).describe("PR/MR action to perform"),
  branch: z.string().optional().describe("Branch for the PR (current branch if not specified)"),
  title: z.string().optional().describe("PR title"),
  body: z.string().optional().describe("PR body (use 'auto' to generate from commits)"),
  reviewers: z.array(z.string()).optional().describe("List of reviewers to assign"),
  labels: z.array(z.string()).optional().describe("Labels to apply to the PR"),
  mergeMethod: z.enum(["merge", "squash", "rebase"]).optional().describe("Merge method for completing PR"),
  deleteBranchAfterMerge: z.boolean().optional().describe("Whether to delete branch after merge"),
  prNumber: z.number().optional().describe("PR number for update/review/merge/close actions"),
  comment: z.string().optional().describe("Comment text for review action"),
  reviewAction: z.enum(["approve", "request-changes", "comment"]).optional().describe("Type of review to submit")
};

// Define tool metadata
export const metadata: ToolMetadata = {
  name: "manage_pr",
  description: "Complete PR/MR lifecycle management with platform abstraction for GitHub and GitLab",
  annotations: {
    title: "Manage PR/MR",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
  },
};

// Helper function to get current branch
async function getCurrentBranch(): Promise<string | null> {
  const result = await executeGitCommand(["branch", "--show-current"]);
  return result.success ? result.stdout : null;
}

// Helper function to detect platform (GitHub or GitLab)
async function detectPlatform(): Promise<"github" | "gitlab" | "unknown"> {
  // Try to get remote URL
  const result = await executeGitCommand(["remote", "get-url", "origin"]);
  if (!result.success) {return "unknown";}

  const url = result.stdout.toLowerCase();
  if (url.includes("github.com") || url.includes("github")) {
    return "github";
  } else if (url.includes("gitlab.com") || url.includes("gitlab")) {
    return "gitlab";
  }
  return "unknown";
}

// Helper function to check if CLI tool is available
async function isCliAvailable(cli: string): Promise<boolean> {
  const result = await executeCommandSafely("which", [cli]);
  return result.success;
}

// Helper function to check authentication
async function checkAuth(platform: string): Promise<{ authenticated: boolean; error?: string }> {
  let result;
  if (platform === "github") {
    result = await executeCommandSafely("gh", ["auth", "status"]);
  } else if (platform === "gitlab") {
    result = await executeCommandSafely("glab", ["auth", "status"]);
  } else {
    return { authenticated: false, error: "Unknown platform" };
  }

  return {
    authenticated: result.success && !result.stderr?.includes("not logged in"),
    error: result.success ? undefined : result.error
  };
}

// Helper function to generate commit-based body
async function generateBodyFromCommits(branch: string): Promise<string> {
  const validatedBranch = validateBranchName(branch);
  const result = await executeGitCommand(["log", "--oneline", `origin/main..${validatedBranch}`]);
  if (!result.success || !result.stdout.trim()) {
    return "Auto-generated PR description";
  }

  const commits = result.stdout.split("\n").filter(line => line.trim());
  if (commits.length === 0) {
    return "Auto-generated PR description";
  }

  let body = "## Changes\n\n";
  body += commits.map(commit => `- ${commit}`).join("\n");

  // Try to extract any issue references
  const issueRefs = commits
    .join(" ")
    .match(/#\d+|[A-Z]+-\d+/g);

  if (issueRefs && issueRefs.length > 0) {
    body += "\n\n## Related Issues\n\n";
    body += [...new Set(issueRefs)].map(ref => `- ${ref}`).join("\n");
  }

  return body;
}

// Tool implementation
export default async function managePR({
  action,
  branch,
  title,
  body,
  reviewers = [],
  labels = [],
  mergeMethod = "merge",
  deleteBranchAfterMerge = false,
  prNumber,
  comment,
  reviewAction = "comment"
}: InferSchema<typeof schema>) {
  const steps: string[] = [];
  const warnings: string[] = [];

  try {
    // Validate input
    const validatedBranch = branch ? validateBranchName(branch) : undefined;
    const validatedTitle = title ? validateSafeText(title, "title") : undefined;
    const validatedBody = body ? validateSafeText(body, "body") : undefined;
    const validatedComment = comment ? validateSafeText(comment, "comment") : undefined;

    // Verify we're in a git repository
    const gitCheckResult = await executeGitCommand(["rev-parse", "--git-dir"]);
    if (!gitCheckResult.success) {
      throw new Error("Not in a git repository");
    }

    // Detect platform
    const platform = await detectPlatform();
    if (platform === "unknown") {
      throw new Error("Unable to detect platform (GitHub or GitLab) from remote URL");
    }

    steps.push(`Detected platform: ${platform}`);

    // Check CLI availability
    const cliTool = platform === "github" ? "gh" : "glab";
    if (!(await isCliAvailable(cliTool))) {
      throw new Error(`${cliTool} CLI tool is not installed or not in PATH`);
    }

    // Check authentication
    const authStatus = await checkAuth(platform);
    if (!authStatus.authenticated) {
      throw new Error(`Not authenticated with ${platform}. Run '${cliTool} auth login' first.`);
    }

    steps.push(`Authenticated with ${platform}`);

    // Determine working branch
    const currentBranch = await getCurrentBranch();
    const workingBranch = validatedBranch || (currentBranch ? validateBranchName(currentBranch) : null);

    if (!workingBranch) {
      throw new Error("Cannot determine working branch (detached HEAD and no branch specified)");
    }

    steps.push(`Working branch: ${workingBranch}`);

    // Execute action-specific logic
    switch (action) {
    case "create":
      return await handleCreateAction(platform, workingBranch, validatedTitle, validatedBody, reviewers, labels, steps, warnings);

    case "update":
      return await handleUpdateAction(platform, prNumber, workingBranch, validatedTitle, validatedBody, steps, warnings);

    case "review":
      return await handleReviewAction(platform, prNumber, reviewAction, validatedComment, steps, warnings);

    case "merge":
      return await handleMergeAction(platform, prNumber, mergeMethod, deleteBranchAfterMerge, steps, warnings);

    case "close":
      return await handleCloseAction(platform, prNumber, steps, warnings);

    default:
      throw new Error(`Unknown action: ${action}`);
    }

  } catch (error: unknown) {
    return {
      content: [
        {
          type: "text",
          text: `❌ Failed to ${action} PR: ${sanitizeErrorMessage(error)}\n\n` +
                `**Steps completed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  }
}

async function handleCreateAction(
  platform: string,
  branch: string,
  title?: string,
  body?: string,
  reviewers: string[] = [],
  labels: string[] = [],
  steps: string[],
  warnings: string[]
) {
  const validatedBranch = validateBranchName(branch);

  // Ensure branch is pushed to remote
  const pushResult = await executeGitCommand(["push", "-u", "origin", validatedBranch]);
  if (pushResult.success) {
    steps.push(`Pushed branch ${validatedBranch} to remote`);
  } else if (!pushResult.error?.includes("up-to-date")) {
    warnings.push(`Failed to push branch: ${pushResult.error}`);
  }

  // Generate title if not provided
  const prTitle = title ? validateSafeText(title, "title") : `Feature: ${validatedBranch.replace(/^feature\//, "").replace(/-/g, " ")}`;

  // Generate body if requested or not provided
  let prBody = body ? validateSafeText(body, "body") : undefined;
  if (body === "auto" || !body) {
    prBody = await generateBodyFromCommits(validatedBranch);
  }

  // Build command based on platform
  let createResult;
  if (platform === "github") {
    const ghArgs = ["pr", "create", "--title", prTitle, "--body", prBody || ""];
    if (reviewers.length > 0) {
      ghArgs.push("--reviewer", reviewers.join(","));
    }
    if (labels.length > 0) {
      ghArgs.push("--label", labels.join(","));
    }
    createResult = await executeCommandSafely("gh", ghArgs);
  } else { // gitlab
    const glabArgs = ["mr", "create", "--title", prTitle, "--description", prBody || ""];
    if (reviewers.length > 0) {
      glabArgs.push("--reviewer", reviewers.join(","));
    }
    if (labels.length > 0) {
      glabArgs.push("--label", labels.join(","));
    }
    createResult = await executeCommandSafely("glab", glabArgs);
  }
  if (createResult.success) {
    steps.push(`Created ${platform === "github" ? "PR" : "MR"}: ${prTitle}`);

    // Extract URL from output
    const urlMatch = createResult.stdout.match(/https:\/\/[^\s]+/);
    const prUrl = urlMatch ? urlMatch[0] : "URL not found";

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully created ${platform === "github" ? "Pull Request" : "Merge Request"}\n\n` +
                `**Title:** ${prTitle}\n` +
                `**Branch:** ${validatedBranch}\n` +
                `**URL:** ${prUrl}\n` +
                (reviewers.length > 0 ? `**Reviewers:** ${reviewers.join(", ")}\n` : "") +
                (labels.length > 0 ? `**Labels:** ${labels.join(", ")}\n` : "") +
                `\n**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}` +
                (warnings.length > 0 ? `\n\n**Warnings:**\n${warnings.map(w => `⚠️ ${w}`).join("\n")}` : "")
        }
      ],
    };
  } else {
    throw new Error(`Failed to create ${platform === "github" ? "PR" : "MR"}: ${createResult.error}`);
  }
}

async function handleUpdateAction(
  platform: string,
  prNumber?: number,
  branch?: string,
  title?: string,
  body?: string,
  steps: string[],
  warnings: string[]
) {
  if (!prNumber && !branch) {
    throw new Error("Either PR number or branch must be specified for update action");
  }

  // If no PR number, try to find PR for current branch
  let actualPrNumber = prNumber;
  if (!actualPrNumber && branch) {
    const validatedBranch = validateBranchName(branch);
    let findResult;
    if (platform === "github") {
      findResult = await executeCommandSafely("gh", ["pr", "list", "--head", validatedBranch, "--json", "number", "--jq", ".[0].number"]);
    } else {
      findResult = await executeCommandSafely("glab", ["mr", "list", "--source-branch", validatedBranch, "--json"]);
      // Parse JSON result for GitLab
      if (findResult.success) {
        try {
          const json = JSON.parse(findResult.stdout);
          if (json && json.length > 0) {
            findResult.stdout = json[0].iid.toString();
          }
        } catch {
          findResult.success = false;
        }
      }
    }

    if (findResult.success && findResult.stdout.trim()) {
      actualPrNumber = parseInt(findResult.stdout.trim());
      steps.push(`Found ${platform === "github" ? "PR" : "MR"} #${actualPrNumber} for branch ${validatedBranch}`);
    } else {
      throw new Error(`No ${platform === "github" ? "PR" : "MR"} found for branch ${validatedBranch}`);
    }
  }

  if (!actualPrNumber) {
    throw new Error("Could not determine PR number");
  }

  // Push latest changes if branch specified
  if (branch) {
    const validatedBranch = validateBranchName(branch);
    const pushResult = await executeGitCommand(["push", "origin", validatedBranch]);
    if (pushResult.success) {
      steps.push(`Pushed latest changes for branch ${validatedBranch}`);
    } else if (!pushResult.error?.includes("up-to-date")) {
      warnings.push(`Failed to push changes: ${pushResult.error}`);
    }
  }

  // Update title/body if provided
  if (title || body) {
    const validatedTitle = title ? validateSafeText(title, "title") : undefined;
    let validatedBody = body ? validateSafeText(body, "body") : undefined;
    if (body === "auto" && branch) {
      validatedBody = await generateBodyFromCommits(validateBranchName(branch));
    }

    let updateResult;
    if (platform === "github") {
      const ghArgs = ["pr", "edit", actualPrNumber.toString()];
      if (validatedTitle) {
        ghArgs.push("--title", validatedTitle);
      }
      if (validatedBody) {
        ghArgs.push("--body", validatedBody);
      }
      updateResult = await executeCommandSafely("gh", ghArgs);
    } else {
      const glabArgs = ["mr", "update", actualPrNumber.toString()];
      if (validatedTitle) {
        glabArgs.push("--title", validatedTitle);
      }
      if (validatedBody) {
        glabArgs.push("--description", validatedBody);
      }
      updateResult = await executeCommandSafely("glab", glabArgs);
    }
    if (updateResult.success) {
      steps.push(`Updated ${platform === "github" ? "PR" : "MR"} #${actualPrNumber} metadata`);
    } else {
      warnings.push(`Failed to update metadata: ${updateResult.error}`);
    }
  }

  return {
    content: [
      {
        type: "text",
        text: `✅ Successfully updated ${platform === "github" ? "PR" : "MR"} #${actualPrNumber}\n\n` +
              `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}` +
              (warnings.length > 0 ? `\n\n**Warnings:**\n${warnings.map(w => `⚠️ ${w}`).join("\n")}` : "")
      }
    ],
  };
}

async function handleReviewAction(
  platform: string,
  prNumber?: number,
  reviewAction: string = "comment",
  comment?: string,
  steps: string[],
  warnings: string[]
) {
  if (!prNumber) {
    throw new Error("PR number is required for review action");
  }

  if (!comment) {
    throw new Error("Comment is required for review action");
  }

  const validatedComment = validateSafeText(comment, "comment");
  let reviewResult;

  if (platform === "github") {
    const ghArgs = ["pr", "review", prNumber.toString()];
    switch (reviewAction) {
    case "approve":
      ghArgs.push("--approve", "--body", validatedComment);
      break;
    case "request-changes":
      ghArgs.push("--request-changes", "--body", validatedComment);
      break;
    default:
      ghArgs.push("--comment", "--body", validatedComment);
    }
    reviewResult = await executeCommandSafely("gh", ghArgs);
  } else { // gitlab
    // GitLab CLI has different review semantics
    const noteResult = await executeCommandSafely("glab", ["mr", "note", prNumber.toString(), "--message", validatedComment]);
    if (reviewAction === "approve") {
      const approveResult = await executeCommandSafely("glab", ["mr", "approve", prNumber.toString()]);
      reviewResult = { success: noteResult.success && approveResult.success, stdout: noteResult.stdout, error: noteResult.error || approveResult.error };
    } else {
      reviewResult = noteResult;
    }
  }
  if (reviewResult.success) {
    steps.push(`Submitted ${reviewAction} review for ${platform === "github" ? "PR" : "MR"} #${prNumber}`);

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully submitted ${reviewAction} review for ${platform === "github" ? "PR" : "MR"} #${prNumber}\n\n` +
                `**Review type:** ${reviewAction}\n` +
                `**Comment:** ${validatedComment}\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to submit review: ${reviewResult.error}`);
  }
}

async function handleMergeAction(
  platform: string,
  prNumber?: number,
  mergeMethod: string = "merge",
  deleteBranchAfterMerge: boolean = false,
  steps: string[],
  warnings: string[]
) {
  if (!prNumber) {
    throw new Error("PR number is required for merge action");
  }

  let mergeResult;
  if (platform === "github") {
    const ghArgs = ["pr", "merge", prNumber.toString()];
    switch (mergeMethod) {
    case "squash":
      ghArgs.push("--squash");
      break;
    case "rebase":
      ghArgs.push("--rebase");
      break;
    default:
      ghArgs.push("--merge");
    }
    if (deleteBranchAfterMerge) {
      ghArgs.push("--delete-branch");
    }
    mergeResult = await executeCommandSafely("gh", ghArgs);
  } else { // gitlab
    mergeResult = await executeCommandSafely("glab", ["mr", "merge", prNumber.toString()]);
  }
  if (mergeResult.success) {
    steps.push(`Merged ${platform === "github" ? "PR" : "MR"} #${prNumber} using ${mergeMethod} strategy`);

    if (deleteBranchAfterMerge) {
      steps.push("Deleted source branch");
    }

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully merged ${platform === "github" ? "PR" : "MR"} #${prNumber}\n\n` +
                `**Merge method:** ${mergeMethod}\n` +
                `**Branch deleted:** ${deleteBranchAfterMerge ? "Yes" : "No"}\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to merge: ${mergeResult.error}`);
  }
}

async function handleCloseAction(
  platform: string,
  prNumber?: number,
  steps: string[],
  warnings: string[]
) {
  if (!prNumber) {
    throw new Error("PR number is required for close action");
  }

  const closeResult = platform === "github"
    ? await executeCommandSafely("gh", ["pr", "close", prNumber.toString()])
    : await executeCommandSafely("glab", ["mr", "close", prNumber.toString()]);
  if (closeResult.success) {
    steps.push(`Closed ${platform === "github" ? "PR" : "MR"} #${prNumber}`);

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully closed ${platform === "github" ? "PR" : "MR"} #${prNumber}\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to close: ${closeResult.error}`);
  }
}
