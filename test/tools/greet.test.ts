import { expect } from "chai";
import greet, { schema, metadata } from "../../src/tools/greet";

describe("greet tool", () => {
  describe("functionality", () => {
    it("should greet a user with a simple name", async () => {
      const result = await greet({ name: "Alice" });
      expect(result.content[0].text).to.equal("Hello, Alice! 👋");
    });

    it("should greet a user with a name containing spaces", async () => {
      const result = await greet({ name: "Alice Smith" });
      expect(result.content[0].text).to.equal("Hello, Alice Smith! 👋");
    });

    it("should handle empty string name", async () => {
      const result = await greet({ name: "" });
      expect(result.content[0].text).to.equal("Hello, anonymous! 👋");
    });

    it("should handle names with special characters", async () => {
      const result = await greet({ name: "Alice-123" });
      expect(result.content[0].text).to.equal("Hello, Alice-123! 👋");
    });
  });

  describe("schema validation", () => {
    it("should have correct schema structure", () => {
      expect(schema.name).to.exist;
    });
  });

  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(metadata.name).to.equal("greet");
      expect(metadata.annotations.readOnlyHint).to.be.true;
    });
  });
});
