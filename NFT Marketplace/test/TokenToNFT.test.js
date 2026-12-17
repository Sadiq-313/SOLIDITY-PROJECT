const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TokenToNFT — 10 SDQ = 1 NFT", function () {
  let token, nft, converter, deployer, buyer;

  async function setup() {
    [deployer, buyer] = await ethers.getSigners();
    token = await ethers.deployContract("SadiqToken");
    nft = await ethers.deployContract("SadiqNFT");
    converter = await ethers.deployContract("TokenToNFT", [
      await token.getAddress(),
      await nft.getAddress(),
    ]);
    // Only the converter may mint.
    await nft.transferOwnership(await converter.getAddress());
    // Give the buyer 1,000 SDQ to spend.
    await token.transfer(buyer.address, ethers.parseEther("1000"));
  }

  beforeEach(setup);

  it("charges 10 SDQ per NFT", async function () {
    expect(await converter.PRICE_PER_NFT()).to.equal(ethers.parseEther("10"));
    expect(await converter.getRequiredAmount(3)).to.equal(ethers.parseEther("30"));
    expect(await converter.MAX_PER_PURCHASE()).to.equal(10);
  });

  it("buys 1 NFT for 10 SDQ after approval", async function () {
    await token.connect(buyer).approve(await converter.getAddress(), ethers.parseEther("10"));
    await expect(converter.connect(buyer).purchase(1))
      .to.emit(converter, "Purchase");
    expect(await nft.ownerOf(1)).to.equal(buyer.address);
    expect(await nft.tokenURI(1)).to.equal("https://sadiq.example/metadata/1");
    expect(await token.balanceOf(buyer.address)).to.equal(ethers.parseEther("990"));
    expect(await converter.totalSDQDeposited()).to.equal(ethers.parseEther("10"));
    expect(await converter.totalNFTsMinted()).to.equal(1);
  });

  it("buys multiple NFTs in one purchase and assigns sequential IDs", async function () {
    await token.connect(buyer).approve(await converter.getAddress(), ethers.parseEther("30"));
    await converter.connect(buyer).purchase(3);
    expect(await nft.ownerOf(1)).to.equal(buyer.address);
    expect(await nft.ownerOf(2)).to.equal(buyer.address);
    expect(await nft.ownerOf(3)).to.equal(buyer.address);
    expect(await converter.totalNFTsMinted()).to.equal(3);
    expect(await converter.totalSDQDeposited()).to.equal(ethers.parseEther("30"));
  });

  it("supports a second purchase after the first", async function () {
    await token.connect(buyer).approve(await converter.getAddress(), ethers.parseEther("20"));
    await converter.connect(buyer).purchase(1);
    await converter.connect(buyer).purchase(1);
    expect(await nft.ownerOf(2)).to.equal(buyer.address);
    expect(await converter.totalNFTsMinted()).to.equal(2);
  });

  it("reverts on quantity 0", async function () {
    await expect(converter.connect(buyer).purchase(0)).to.be.revertedWith(
      "TokenToNFT: quantity must be above zero"
    );
  });

  it("reverts on quantity above 10", async function () {
    await expect(converter.connect(buyer).purchase(11)).to.be.revertedWith(
      "TokenToNFT: quantity above maximum (10)"
    );
  });

  it("reverts without enough allowance", async function () {
    await expect(converter.connect(buyer).purchase(1)).to.be.reverted;
  });

  it("reverts with insufficient SDQ balance", async function () {
    const [, , poor] = await ethers.getSigners();
    await token.connect(poor).approve(await converter.getAddress(), ethers.parseEther("10"));
    await expect(converter.connect(poor).purchase(1)).to.be.reverted;
  });

  it("rejects zero addresses in the constructor", async function () {
    const Converter = await ethers.getContractFactory("TokenToNFT");
    await expect(
      Converter.deploy(ethers.ZeroAddress, await nft.getAddress())
    ).to.be.revertedWith("TokenToNFT: token address is zero");
  });

  it("lets the owner change the base URI and withdraw SDQ", async function () {
    await token.connect(buyer).approve(await converter.getAddress(), ethers.parseEther("10"));
    await converter.connect(buyer).purchase(1);
    await expect(converter.setBaseURI("https://sadiq.example/v2/"))
      .to.emit(converter, "BaseURIUpdated")
      .withArgs("https://sadiq.example/v2/");
    await converter.withdrawTokens(deployer.address, ethers.parseEther("10"));
    expect(await token.balanceOf(deployer.address)).to.equal(
      ethers.parseEther("499000") + ethers.parseEther("10")
    );
  });

  it("does not let non-owners change the base URI", async function () {
    await expect(
      converter.connect(buyer).setBaseURI("https://sadiq.example/v2/")
    ).to.be.revertedWithCustomError(converter, "OwnableUnauthorizedAccount");
  });
});
