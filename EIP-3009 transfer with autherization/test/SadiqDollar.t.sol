// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqDollar} from "../contracts/SadiqDollar.sol";

contract SadiqDollarTest is Test {
    SadiqDollar internal token;
    address internal holder;
    uint256 internal holderKey;
    address internal recipient = makeAddr("recipient");
    address internal relayer = makeAddr("relayer");

    uint256 internal constant ONE = 1_000_000; // 1 SDLR (6 decimals)

    function setUp() public {
        // Test contract is deployer/owner and holds the initial supply.
        token = new SadiqDollar(1_000_000 * ONE);
        (holder, holderKey) = makeAddrAndKey("holder");
        token.transfer(holder, 100 * ONE);
    }

    function _signTransfer(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint256 key
    ) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 structHash = keccak256(
            abi.encode(
                token.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(),
                from,
                to,
                value,
                validAfter,
                validBefore,
                nonce
            )
        );
        bytes32 digest =
            keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
        return vm.sign(key, digest);
    }

    function _signCancel(address authorizer, bytes32 nonce, uint256 key)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        bytes32 structHash =
            keccak256(abi.encode(token.CANCEL_AUTHORIZATION_TYPEHASH(), authorizer, nonce));
        bytes32 digest =
            keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
        return vm.sign(key, digest);
    }

    function testRelayerSubmitsAndAuthorizationWorksOnce() public {
        bytes32 nonce = keccak256("nonce-1");
        (uint8 v, bytes32 r, bytes32 s) =
            _signTransfer(holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, holderKey);

        // Relayer submits, holder sends no transaction and pays no gas.
        vm.prank(relayer);
        token.transferWithAuthorization(
            holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, v, r, s
        );

        assertEq(token.balanceOf(recipient), 10 * ONE);
        assertEq(token.balanceOf(holder), 90 * ONE);
        assertTrue(token.authorizationState(holder, nonce));

        // Replay: the same authorization cannot be used again.
        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__AuthorizationAlreadyUsed.selector);
        token.transferWithAuthorization(
            holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, v, r, s
        );
    }

    function testExpiredAuthorizationReverts() public {
        bytes32 nonce = keccak256("nonce-expired");
        uint256 validBefore = vm.getBlockTimestamp() + 10 minutes;
        (uint8 v, bytes32 r, bytes32 s) =
            _signTransfer(holder, recipient, 10 * ONE, 0, validBefore, nonce, holderKey);

        vm.warp(validBefore + 1);
        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__AuthorizationExpired.selector);
        token.transferWithAuthorization(holder, recipient, 10 * ONE, 0, validBefore, nonce, v, r, s);
    }

    function testNotYetValidReverts() public {
        bytes32 nonce = keccak256("nonce-future");
        uint256 validAfter = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) = _signTransfer(
            holder, recipient, 10 * ONE, validAfter, validAfter + 1 hours, nonce, holderKey
        );

        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__AuthorizationNotYetValid.selector);
        token.transferWithAuthorization(
            holder, recipient, 10 * ONE, validAfter, validAfter + 1 hours, nonce, v, r, s
        );
    }

    function testChangedAmountReverts() public {
        bytes32 nonce = keccak256("nonce-amount");
        (uint8 v, bytes32 r, bytes32 s) =
            _signTransfer(holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, holderKey);

        // Relayer tries to take 11 instead of the signed 10.
        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__InvalidSignature.selector);
        token.transferWithAuthorization(
            holder, recipient, 11 * ONE, 0, block.timestamp + 1 hours, nonce, v, r, s
        );
    }

    function testWrongSignerReverts() public {
        (, uint256 otherKey) = makeAddrAndKey("other");
        bytes32 nonce = keccak256("nonce-wrong-signer");
        (uint8 v, bytes32 r, bytes32 s) =
            _signTransfer(holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, otherKey);

        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__InvalidSignature.selector);
        token.transferWithAuthorization(
            holder, recipient, 10 * ONE, 0, block.timestamp + 1 hours, nonce, v, r, s
        );
    }

    function testReceiveWithAuthorizationByPayee() public {
        bytes32 nonce = keccak256("nonce-receive");
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 structHash = keccak256(
            abi.encode(
                token.RECEIVE_WITH_AUTHORIZATION_TYPEHASH(),
                holder,
                recipient,
                5 * ONE,
                0,
                validBefore,
                nonce
            )
        );
        bytes32 digest =
            keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(holderKey, digest);

        // Only the payee can submit a receive authorization.
        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__CallerNotPayee.selector);
        token.receiveWithAuthorization(holder, recipient, 5 * ONE, 0, validBefore, nonce, v, r, s);

        vm.prank(recipient);
        token.receiveWithAuthorization(holder, recipient, 5 * ONE, 0, validBefore, nonce, v, r, s);
        assertEq(token.balanceOf(recipient), 5 * ONE);
    }

    function testCancelAuthorization() public {
        bytes32 nonce = keccak256("nonce-cancel");
        uint256 validBefore = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) =
            _signTransfer(holder, recipient, 10 * ONE, 0, validBefore, nonce, holderKey);

        // Holder cancels the authorization before it is used.
        (uint8 cv, bytes32 cr, bytes32 cs) = _signCancel(holder, nonce, holderKey);
        token.cancelAuthorization(holder, nonce, cv, cr, cs);

        vm.prank(relayer);
        vm.expectRevert(SadiqDollar.SadiqDollar__AuthorizationAlreadyUsed.selector);
        token.transferWithAuthorization(holder, recipient, 10 * ONE, 0, validBefore, nonce, v, r, s);
    }

    function testInsufficientBalanceReverts() public {
        bytes32 nonce = keccak256("nonce-balance");
        (uint8 v, bytes32 r, bytes32 s) = _signTransfer(
            holder, recipient, 200 * ONE, 0, block.timestamp + 1 hours, nonce, holderKey
        );

        vm.prank(relayer);
        vm.expectRevert();
        token.transferWithAuthorization(
            holder, recipient, 200 * ONE, 0, block.timestamp + 1 hours, nonce, v, r, s
        );
    }
}
