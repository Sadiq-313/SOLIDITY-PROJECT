// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqLogic} from "../contracts/SadiqLogic.sol";
import {SadiqLogicV2} from "../contracts/SadiqLogicV2.sol";
import {SadiqProxy} from "../contracts/SadiqProxy.sol";

contract SadiqProxyTest is Test {
    SadiqLogic internal logic;
    SadiqProxy internal proxy;
    address internal user = makeAddr("user");

    function setUp() public {
        logic = new SadiqLogic();
        proxy = new SadiqProxy(address(logic));
    }

    function testDelegateCallUsesProxyStorageAndOriginalSender() public {
        vm.prank(user);
        proxy.setNumberViaDelegatecall(42);

        // Proxy storage changed, logic storage untouched.
        assertEq(proxy.number(), 42);
        assertEq(logic.number(), 0);
        // The delegated code saw the original caller, not the proxy.
        assertEq(proxy.lastCaller(), user);
        assertEq(logic.lastCaller(), address(0));
    }

    function testDelegateCallMessage() public {
        vm.prank(user);
        proxy.setMessageViaDelegatecall("hello proxy");

        assertEq(proxy.message(), "hello proxy");
        assertEq(logic.message(), "");
        assertEq(proxy.lastCaller(), user);
    }

    function testRegularCallUsesLogicStorageAndProxyAsSender() public {
        vm.prank(user);
        proxy.setNumberViaCall(7);

        // Regular call: logic storage changed, proxy storage untouched,
        // and the logic contract saw the proxy as msg.sender.
        assertEq(logic.number(), 7);
        assertEq(proxy.number(), 0);
        assertEq(logic.lastCaller(), address(proxy));
    }

    function testUpgradeKeepsStorageAndAddsFunctions() public {
        vm.prank(user);
        proxy.setNumberViaDelegatecall(10);
        vm.prank(user);
        proxy.setMessageViaDelegatecall("before upgrade");

        SadiqLogicV2 logicV2 = new SadiqLogicV2();
        proxy.setLogic(address(logicV2));

        // Data survived the upgrade.
        assertEq(proxy.number(), 10);
        assertEq(proxy.message(), "before upgrade");

        // New V2 function works through the same proxy.
        vm.prank(user);
        proxy.delegateToLogic(abi.encodeWithSignature("increment()"));
        assertEq(proxy.number(), 11);

        vm.prank(user);
        proxy.delegateToLogic(abi.encodeWithSignature("doubleNumber()"));
        assertEq(proxy.number(), 22);
        assertEq(proxy.lastCaller(), user);
    }

    function testOnlyOwnerCanUpgrade() public {
        SadiqLogicV2 logicV2 = new SadiqLogicV2();
        vm.prank(user);
        vm.expectRevert(SadiqProxy.SadiqProxy__NotOwner.selector);
        proxy.setLogic(address(logicV2));
    }

    function testZeroLogicReverts() public {
        vm.expectRevert(SadiqProxy.SadiqProxy__ZeroLogic.selector);
        new SadiqProxy(address(0));

        vm.expectRevert(SadiqProxy.SadiqProxy__ZeroLogic.selector);
        proxy.setLogic(address(0));
    }

    function testDelegateCallFailureReverts() public {
        // Calling a function the logic contract does not have fails,
        // and the proxy call reverts too.
        vm.expectRevert();
        proxy.delegateToLogic(abi.encodeWithSignature("doesNotExist()"));
    }
}
