// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {BridgeToken} from "../contracts/BridgeToken.sol";
import {SourceBridge} from "../contracts/SourceBridge.sol";
import {DestinationBridge} from "../contracts/DestinationBridge.sol";

/// @notice Both "chains" are simulated in one EVM: two token instances
/// (sourceToken / destToken), each with its own bridge authorized on it.
contract SadiqBridgeTest is Test {
    BridgeToken internal sourceToken;
    BridgeToken internal destToken;
    SourceBridge internal sourceBridge;
    DestinationBridge internal destBridge;

    address internal user = makeAddr("user");
    address internal receiver = makeAddr("receiver");
    address internal relayer = makeAddr("relayer");
    address internal stranger = makeAddr("stranger");

    function setUp() public {
        // Source chain: token with supply, bridge authorized to burn.
        sourceToken = new BridgeToken(1_000_000 ether);
        sourceBridge = new SourceBridge(sourceToken);
        sourceToken.setBridge(address(sourceBridge), true);

        // Destination chain: token starts empty, bridge authorized to mint.
        destToken = new BridgeToken(0);
        destBridge = new DestinationBridge(destToken, relayer);
        destToken.setBridge(address(destBridge), true);

        sourceToken.transfer(user, 500 ether);
    }

    function _expectedId(address sender, address destReceiver, uint256 amount, uint256 nonce_)
        internal
        view
        returns (bytes32)
    {
        return keccak256(
            abi.encodePacked(block.chainid, sender, destReceiver, amount, nonce_)
        );
    }

    function testFullBurnRelayMintFlow() public {
        uint256 sourceSupplyBefore = sourceToken.totalSupply();

        // 1. User bridges 100 SBT: burned on the source side.
        vm.prank(user);
        bytes32 transferId = sourceBridge.bridgeTokens(100 ether, receiver);

        assertEq(transferId, _expectedId(user, receiver, 100 ether, 0));
        assertEq(sourceToken.balanceOf(user), 400 ether);
        assertEq(sourceToken.totalSupply(), sourceSupplyBefore - 100 ether);
        assertEq(destToken.balanceOf(receiver), 0);

        // 2. Relayer completes it: minted on the destination side.
        vm.prank(relayer);
        destBridge.completeTransfer(transferId, receiver, 100 ether);

        assertEq(destToken.balanceOf(receiver), 100 ether);
        assertEq(destToken.totalSupply(), 100 ether);
        assertTrue(destBridge.processedTransfers(transferId));
    }

    function testReplaySameTransferIdReverts() public {
        vm.prank(user);
        bytes32 transferId = sourceBridge.bridgeTokens(100 ether, receiver);

        vm.prank(relayer);
        destBridge.completeTransfer(transferId, receiver, 100 ether);

        // Same ID again: must revert, no double mint.
        vm.prank(relayer);
        vm.expectRevert(DestinationBridge.DestinationBridge__AlreadyProcessed.selector);
        destBridge.completeTransfer(transferId, receiver, 100 ether);

        assertEq(destToken.balanceOf(receiver), 100 ether);
    }

    function testNonRelayerCompleteReverts() public {
        vm.prank(user);
        bytes32 transferId = sourceBridge.bridgeTokens(100 ether, receiver);

        vm.prank(stranger);
        vm.expectRevert(DestinationBridge.DestinationBridge__NotRelayer.selector);
        destBridge.completeTransfer(transferId, receiver, 100 ether);

        assertEq(destToken.balanceOf(receiver), 0);
        assertFalse(destBridge.processedTransfers(transferId));
    }

    function testZeroAmountReverts() public {
        vm.prank(user);
        vm.expectRevert(SourceBridge.SourceBridge__ZeroAmount.selector);
        sourceBridge.bridgeTokens(0, receiver);
    }

    function testZeroReceiverReverts() public {
        vm.prank(user);
        vm.expectRevert(SourceBridge.SourceBridge__ZeroReceiver.selector);
        sourceBridge.bridgeTokens(100 ether, address(0));
    }

    function testUnauthorizedMintAndBurnRevert() public {
        // A random address cannot mint on either token...
        vm.prank(stranger);
        vm.expectRevert(BridgeToken.BridgeToken__NotAuthorizedBridge.selector);
        destToken.mint(stranger, 1000 ether);

        // ...and cannot burn someone else's tokens either.
        vm.prank(stranger);
        vm.expectRevert(BridgeToken.BridgeToken__NotAuthorizedBridge.selector);
        sourceToken.burnFromAccount(user, 100 ether);

        assertEq(sourceToken.balanceOf(user), 500 ether);
        assertEq(destToken.totalSupply(), 0);
    }

    function testTransferIdsAreUnique() public {
        vm.startPrank(user);
        bytes32 id1 = sourceBridge.bridgeTokens(10 ether, receiver);
        bytes32 id2 = sourceBridge.bridgeTokens(10 ether, receiver);
        vm.stopPrank();

        // Same sender, receiver and amount - the nonce keeps IDs unique.
        assertTrue(id1 != id2);
        assertEq(sourceBridge.nonce(), 2);
    }

    function testPauseBlocksBridging() public {
        sourceBridge.pause();

        vm.prank(user);
        vm.expectRevert();
        sourceBridge.bridgeTokens(100 ether, receiver);

        sourceBridge.unpause();

        vm.prank(user);
        sourceBridge.bridgeTokens(100 ether, receiver);
        assertEq(sourceToken.balanceOf(user), 400 ether);
    }
}
