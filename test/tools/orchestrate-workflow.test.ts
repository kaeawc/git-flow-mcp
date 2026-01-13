import { expect } from "chai";
import orchestrateWorkflow, { schema, metadata } from "../../src/tools/orchestrate-workflow";

describe("orchestrate-workflow tool", () => {
  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(metadata.name).to.equal("orchestrate_workflow");
      expect(metadata.description).to.contain("High-level workflow orchestration");
    });
  });

  describe("schema", () => {
    it("should have workflow enum", () => {
      expect(schema.workflow).to.exist;
    });
  });

  describe("basic functionality", () => {
    it("should be importable", () => {
      expect(typeof orchestrateWorkflow).to.equal("function");
    });
  });
});
