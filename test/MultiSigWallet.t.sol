// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/MultiSigWallet.sol";

/// @notice MultiSigWallet ke Foundry tests — 2-of-3 EIP-712 flow.
/// Har test mein asal signatures banti hain (vm.sign), koi fake data nahi.
contract MultiSigWalletTest is Test {
    MultiSigWallet public wallet;

    uint256 private owner1Pk = 0x1111111111111111111111111111111111111111111111111111111111111111;
    uint256 private owner2Pk = 0x2222222222222222222222222222222222222222222222222222222222222222;
    uint256 private owner3Pk = 0x3333333333333333333333333333333333333333333333333333333333333333;
    uint256 private strangerPk = 0x4444444444444444444444444444444444444444444444444444444444444444;

    address private owner1;
    address private owner2;
    address private owner3;
    address private stranger;
    address private recipient = address(0xBEEF);

    function setUp() public {
        owner1 = vm.addr(owner1Pk);
        owner2 = vm.addr(owner2Pk);
        owner3 = vm.addr(owner3Pk);
        stranger = vm.addr(strangerPk);

        address[3] memory owners = [owner1, owner2, owner3];
        wallet = new MultiSigWallet(owners);

        // Wallet fund karo: 10 ETH.
        vm.deal(address(wallet), 10 ether);
    }

    // ---------- helpers ----------

    function _tx(uint256 nonce) internal view returns (MultiSigWallet.Transaction memory) {
        return MultiSigWallet.Transaction({recipient: recipient, amount: 1 ether, nonce: nonce});
    }

    function _sign(uint256 pk, MultiSigWallet.Transaction memory txData) internal view returns (bytes memory) {
        bytes32 digest = wallet.getTransactionDigest(txData);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _twoSigs(
        uint256 pkA,
        uint256 pkB,
        MultiSigWallet.Transaction memory txData
    ) internal view returns (bytes[] memory sigs) {
        sigs = new bytes[](2);
        sigs[0] = _sign(pkA, txData);
        sigs[1] = _sign(pkB, txData);
    }

    // ---------- deployment ----------

    function testDeploymentHasThreeOwners() public view {
        address[3] memory owners = wallet.getOwners();
        assertEq(owners[0], owner1);
        assertEq(owners[1], owner2);
        assertEq(owners[2], owner3);
        assertTrue(wallet.isOwner(owner1));
        assertTrue(wallet.isOwner(owner2));
        assertTrue(wallet.isOwner(owner3));
        assertFalse(wallet.isOwner(stranger));
        assertEq(wallet.REQUIRED_SIGNATURES(), 2);
        assertEq(wallet.TOTAL_OWNERS(), 3);
    }

    function testProposeAssignsNonce() public {
        vm.prank(owner1);
        uint256 n0 = wallet.proposeTransaction(recipient, 1 ether);
        assertEq(n0, 0);
        vm.prank(owner2);
        uint256 n1 = wallet.proposeTransaction(recipient, 2 ether);
        assertEq(n1, 1);
        assertEq(wallet.nonce(), 2);
    }

    function testProposeOnlyOwner() public {
        vm.prank(stranger);
        vm.expectRevert(MultiSigWallet.NotOwner.selector);
        wallet.proposeTransaction(recipient, 1 ether);
    }

    // ---------- valid 2-of-3 executions ----------

    function testExecuteWithOwner1AndOwner2() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);
        vm.prank(owner1);
        wallet.executeTransaction(txData, sigs);

        assertTrue(wallet.executed(0));
        assertEq(recipient.balance, 1 ether);
    }

    function testExecuteWithOwner1AndOwner3() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = _twoSigs(owner1Pk, owner3Pk, txData);
        vm.prank(owner3);
        wallet.executeTransaction(txData, sigs);

        assertTrue(wallet.executed(0));
        assertEq(recipient.balance, 1 ether);
    }

    function testExecuteWithOwner2AndOwner3() public {
        vm.prank(owner2);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = _twoSigs(owner2Pk, owner3Pk, txData);
        vm.prank(owner2);
        wallet.executeTransaction(txData, sigs);

        assertTrue(wallet.executed(0));
        assertEq(recipient.balance, 1 ether);
    }

    function testThreeSignaturesAlsoWork() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = new bytes[](3);
        sigs[0] = _sign(owner1Pk, txData);
        sigs[1] = _sign(owner2Pk, txData);
        sigs[2] = _sign(owner3Pk, txData);

        vm.prank(owner1);
        wallet.executeTransaction(txData, sigs);
        assertTrue(wallet.executed(0));
    }

    // ---------- rejections ----------

    function testRejectsZeroSignatures() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = new bytes[](0);
        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.NotEnoughSignatures.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsOneSignature() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        bytes[] memory sigs = new bytes[](1);
        sigs[0] = _sign(owner1Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.NotEnoughSignatures.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsInvalidSignature() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        // Ghalat data par sign kiya (amount 2 ether) — digest match nahi karega.
        MultiSigWallet.Transaction memory wrongTx = MultiSigWallet.Transaction({
            recipient: recipient,
            amount: 2 ether,
            nonce: 0
        });
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, wrongTx);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.UnauthorizedSigner.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsDuplicateSignature() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        // Owner 1 ne 2 dafa sign kiya — duplicate.
        bytes[] memory sigs = _twoSigs(owner1Pk, owner1Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.DuplicateSignature.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsUnauthorizedSigner() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);

        // Stranger + owner 1 — stranger owner nahi hai.
        bytes[] memory sigs = _twoSigs(strangerPk, owner1Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.UnauthorizedSigner.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsReplayAttack() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);

        vm.prank(owner1);
        wallet.executeTransaction(txData, sigs);

        // Wahi transaction + wahi signatures dobara — replay.
        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.AlreadyExecuted.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsDoubleExecution() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        MultiSigWallet.Transaction memory txData = _tx(0);
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);

        vm.prank(owner1);
        wallet.executeTransaction(txData, sigs);

        // Nayi signatures bana kar dobara execute karne ki koshish.
        bytes[] memory freshSigs = _twoSigs(owner1Pk, owner3Pk, txData);
        vm.prank(owner2);
        vm.expectRevert(MultiSigWallet.AlreadyExecuted.selector);
        wallet.executeTransaction(txData, freshSigs);
    }

    function testRejectsInsufficientBalance() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 50 ether);
        MultiSigWallet.Transaction memory txData = MultiSigWallet.Transaction({
            recipient: recipient,
            amount: 50 ether,
            nonce: 0
        });
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.InsufficientBalance.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsUnproposedNonce() public {
        // Nonce 0 kabhi propose nahi hua.
        MultiSigWallet.Transaction memory txData = _tx(0);
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.ProposalNotFound.selector);
        wallet.executeTransaction(txData, sigs);
    }

    function testRejectsMismatchedProposal() public {
        vm.prank(owner1);
        wallet.proposeTransaction(recipient, 1 ether);
        // Propose hui 1 ether, execute kar rahe hain 2 ether.
        MultiSigWallet.Transaction memory txData = MultiSigWallet.Transaction({
            recipient: recipient,
            amount: 2 ether,
            nonce: 0
        });
        bytes[] memory sigs = _twoSigs(owner1Pk, owner2Pk, txData);

        vm.prank(owner1);
        vm.expectRevert(MultiSigWallet.ProposalMismatch.selector);
        wallet.executeTransaction(txData, sigs);
    }
}
