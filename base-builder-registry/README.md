# 🔵 BuilderRegistry — Onchain Builder Reputation on Base

> A decentralized registry where builders on Base can showcase projects, earn reputation, and endorse each other — permissionlessly.

## What is this?

**BuilderRegistry** is a smart contract + frontend dapp deployed on [Base](https://base.org). It lets anyone:

- 📝 **Register** as a builder with a handle and bio
- 🚀 **Submit projects** with repo/live URLs (+5 reputation each)
- ⭐ **Star other builders' projects** (+2 rep to the owner)
- 🤝 **Endorse builders** you respect (+10 rep to them)
- 🏆 **Climb reputation tiers**: Newcomer → Apprentice → Builder → Architect → Legend

Think of it as an onchain GitHub profile — but fully decentralized and living on Base.

---

## Reputation System

| Tier       | Threshold | Color  |
|------------|-----------|--------|
| Newcomer   | 1         | Gray   |
| Apprentice | 10        | Blue   |
| Builder    | 50        | Purple |
| Architect  | 150       | Amber  |
| Legend     | 500       | Red    |

Reputation is earned through:
- Registering (+1)
- Creating a project (+5)
- Receiving a star (+2)
- Receiving an endorsement (+10)

---

## Contract

```
Network: Base Mainnet (chain ID 8453)
Address: TBD after deployment
```

Key functions:

```solidity
register(string handle, string bio)
createProject(string name, string description, string repoUrl, string deployedUrl)
starProject(uint256 projectId)
endorse(address builder)
reputationTier(address builder) → string
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
# Add your PRIVATE_KEY and BASESCAN_API_KEY
```

### 3. Compile

```bash
npm run compile
```

### 4. Test

```bash
npm test
```

### 5. Deploy to Base Sepolia (testnet)

```bash
npm run deploy:testnet
```

### 6. Deploy to Base Mainnet

```bash
npm run deploy:mainnet
```

---

## Project Structure

```
base-builder-registry/
├── contracts/
│   └── BuilderRegistry.sol   ← Core contract
├── scripts/
│   └── deploy.ts             ← Deployment script
├── test/
│   └── BuilderRegistry.test.ts  ← Full test suite
├── frontend/
│   └── src/App.tsx           ← React dapp
└── hardhat.config.ts
```

---

## Why Base?

Base is the best place to build:
- **Low fees** — fractions of a cent per tx
- **EVM compatible** — deploy any Solidity contract
- **Backed by Coinbase** — massive distribution
- **OP Stack** — battle-tested infrastructure

---

## License

MIT
