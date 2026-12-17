// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqWrappedEther} from "../contracts/SadiqWrappedEther.sol";

contract SadiqWrappedEtherTest is Test {
    SadiqWrappedEther internal weth;
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal spender = makeAddr("spender");

    function setUp() public {
        weth = new SadiqWrappedEther();
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function testDepositMintsOneToOne() public {
        vm.prank(alice);
        weth.deposit{value: 2 ether}();

        assertEq(weth.balanceOf(alice), 2 ether);
        assertEq(weth.totalSupply(), 2 ether);
        assertEq(address(weth).balance, 2 ether);
        assertEq(alice.balance, 8 ether);
    }

    function testPlainEthSendWraps() public {
        vm.prank(alice);
        (bool success,) = address(weth).call{value: 1.5 ether}("");
        assertTrue(success);

        assertEq(weth.balanceOf(alice), 1.5 ether);
        assertEq(weth.totalSupply(), 1.5 ether);
    }

    function testWithdrawBurnsAndReturnsEth() public {
        vm.startPrank(alice);
        weth.deposit{value: 3 ether}();
        weth.withdraw(1.25 ether);
        vm.stopPrank();

        assertEq(weth.balanceOf(alice), 1.75 ether);
        assertEq(alice.balance, 10 ether - 3 ether + 1.25 ether);
        assertEq(weth.totalSupply(), address(weth).balance);
    }

    function testWithdrawMoreThanBalanceReverts() public {
        vm.startPrank(alice);
        weth.deposit{value: 1 ether}();
        vm.expectRevert();
        weth.withdraw(2 ether);
        vm.stopPrank();
    }

    function testZeroDepositAndWithdrawRevert() public {
        vm.startPrank(alice);
        vm.expectRevert(SadiqWrappedEther.SadiqWrappedEther__ZeroDeposit.selector);
        weth.deposit{value: 0}();
        vm.expectRevert(SadiqWrappedEther.SadiqWrappedEther__ZeroWithdraw.selector);
        weth.withdraw(0);
        vm.stopPrank();
    }

    function testTransfer() public {
        vm.startPrank(alice);
        weth.deposit{value: 2 ether}();
        weth.transfer(bob, 0.75 ether);
        vm.stopPrank();

        assertEq(weth.balanceOf(alice), 1.25 ether);
        assertEq(weth.balanceOf(bob), 0.75 ether);

        // Bob can unwrap the SWETH he received.
        vm.prank(bob);
        weth.withdraw(0.75 ether);
        assertEq(bob.balance, 10.75 ether);
    }

    function testApproveAndTransferFrom() public {
        vm.startPrank(alice);
        weth.deposit{value: 2 ether}();
        weth.approve(spender, 0.5 ether);
        vm.stopPrank();

        vm.prank(spender);
        weth.transferFrom(alice, bob, 0.5 ether);

        assertEq(weth.balanceOf(bob), 0.5 ether);
        assertEq(weth.allowance(alice, spender), 0);
    }

    function testDepositToCreditsOtherAccount() public {
        vm.prank(alice);
        weth.depositTo{value: 1 ether}(bob);

        assertEq(weth.balanceOf(bob), 1 ether);
        assertEq(weth.balanceOf(alice), 0);
        assertEq(alice.balance, 9 ether);
    }

    function testSupplyAlwaysEqualsEthBalance() public {
        vm.prank(alice);
        weth.deposit{value: 4 ether}();

        vm.prank(bob);
        (bool success,) = address(weth).call{value: 2 ether}("");
        assertTrue(success);

        vm.prank(alice);
        weth.transfer(bob, 1 ether);

        vm.prank(bob);
        weth.withdraw(2.5 ether);

        vm.prank(alice);
        weth.withdraw(0.5 ether);

        assertEq(weth.totalSupply(), address(weth).balance);
        assertEq(weth.totalSupply(), 3 ether);
    }
}
