import { expect } from "chai";
import trackIssues, { schema, metadata } from "../../src/tools/track-issues";

describe("track-issues tool", () => {
  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(metadata.name).to.equal("track_issues");
      expect(metadata.description).to.contain("Integrate with JIRA");
    });
  });

  describe("schema", () => {
    it("should have action enum", () => {
      expect(schema.action).to.exist;
    });
  });

  describe("basic functionality", () => {
    it("should be importable", () => {
      expect(typeof trackIssues).to.equal("function");
    });
  });
});
