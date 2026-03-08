import { ethers, network } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  🔵 BuilderRegistry — Deploy Script");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`  Network  : ${network.name}`);
  console.log(`  Deployer : ${deployer.address}`);
  console.log(`  Balance  : ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const Registry = await ethers.getContractFactory("BuilderRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  console.log(`\n✅ BuilderRegistry deployed to: ${address}`);

  // Register the deployer as the first builder
  console.log("\n📝 Registering deployer as first builder...");
  const tx = await registry.register("genesis.builder", "The first builder on the registry 🔵");
  await tx.wait();
  console.log("   Done! Reputation: 1 → tier: Newcomer");

  console.log("\n🔗 Verify on Basescan:");
  if (network.name === "base") {
    console.log(`   https://basescan.org/address/${address}`);
  } else {
    console.log(`   https://sepolia.basescan.org/address/${address}`);
  }

  console.log("\n📋 To verify source code run:");
  console.log(`   npx hardhat verify --network ${network.name} ${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
