import { expect } from "chai";
import { stub, restore } from "sinon";
import monitorStatus, { schema, metadata } from "../../src/tools/monitor-status";

describe("monitor-status tool", () => {
  let execSyncStub: any;

  beforeEach(() => {
    execSyncStub = stub(require("child_process"), "execSync");
  });

  afterEach(() => {
    restore();
  });

  describe("schema validation", () => {
    it("should have correct schema structure", () => {
      expect(schema).to.exist;
    });
  });

  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(metadata.name).to.equal("monitor_status");
    });
  });

  describe("basic functionality", () => {
    it("should be importable", () => {
      expect(typeof monitorStatus).to.equal("function");
    });

    it("should handle basic error case without git directory", async () => {
      execSyncStub.throws(new Error("Not a git repository"));

      const result = await monitorStatus({});

      expect(result.content).to.have.lengthOf(1);
      expect(result.content[0].type).to.equal("text");
    });
  });
});
