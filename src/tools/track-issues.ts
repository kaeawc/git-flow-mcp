import { z } from "zod";
import { type ToolMetadata, type InferSchema } from "xmcp";
import { 
  executeGitCommand, 
  executeCommandSafely,
  validateBranchName, 
  validateSafeText,
  sanitizeErrorMessage 
} from "../utils/security";

// Define the schema for tool parameters
export const schema = {
  action: z.enum(["fetch", "transition", "comment", "link", "create"]).describe("Action to perform on the issue"),
  issueKey: z.string().optional().describe("Issue key (JIRA-1234) or GitHub issue number"),
  branchName: z.string().optional().describe("Git branch to link with issue"),
  comment: z.string().optional().describe("Comment to add to the issue"),
  transition: z.string().optional().describe("Transition to apply (e.g., 'In Progress', 'Done')"),
  title: z.string().optional().describe("Issue title (for create action)"),
  description: z.string().optional().describe("Issue description (for create action)"),
  issueType: z.string().optional().describe("Issue type (Story, Bug, Task)").default("Task"),
  assignee: z.string().optional().describe("User to assign the issue to"),
  labels: z.array(z.string()).optional().describe("Labels to apply to the issue").default([]),
  autoDetect: z.boolean().optional().describe("Auto-detect issue from branch name").default(true)
};

// Define tool metadata
export const metadata: ToolMetadata = {
  name: "track_issues",
  description: "Integrate with JIRA, GitHub Issues, and other issue tracking systems to connect git workflows with project management",
  annotations: {
    title: "Track Issues",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
  },
};

// Helper function to get current branch
async function getCurrentBranch(): Promise<string | null> {
  const result = await executeGitCommand(["branch", "--show-current"]);
  return result.success ? result.stdout : null;
}

// Helper function to detect issue from branch name
async function detectIssueFromBranch(branchName?: string): Promise<string | null> {
  const branch = branchName || await getCurrentBranch();
  if (!branch) {return null;}

  // Common patterns: JIRA-123, feature/JIRA-123, #123, issue-123
  const jiraPattern = /([A-Z]+-\d+)/;
  const githubPattern = /#(\d+)/;
  const issuePattern = /issue[_-](\d+)/i;

  const jiraMatch = branch.match(jiraPattern);
  if (jiraMatch) {return jiraMatch[1];}

  const githubMatch = branch.match(githubPattern);
  if (githubMatch) {return githubMatch[1];}

  const issueMatch = branch.match(issuePattern);
  if (issueMatch) {return issueMatch[1];}

  return null;
}

// Helper function to detect platform
async function detectIssuePlatform(): Promise<"jira" | "github" | "gitlab" | "unknown"> {
  // Check for JIRA CLI
  if (await isCommandAvailable("jira")) {
    return "jira";
  }

  // Check git remote for GitHub/GitLab
  const remoteResult = await executeGitCommand(["remote", "get-url", "origin"]);
  if (remoteResult.success) {
    const url = remoteResult.stdout.toLowerCase();
    if (url.includes("github.com") && await isCommandAvailable("gh")) {
      return "github";
    } else if (url.includes("gitlab.com") && await isCommandAvailable("glab")) {
      return "gitlab";
    }
  }

  return "unknown";
}

// Helper function to check command availability
async function isCommandAvailable(command: string): Promise<boolean> {
  const result = await executeCommandSafely("which", [command]);
  return result.success;
}

// Tool implementation
export default async function trackIssues({
  action,
  issueKey,
  branchName,
  comment,
  transition,
  title,
  description,
  issueType = "Task",
  assignee,
  labels = [],
  autoDetect = true
}: InferSchema<typeof schema>) {
  const steps: string[] = [];
  const warnings: string[] = [];

  try {
    // Validate inputs
    if (branchName) {
      validateBranchName(branchName);
    }
    if (comment) {
      validateSafeText(comment, "comment");
    }
    if (title) {
      validateSafeText(title, "title");
    }
    if (description) {
      validateSafeText(description, "description");
    }
    if (transition) {
      validateSafeText(transition, "transition");
    }
    if (issueKey) {
      validateSafeText(issueKey, "issueKey");
    }
    if (issueType) {
      validateSafeText(issueType, "issueType");
    }
    if (assignee) {
      validateSafeText(assignee, "assignee");
    }

    // Auto-detect issue from branch if requested
    let actualIssueKey = issueKey;
    if (autoDetect && !actualIssueKey) {
      actualIssueKey = await detectIssueFromBranch(branchName);
      if (actualIssueKey) {
        steps.push(`Auto-detected issue: ${actualIssueKey}`);
      }
    }

    // Detect platform
    const platform = await detectIssuePlatform();
    if (platform === "unknown" && action !== "link") {
      throw new Error("Unable to detect issue tracking platform. Install jira, gh, or glab CLI");
    }

    steps.push(`Platform: ${platform}`);

    // Execute action-specific logic
    switch (action) {
    case "fetch":
      return await handleFetchAction(platform, actualIssueKey, steps, warnings);

    case "transition":
      return await handleTransitionAction(platform, actualIssueKey, transition, steps, warnings);

    case "comment":
      return await handleCommentAction(platform, actualIssueKey, comment, steps, warnings);

    case "link":
      return await handleLinkAction(actualIssueKey, branchName, steps, warnings);

    case "create":
      return await handleCreateAction(platform, title, description, issueType, assignee, labels, steps, warnings);

    default:
      throw new Error(`Unknown action: ${action}`);
    }

  } catch (error: unknown) {
    return {
      content: [
        {
          type: "text",
          text: `❌ Failed to ${action} issue: ${sanitizeErrorMessage(error)}\n\n` +
                `**Steps completed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  }
}

async function handleFetchAction(
  platform: string,
  issueKey?: string,
  steps: string[],
  warnings: string[]
) {
  if (!issueKey) {
    throw new Error("Issue key is required for fetch action");
  }

  let result: { stdout: string; success: boolean; error?: string };
  
  switch (platform) {
  case "jira":
    result = await executeCommandSafely("jira", ["issue", "view", issueKey]);
    break;
  case "github":
    result = await executeCommandSafely("gh", ["issue", "view", issueKey]);
    break;
  case "gitlab":
    result = await executeCommandSafely("glab", ["issue", "view", issueKey]);
    break;
  default:
    throw new Error(`Unsupported platform for fetch: ${platform}`);
  }

  if (result.success) {
    steps.push(`Fetched issue details for ${issueKey}`);

    // Parse the output for key information
    const output = result.stdout;
    let summary = "Issue details fetched successfully";

    // Extract title/summary if available
    const titleMatch = output.match(/title:\s*(.+)/i) || output.match(/summary:\s*(.+)/i);
    if (titleMatch) {
      summary = `${issueKey}: ${titleMatch[1]}`;
    }

    return {
      content: [
        {
          type: "text",
          text: `✅ ${summary}\n\n` +
                `**Issue Details:**\n\`\`\`\n${output}\n\`\`\`\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to fetch issue: ${result.error}`);
  }
}

async function handleTransitionAction(
  platform: string,
  issueKey?: string,
  transition?: string,
  steps: string[],
  warnings: string[]
) {
  if (!issueKey) {
    throw new Error("Issue key is required for transition action");
  }

  if (!transition) {
    throw new Error("Transition is required for transition action");
  }

  let result: { stdout: string; success: boolean; error?: string };
  
  switch (platform) {
  case "jira":
    result = await executeCommandSafely("jira", ["issue", "move", issueKey, transition]);
    break;
  case "github":
    // GitHub doesn't have transitions, but we can close/reopen
    if (transition.toLowerCase() === "done" || transition.toLowerCase() === "closed") {
      result = await executeCommandSafely("gh", ["issue", "close", issueKey]);
    } else if (transition.toLowerCase() === "open") {
      result = await executeCommandSafely("gh", ["issue", "reopen", issueKey]);
    } else {
      warnings.push(`GitHub doesn't support transition "${transition}". Only close/reopen available.`);
      return {
        content: [
          {
            type: "text",
            text: `⚠️ Cannot transition issue ${issueKey} to "${transition}"\n\n` +
                  "GitHub only supports close/reopen transitions.\n\n" +
                  `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
          }
        ],
      };
    }
    break;
  default:
    throw new Error(`Unsupported platform for transition: ${platform}`);
  }

  if (result.success) {
    steps.push(`Transitioned ${issueKey} to "${transition}"`);

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully transitioned issue ${issueKey} to "${transition}"\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to transition issue: ${result.error}`);
  }
}

async function handleCommentAction(
  platform: string,
  issueKey?: string,
  comment?: string,
  steps: string[],
  warnings: string[]
) {
  if (!issueKey) {
    throw new Error("Issue key is required for comment action");
  }

  if (!comment) {
    throw new Error("Comment is required for comment action");
  }

  let result: { stdout: string; success: boolean; error?: string };
  
  switch (platform) {
  case "jira":
    result = await executeCommandSafely("jira", ["issue", "comment", "add", issueKey, "-m", comment]);
    break;
  case "github":
    result = await executeCommandSafely("gh", ["issue", "comment", issueKey, "--body", comment]);
    break;
  case "gitlab":
    result = await executeCommandSafely("glab", ["issue", "note", issueKey, "--message", comment]);
    break;
  default:
    throw new Error(`Unsupported platform for comment: ${platform}`);
  }

  if (result.success) {
    steps.push(`Added comment to ${issueKey}`);

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully added comment to issue ${issueKey}\n\n` +
                `**Comment:** ${comment}\n\n` +
                `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to add comment: ${result.error}`);
  }
}

async function handleLinkAction(
  issueKey?: string,
  branchName?: string,
  steps: string[],
  warnings: string[]
) {
  const branch = branchName || await getCurrentBranch();
  if (!branch) {
    throw new Error("Cannot determine branch to link");
  }

  const issue = issueKey || await detectIssueFromBranch(branch);
  if (!issue) {
    throw new Error("Cannot determine issue to link. Provide issueKey or use a branch with issue reference");
  }

  // Add to git notes for future reference
  const noteResult = await executeGitCommand(["notes", "add", "-m", `Linked to issue: ${issue}`]);
  if (noteResult.success) {
    steps.push(`Linked branch ${branch} to issue ${issue} via git notes`);
  } else {
    warnings.push(`Failed to add git note: ${noteResult.error}`);
  }

  steps.push(`Created local link between branch ${branch} and issue ${issue}`);

  return {
    content: [
      {
        type: "text",
        text: `✅ Successfully linked branch "${branch}" to issue "${issue}"\n\n` +
              `**Branch:** ${branch}\n` +
              `**Issue:** ${issue}\n\n` +
              `**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}` +
              (warnings.length > 0 ? `\n\n**Warnings:**\n${warnings.map(w => `⚠️ ${w}`).join("\n")}` : "")
      }
    ],
  };
}

async function handleCreateAction(
  platform: string,
  title?: string,
  description?: string,
  issueType: string = "Task",
  assignee?: string,
  labels: string[] = [],
  steps: string[],
  warnings: string[]
) {
  if (!title) {
    throw new Error("Title is required for create action");
  }

  let result: { stdout: string; success: boolean; error?: string };
  
  switch (platform) {
  case "jira":
    const jiraArgs = ["issue", "create", "-t", issueType, "-s", title];
    if (description) {
      jiraArgs.push("-b", description);
    }
    if (assignee) {
      jiraArgs.push("-a", assignee);
    }
    result = await executeCommandSafely("jira", jiraArgs);
    break;
  case "github":
    const githubArgs = ["issue", "create", "--title", title];
    if (description) {
      githubArgs.push("--body", description);
    }
    if (assignee) {
      githubArgs.push("--assignee", assignee);
    }
    if (labels.length > 0) {
      githubArgs.push("--label", labels.join(","));
    }
    result = await executeCommandSafely("gh", githubArgs);
    break;
  case "gitlab":
    const gitlabArgs = ["issue", "create", "--title", title];
    if (description) {
      gitlabArgs.push("--description", description);
    }
    if (assignee) {
      gitlabArgs.push("--assignee", assignee);
    }
    if (labels.length > 0) {
      gitlabArgs.push("--label", labels.join(","));
    }
    result = await executeCommandSafely("glab", gitlabArgs);
    break;
  default:
    throw new Error(`Unsupported platform for create: ${platform}`);
  }

  if (result.success) {
    steps.push(`Created new ${issueType.toLowerCase()}: ${title}`);

    // Extract issue key/number from output
    let issueRef = "N/A";
    const keyMatch = result.stdout.match(/([A-Z]+-\d+)|#(\d+)/);
    if (keyMatch) {
      issueRef = keyMatch[0];
    }

    return {
      content: [
        {
          type: "text",
          text: `✅ Successfully created ${issueType.toLowerCase()}: "${title}"\n\n` +
                `**Issue:** ${issueRef}\n` +
                `**Type:** ${issueType}\n` +
                (assignee ? `**Assignee:** ${assignee}\n` : "") +
                (labels.length > 0 ? `**Labels:** ${labels.join(", ")}\n` : "") +
                `\n**Steps performed:**\n${steps.map(step => `• ${step}`).join("\n")}`
        }
      ],
    };
  } else {
    throw new Error(`Failed to create issue: ${result.error}`);
  }
}
