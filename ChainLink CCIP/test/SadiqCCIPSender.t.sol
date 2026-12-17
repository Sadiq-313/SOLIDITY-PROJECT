// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqCCIPSender} from "../contracts/SadiqCCIPSender.sol";
import {MockCCIPRouter} from "../contracts/mocks/MockCCIPRouter.sol";
import {MockERC20} from "../contracts/mocks/MockERC20.sol";

contract SadiqCCIPSenderTest is Test {
    SadiqCCIPSender internal sender;
    MockCCIPRouter internal router;
    MockERC20 internal link;
    MockERC20 internal token;

    address internal user = makeAddr("user");
    address internal receiver = makeAddr("receiver");

    // Example destination chain selector (labelled example value for
    // local testing - real selectors come from the Chainlink CCIP docs).
    uint64 internal constant DEST_SELECTOR = 16281711391670634445;

    function setUp() public {
        link = new MockERC20("Chainlink Token", "LINK", 18);
        token = new MockERC20("Sadiq Bridge Token", "SBT", 18);
        router = new MockCCIPRouter();
        sender = new SadiqCCIPSender(address(router), address(link));

        sender.allowlistDestinationChain(DEST_SELECTOR, true);

        token.mint(user, 1_000 ether);
        link.mint(user, 10 ether);

        vm.startPrank(user);
        token.approve(address(sender), type(uint256).max);
        link.approve(address(sender), type(uint256).max);
        vm.stopPrank();
    }

    function testSendTokensReturnsMessageIdAndCreditsReceiver() public {
        vm.prank(user);
        bytes32 messageId = sender.sendTokens(DEST_SELECTOR, receiver, address(token), 100 ether);

        assertTrue(messageId != bytes32(0));
        assertTrue(router.deliveredMessages(messageId));
        // Mock router simulated destination delivery.
        assertEq(router.receivedBalances(receiver, address(token)), 100 ether);
        assertEq(token.balanceOf(user), 900 ether);
    }

    function testDestinationNotAllowlistedReverts() public {
        uint64 otherSelector = 12345;
        vm.prank(user);
        vm.expectRevert(
            abi.encodeWithSelector(
                SadiqCCIPSender.SadiqCCIPSender__DestinationNotAllowlisted.selector,
                otherSelector
            )
        );
        sender.sendTokens(otherSelector, receiver, address(token), 100 ether);
    }

    function testZeroAmountReverts() public {
        vm.prank(user);
        vm.expectRevert(SadiqCCIPSender.SadiqCCIPSender__ZeroAmount.selector);
        sender.sendTokens(DEST_SELECTOR, receiver, address(token), 0);
    }

    function testZeroReceiverReverts() public {
        vm.prank(user);
        vm.expectRevert(SadiqCCIPSender.SadiqCCIPSender__ZeroReceiver.selector);
        sender.sendTokens(DEST_SELECTOR, address(0), address(token), 100 ether);
    }

    function testNonOwnerCannotAllowlist() public {
        vm.prank(user);
        vm.expectRevert();
        sender.allowlistDestinationChain(999, true);
    }

    function testQuoteFeeReturnsRouterFee() public view {
        uint256 fee = sender.quoteFee(DEST_SELECTOR, receiver, address(token), 100 ether);
        assertEq(fee, router.FEE());
        assertEq(fee, 0.01 ether);
    }

    function testLinkFeePulledCorrectly() public {
        uint256 userLinkBefore = link.balanceOf(user);

        vm.prank(user);
        sender.sendTokens(DEST_SELECTOR, receiver, address(token), 100 ether);

        assertEq(link.balanceOf(user), userLinkBefore - 0.01 ether);
        assertEq(link.balanceOf(address(router)), 0.01 ether);
        // Sender contract keeps nothing.
        assertEq(link.balanceOf(address(sender)), 0);
        assertEq(token.balanceOf(address(sender)), 0);
    }
}
