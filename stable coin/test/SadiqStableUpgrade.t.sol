// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {SadiqStableCoin} from "../contracts/SadiqStableCoin.sol";
import {SadiqEngineV1} from "../contracts/SadiqEngineV1.sol";
import {SadiqEngineV2} from "../contracts/SadiqEngineV2.sol";
import {MockCollateral} from "../contracts/mocks/MockCollateral.sol";
import {MockPriceFeed} from "../contracts/mocks/MockPriceFeed.sol";

contract SadiqStableUpgradeTest is Test {
    MockCollateral internal collateral;
    MockPriceFeed internal feed;
    SadiqStableCoin internal stable;
    SadiqEngineV1 internal engine; // proxy, viewed as V1
    address internal proxy;

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal liquidator = makeAddr("liquidator");
    address internal treasury = makeAddr("treasury");

    function setUp() public {
        collateral = new MockCollateral();
        feed = new MockPriceFeed(2000_00000000); // ETH = $2000
        stable = new SadiqStableCoin();

        SadiqEngineV1 impl = new SadiqEngineV1();
        bytes memory initData = abi.encodeCall(
            SadiqEngineV1.initialize,
            (address(collateral), address(feed), address(stable), address(this))
        );
        proxy = address(new ERC1967Proxy(address(impl), initData));
        engine = SadiqEngineV1(proxy);

        // The engine must own the stablecoin to mint/burn.
        stable.transferOwnership(proxy);

        collateral.mint(alice, 10 ether);
        collateral.mint(bob, 10 ether);
        collateral.mint(liquidator, 100 ether);
    }

    function _depositAndMint(address user, uint256 collateralAmount, uint256 mintAmount) internal {
        vm.startPrank(user);
        collateral.approve(proxy, collateralAmount);
        engine.depositCollateral(collateralAmount);
        engine.mintStable(mintAmount);
        vm.stopPrank();
    }

    function _upgradeToV2() internal returns (SadiqEngineV2) {
        SadiqEngineV2 implV2 = new SadiqEngineV2();
        engine.upgradeToAndCall(
            address(implV2), abi.encodeCall(SadiqEngineV2.initializeV2, (treasury))
        );
        return SadiqEngineV2(proxy);
    }

    function testV1DepositAndMintWithoutFee() public {
        _depositAndMint(alice, 1 ether, 500 ether);

        assertEq(stable.balanceOf(alice), 500 ether);
        assertEq(engine.collateralDeposited(alice), 1 ether);
        assertEq(engine.debtMinted(alice), 500 ether);
        assertEq(engine.getCollateralValue(alice), 2000 ether);
        assertEq(engine.getHealthFactor(alice), 2e18);
        assertEq(collateral.balanceOf(treasury), 0);
    }

    function testOverMintRevertsOnHealthFactor() public {
        vm.startPrank(alice);
        collateral.approve(proxy, 1 ether);
        engine.depositCollateral(1 ether);
        // $2000 collateral at 50% threshold backs at most $1000 of debt.
        vm.expectRevert();
        engine.mintStable(1001 ether);
        vm.stopPrank();
    }

    function testBurnAndRedeem() public {
        _depositAndMint(alice, 1 ether, 500 ether);

        vm.startPrank(alice);
        stable.approve(proxy, 500 ether);
        engine.burnStable(500 ether);
        engine.redeemCollateral(1 ether);
        vm.stopPrank();

        assertEq(engine.debtMinted(alice), 0);
        assertEq(engine.collateralDeposited(alice), 0);
        assertEq(collateral.balanceOf(alice), 10 ether);
    }

    function testLiquidationAfterPriceDrop() public {
        _depositAndMint(alice, 1 ether, 900 ether);
        _depositAndMint(liquidator, 10 ether, 1000 ether);

        feed.updateAnswer(1500_00000000); // ETH drops to $1500
        assertLt(engine.getHealthFactor(alice), 1e18);

        vm.startPrank(liquidator);
        stable.approve(proxy, 450 ether);
        engine.liquidate(alice, 450 ether);
        vm.stopPrank();

        // 450 USD of debt at $1500 = 0.3 mWETH, plus 10% bonus = 0.33.
        assertEq(engine.debtMinted(alice), 450 ether);
        assertEq(engine.collateralDeposited(alice), 0.67 ether);
        assertEq(collateral.balanceOf(liquidator), 90 ether + 0.33 ether);
    }

    function testHealthyPositionCannotBeLiquidated() public {
        _depositAndMint(alice, 1 ether, 500 ether);
        vm.prank(liquidator);
        vm.expectRevert(SadiqEngineV1.SadiqEngine__HealthFactorOk.selector);
        engine.liquidate(alice, 100 ether);
    }

    function testNonOwnerCannotUpgrade() public {
        SadiqEngineV2 implV2 = new SadiqEngineV2();
        vm.prank(alice);
        vm.expectRevert(SadiqEngineV1.SadiqEngine__NotOwner.selector);
        engine.upgradeToAndCall(
            address(implV2), abi.encodeCall(SadiqEngineV2.initializeV2, (treasury))
        );
    }

    function testUpgradePreservesStateAndChargesFee() public {
        _depositAndMint(alice, 1 ether, 500 ether);

        SadiqEngineV2 engineV2 = _upgradeToV2();

        // Same proxy address, records untouched by the upgrade.
        assertEq(address(engineV2), proxy);
        assertEq(engineV2.collateralDeposited(alice), 1 ether);
        assertEq(engineV2.debtMinted(alice), 500 ether);
        assertEq(stable.balanceOf(alice), 500 ether);
        assertEq(engineV2.treasury(), treasury);
        assertEq(engineV2.mintFeeUsd(), 1e18);

        // V2 mint: $1 fee at $2000/ETH = 0.0005 mWETH to treasury.
        vm.prank(alice);
        engineV2.mintStable(100 ether);

        assertEq(collateral.balanceOf(treasury), 0.0005 ether);
        assertEq(engineV2.collateralDeposited(alice), 1 ether - 0.0005 ether);
        assertEq(engineV2.debtMinted(alice), 600 ether);
        assertEq(stable.balanceOf(alice), 600 ether);
    }

    function testV2MintWithoutEnoughCollateralForFeeReverts() public {
        SadiqEngineV2 engineV2 = _upgradeToV2();

        // Bob deposits only 0.0004 mWETH ($0.80), less than the $1 fee.
        vm.startPrank(bob);
        collateral.approve(proxy, 0.0004 ether);
        engineV2.depositCollateral(0.0004 ether);
        vm.expectRevert(SadiqEngineV2.SadiqEngineV2__InsufficientCollateralForFee.selector);
        engineV2.mintStable(0.1 ether);
        vm.stopPrank();
    }

    function testInitializeV2OnlyOnce() public {
        SadiqEngineV2 engineV2 = _upgradeToV2();
        vm.expectRevert();
        engineV2.initializeV2(treasury);
    }
}
