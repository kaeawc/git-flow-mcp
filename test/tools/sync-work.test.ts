import { expect } from "chai";
import tool, { schema, metadata } from "../../src/tools/sync-work";

describe("sync-work tool", () => {
  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(metadata.name).to.exist;
      expect(metadata.description).to.exist;
    });
  });

  describe("schema", () => {
    it("should have schema", () => {
      expect(schema).to.exist;
    });
  });

  describe("basic functionality", () => {
    it("should be importable", () => {
      expect(typeof tool).to.equal("function");
    });
  });
});
