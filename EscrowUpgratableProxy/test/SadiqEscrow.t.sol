// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {SadiqEscrowV1} from "../contracts/SadiqEscrowV1.sol";
import {SadiqEscrowV2} from "../contracts/SadiqEscrowV2.sol";

contract SadiqEscrowTest is Test {
    SadiqEscrowV1 internal escrow; // proxy, seen through the V1 interface
    address internal owner = makeAddr("owner");
    address internal buyer = makeAddr("buyer");
    address internal seller = makeAddr("seller");
    address internal arbitrator = makeAddr("arbitrator");

    function setUp() public {
        SadiqEscrowV1 implementation = new SadiqEscrowV1();
        bytes memory initData = abi.encodeWithSelector(SadiqEscrowV1.initialize.selector, owner);
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        escrow = SadiqEscrowV1(address(proxy));

        vm.deal(buyer, 10 ether);
        vm.deal(seller, 1 ether);
    }

    function _createFundedDeal(uint256 amount) internal returns (uint256 dealId) {
        vm.startPrank(buyer);
        dealId = escrow.createDeal(seller, arbitrator, amount);
        escrow.deposit{value: amount}(dealId);
        vm.stopPrank();
    }

    function testCreateDepositAcceptRelease() public {
        uint256 dealId = _createFundedDeal(1 ether);
        assertEq(address(escrow).balance, 1 ether);

        vm.prank(seller);
        escrow.acceptDeal(dealId);

        uint256 sellerBefore = seller.balance;
        vm.prank(buyer);
        escrow.releaseFunds(dealId);

        assertEq(seller.balance, sellerBefore + 1 ether);
        assertEq(address(escrow).balance, 0);
        assertEq(uint256(escrow.getDeal(dealId).state), uint256(SadiqEscrowV1.DealState.Released));
    }

    function testDisputeResolveRefundBuyer() public {
        uint256 dealId = _createFundedDeal(2 ether);
        vm.prank(seller);
        escrow.acceptDeal(dealId);

        vm.prank(buyer);
        escrow.raiseDispute(dealId);

        uint256 buyerBefore = buyer.balance;
        vm.prank(arbitrator);
        escrow.resolveDispute(dealId, false);

        assertEq(buyer.balance, buyerBefore + 2 ether);
        assertEq(uint256(escrow.getDeal(dealId).state), uint256(SadiqEscrowV1.DealState.Resolved));
    }

    function testDisputeResolveToSeller() public {
        uint256 dealId = _createFundedDeal(2 ether);

        vm.prank(seller);
        escrow.raiseDispute(dealId);

        uint256 sellerBefore = seller.balance;
        vm.prank(arbitrator);
        escrow.resolveDispute(dealId, true);

        assertEq(seller.balance, sellerBefore + 2 ether);
    }

    function testOnlyBuyerCanRelease() public {
        uint256 dealId = _createFundedDeal(1 ether);
        vm.prank(seller);
        escrow.acceptDeal(dealId);

        vm.prank(seller);
        vm.expectRevert(SadiqEscrowV1.SadiqEscrow__NotBuyer.selector);
        escrow.releaseFunds(dealId);
    }

    function testSellerRefundBuyer() public {
        uint256 dealId = _createFundedDeal(1 ether);

        uint256 buyerBefore = buyer.balance;
        vm.prank(seller);
        escrow.refundBuyer(dealId);

        assertEq(buyer.balance, buyerBefore + 1 ether);
        assertEq(uint256(escrow.getDeal(dealId).state), uint256(SadiqEscrowV1.DealState.Refunded));
    }

    function testWrongDepositAmountReverts() public {
        vm.startPrank(buyer);
        uint256 dealId = escrow.createDeal(seller, arbitrator, 1 ether);
        vm.expectRevert();
        escrow.deposit{value: 0.5 ether}(dealId);
        vm.stopPrank();
    }

    function testDoubleReleaseReverts() public {
        uint256 dealId = _createFundedDeal(1 ether);
        vm.prank(seller);
        escrow.acceptDeal(dealId);
        vm.prank(buyer);
        escrow.releaseFunds(dealId);

        vm.prank(buyer);
        vm.expectRevert();
        escrow.releaseFunds(dealId);
    }

    function testUpgradeV1ToV2KeepsDeal() public {
        uint256 dealId = _createFundedDeal(3 ether);
        vm.prank(seller);
        escrow.acceptDeal(dealId);

        SadiqEscrowV2 implementationV2 = new SadiqEscrowV2();
        vm.prank(owner);
        escrow.upgradeToAndCall(address(implementationV2), "");

        SadiqEscrowV2 escrowV2 = SadiqEscrowV2(address(escrow));
        assertEq(escrowV2.version(), 2);
        assertEq(escrowV2.getDeal(dealId).amount, 3 ether);
        assertEq(escrowV2.getDeal(dealId).buyer, buyer);
        assertTrue(escrowV2.isDealActive(dealId));
        assertEq(escrowV2.activeDealCount(), 1);
        assertEq(address(escrowV2).balance, 3 ether);

        // The deal still completes normally after the upgrade.
        uint256 sellerBefore = seller.balance;
        vm.prank(buyer);
        escrowV2.releaseFunds(dealId);
        assertEq(seller.balance, sellerBefore + 3 ether);
        assertFalse(escrowV2.isDealActive(dealId));
        assertEq(escrowV2.activeDealCount(), 0);
    }

    function testOnlyOwnerCanUpgrade() public {
        SadiqEscrowV2 implementationV2 = new SadiqEscrowV2();
        vm.prank(buyer);
        vm.expectRevert(SadiqEscrowV1.SadiqEscrow__NotOwner.selector);
        escrow.upgradeToAndCall(address(implementationV2), "");
    }
}
