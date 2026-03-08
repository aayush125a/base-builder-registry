import { expect } from "chai";
import { ethers } from "hardhat";
import { BuilderRegistry } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("BuilderRegistry", () => {
  let registry: BuilderRegistry;
  let alice: HardhatEthersSigner;
  let bob: HardhatEthersSigner;
  let carol: HardhatEthersSigner;

  beforeEach(async () => {
    [alice, bob, carol] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("BuilderRegistry");
    registry = (await Factory.deploy()) as BuilderRegistry;
    await registry.waitForDeployment();
  });

  // ── Registration ─────────────────────────────────────────────────
  describe("register()", () => {
    it("registers a new builder with initial reputation of 1", async () => {
      await registry.connect(alice).register("alice.base", "Building the future");
      const builder = await registry.builders(alice.address);
      expect(builder.handle).to.equal("alice.base");
      expect(builder.reputation).to.equal(1n);
      expect(builder.exists).to.be.true;
    });

    it("increments builderCount", async () => {
      await registry.connect(alice).register("alice.base", "");
      await registry.connect(bob).register("bob.base", "");
      expect(await registry.builderCount()).to.equal(2n);
    });

    it("emits BuilderRegistered event", async () => {
      await expect(registry.connect(alice).register("alice.base", "bio"))
        .to.emit(registry, "BuilderRegistered")
        .withArgs(alice.address, "alice.base", await latestTimestamp());
    });

    it("reverts on duplicate registration", async () => {
      await registry.connect(alice).register("alice.base", "");
      await expect(registry.connect(alice).register("alice2", ""))
        .to.be.revertedWithCustomError(registry, "AlreadyRegistered");
    });

    it("reverts on empty handle", async () => {
      await expect(registry.connect(alice).register("", "bio"))
        .to.be.revertedWithCustomError(registry, "EmptyHandle");
    });

    it("reverts on handle > 32 chars", async () => {
      const longHandle = "a".repeat(33);
      await expect(registry.connect(alice).register(longHandle, "bio"))
        .to.be.revertedWithCustomError(registry, "HandleTooLong");
    });
  });

  // ── Projects ──────────────────────────────────────────────────────
  describe("createProject()", () => {
    beforeEach(async () => {
      await registry.connect(alice).register("alice.base", "");
    });

    it("creates a project and boosts reputation by 5", async () => {
      await registry.connect(alice).createProject(
        "CoolDapp", "A cool dapp", "https://github.com/alice/cooldapp", ""
      );
      const proj = await registry.projects(1n);
      expect(proj.name).to.equal("CoolDapp");
      expect(proj.owner).to.equal(alice.address);
      const builder = await registry.builders(alice.address);
      expect(builder.reputation).to.equal(6n); // 1 + 5
    });

    it("emits ProjectCreated event", async () => {
      await expect(
        registry.connect(alice).createProject("D", "d", "url", "")
      ).to.emit(registry, "ProjectCreated").withArgs(1n, alice.address, "D");
    });

    it("reverts for unregistered builder", async () => {
      await expect(
        registry.connect(bob).createProject("D", "d", "url", "")
      ).to.be.revertedWithCustomError(registry, "NotRegistered");
    });
  });

  // ── Stars ─────────────────────────────────────────────────────────
  describe("starProject()", () => {
    beforeEach(async () => {
      await registry.connect(alice).register("alice.base", "");
      await registry.connect(bob).register("bob.base", "");
      await registry.connect(alice).createProject("CoolDapp", "desc", "url", "");
    });

    it("stars project and adds 2 rep to owner", async () => {
      await registry.connect(bob).starProject(1n);
      const proj = await registry.projects(1n);
      expect(proj.stars).to.equal(1n);
      const builder = await registry.builders(alice.address);
      expect(builder.reputation).to.equal(8n); // 1+5+2
    });

    it("reverts on double-star", async () => {
      await registry.connect(bob).starProject(1n);
      await expect(registry.connect(bob).starProject(1n))
        .to.be.revertedWithCustomError(registry, "AlreadyStarred");
    });

    it("reverts on starring own project", async () => {
      await expect(registry.connect(alice).starProject(1n))
        .to.be.revertedWithCustomError(registry, "CannotStarOwnProject");
    });
  });

  // ── Endorsements ─────────────────────────────────────────────────
  describe("endorse()", () => {
    beforeEach(async () => {
      await registry.connect(alice).register("alice.base", "");
      await registry.connect(bob).register("bob.base", "");
    });

    it("endorses and adds 10 rep", async () => {
      await registry.connect(alice).endorse(bob.address);
      const builder = await registry.builders(bob.address);
      expect(builder.reputation).to.equal(11n);
    });

    it("reverts on self-endorse", async () => {
      await expect(registry.connect(alice).endorse(alice.address))
        .to.be.revertedWithCustomError(registry, "CannotEndorseSelf");
    });

    it("reverts on double-endorse", async () => {
      await registry.connect(alice).endorse(bob.address);
      await expect(registry.connect(alice).endorse(bob.address))
        .to.be.revertedWithCustomError(registry, "AlreadyEndorsed");
    });
  });

  // ── Reputation tiers ─────────────────────────────────────────────
  describe("reputationTier()", () => {
    it("returns correct tier labels", async () => {
      await registry.connect(alice).register("alice.base", "");
      expect(await registry.reputationTier(alice.address)).to.equal("Newcomer");

      // Bring alice to Apprentice via endorsements (each = +10)
      for (let i = 0; i < 4; i++) {
        const signer = (await ethers.getSigners())[i + 3];
        await registry.connect(signer).register(`user${i}`, "");
        await registry.connect(signer).endorse(alice.address);
      }
      // rep: 1 + 40 = 41 → still Apprentice (threshold 10)
      expect(await registry.reputationTier(alice.address)).to.equal("Builder");
    });
  });

  // ── Milestone events ─────────────────────────────────────────────
  describe("MilestoneReached event", () => {
    it("emits when crossing Apprentice threshold", async () => {
      await registry.connect(alice).register("alice.base", "");
      await registry.connect(bob).register("bob.base", "");
      // alice has rep=1, endorsement gives +10 → crosses 10
      await expect(registry.connect(bob).endorse(alice.address))
        .to.emit(registry, "MilestoneReached")
        .withArgs(alice.address, 11n, "Apprentice");
    });
  });

  // ── Helper ────────────────────────────────────────────────────────
  async function latestTimestamp(): Promise<number> {
    const block = await ethers.provider.getBlock("latest");
    return block!.timestamp;
  }
});
