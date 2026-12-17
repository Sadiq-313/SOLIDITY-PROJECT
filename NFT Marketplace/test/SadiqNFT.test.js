const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SadiqNFT (SGNFT)", function () {
  let nft, deployer, user;

  beforeEach(async function () {
    [deployer, user] = await ethers.getSigners();
    nft = await ethers.deployContract("SadiqNFT");
  });

  it("has the right name and symbol", async function () {
    expect(await nft.name()).to.equal("Sadiq Genesis NFT");
    expect(await nft.symbol()).to.equal("SGNFT");
  });

  it("starts token IDs at 1 and counts mints", async function () {
    expect(await nft.nextTokenId()).to.equal(1);
    expect(await nft.totalMinted()).to.equal(0);
    await nft.safeMint(user.address, "https://sadiq.example/metadata/1");
    expect(await nft.ownerOf(1)).to.equal(user.address);
    expect(await nft.tokenURI(1)).to.equal("https://sadiq.example/metadata/1");
    expect(await nft.nextTokenId()).to.equal(2);
    expect(await nft.totalMinted()).to.equal(1);
  });

  it("emits NFTMinted when minting", async function () {
    await expect(nft.safeMint(user.address, "https://sadiq.example/metadata/1"))
      .to.emit(nft, "NFTMinted")
      .withArgs(user.address, 1, "https://sadiq.example/metadata/1");
  });

  it("only lets the owner mint", async function () {
    await expect(
      nft.connect(user).safeMint(user.address, "https://sadiq.example/metadata/1")
    ).to.be.revertedWithCustomError(nft, "OwnableUnauthorizedAccount");
  });

  it("mints sequential IDs for multiple NFTs", async function () {
    await nft.safeMint(user.address, "https://sadiq.example/metadata/1");
    await nft.safeMint(deployer.address, "https://sadiq.example/metadata/2");
    expect(await nft.ownerOf(2)).to.equal(deployer.address);
    expect(await nft.totalMinted()).to.equal(2);
  });
});
