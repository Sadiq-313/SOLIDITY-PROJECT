const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SadiqToken (SDQ)", function () {
  let token, deployer, user;

  beforeEach(async function () {
    [deployer, user] = await ethers.getSigners();
    token = await ethers.deployContract("SadiqToken");
  });

  it("has the right name, symbol and decimals", async function () {
    expect(await token.name()).to.equal("Sadiq Token");
    expect(await token.symbol()).to.equal("SDQ");
    expect(await token.decimals()).to.equal(18);
  });

  it("mints 500,000 SDQ to the deployer", async function () {
    expect(await token.totalSupply()).to.equal(ethers.parseEther("500000"));
    expect(await token.balanceOf(deployer.address)).to.equal(ethers.parseEther("500000"));
  });

  it("transfers SDQ between accounts", async function () {
    await token.transfer(user.address, ethers.parseEther("100"));
    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("100"));
  });

  it("supports approve + transferFrom", async function () {
    await token.approve(user.address, ethers.parseEther("50"));
    expect(await token.allowance(deployer.address, user.address)).to.equal(
      ethers.parseEther("50")
    );
    await token
      .connect(user)
      .transferFrom(deployer.address, user.address, ethers.parseEther("50"));
    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("50"));
  });

  it("reverts when transferring more than the balance", async function () {
    await expect(
      token.connect(user).transfer(deployer.address, ethers.parseEther("1"))
    ).to.be.reverted;
  });
});
