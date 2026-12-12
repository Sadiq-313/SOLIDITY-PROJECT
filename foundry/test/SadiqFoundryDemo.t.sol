// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqFoundryDemo} from "../contracts/SadiqFoundryDemo.sol";

contract SadiqFoundryDemoTest is Test {
    SadiqFoundryDemo internal demo;

    function setUp() public {
        demo = new SadiqFoundryDemo(10);
    }

    function testInitialNumberIsStored() public view {
        assertEq(demo.getNumber(), 10);
    }

    function testSetNumberUpdatesValue() public {
        demo.setNumber(42);
        assertEq(demo.getNumber(), 42);
    }

    function testSetNumberZeroReverts() public {
        vm.expectRevert(SadiqFoundryDemo.SadiqFoundryDemo__ZeroNotAllowed.selector);
        demo.setNumber(0);
    }

    function testConstructorZeroReverts() public {
        vm.expectRevert(SadiqFoundryDemo.SadiqFoundryDemo__ZeroNotAllowed.selector);
        new SadiqFoundryDemo(0);
    }

    function testIncrementAddsOne() public {
        demo.increment();
        assertEq(demo.getNumber(), 11);
    }
}
