// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqProxy
/// @notice A minimal delegatecall proxy. It holds the storage and
/// borrows the logic contract's code. This is the mechanism behind
/// upgradeable proxy designs: swap the logic address and the proxy
/// gains new behavior while keeping its data.
contract SadiqProxy {
    // Same storage layout as the logic contracts, same order.
    uint256 public number;
    string public message;
    address public lastCaller;

    // Proxy's own variables come after the shared layout.
    address public logic;
    address public owner;

    event LogicUpgraded(address indexed oldLogic, address indexed newLogic);

    error SadiqProxy__NotOwner();
    error SadiqProxy__ZeroLogic();
    error SadiqProxy__DelegateCallFailed();

    constructor(address logic_) {
        if (logic_ == address(0)) revert SadiqProxy__ZeroLogic();
        logic = logic_;
        owner = msg.sender;
    }

    /// @notice Run the logic contract's setNumber against THIS
    /// contract's storage. msg.sender stays the original caller.
    function setNumberViaDelegatecall(uint256 newNumber) public {
        // The logic address is set only by the owner (constructor +
        // onlyOwner setLogic), so the delegatecall target is trusted
        // by design - that is the whole point of this proxy.
        // forge-lint: disable-next-line(controlled-delegatecall)
        (bool success, bytes memory returnData) = logic.delegatecall(abi.encodeWithSignature("setNumber(uint256)", newNumber));
        if (!success) _bubbleRevert(returnData);
    }

    /// @notice Run the logic contract's setMessage against THIS
    /// contract's storage.
    function setMessageViaDelegatecall(string memory newMessage) public {
        // forge-lint: disable-next-line(controlled-delegatecall)
        (bool success, bytes memory returnData) = logic.delegatecall(abi.encodeWithSignature("setMessage(string)", newMessage));
        if (!success) _bubbleRevert(returnData);
    }

    /// @notice Generic delegatecall for any logic function, e.g. the
    /// increment() that only exists in V2 after an upgrade.
    function delegateToLogic(bytes memory data) public returns (bytes memory) {
        // forge-lint: disable-next-line(controlled-delegatecall)
        (bool success, bytes memory returnData) = logic.delegatecall(data);
        if (!success) _bubbleRevert(returnData);
        return returnData;
    }

    /// @notice Contrast with a regular call: this runs setNumber in
    /// the LOGIC contract's context, so the logic contract's storage
    /// changes and it sees this proxy as msg.sender.
    function setNumberViaCall(uint256 newNumber) public {
        (bool success, bytes memory returnData) =
            logic.call(abi.encodeWithSignature("setNumber(uint256)", newNumber));
        if (!success) _bubbleRevert(returnData);
    }

    /// @notice Point the proxy at new logic (upgrade). Stored number,
    /// message and lastCaller are untouched.
    function setLogic(address newLogic) public {
        if (msg.sender != owner) revert SadiqProxy__NotOwner();
        if (newLogic == address(0)) revert SadiqProxy__ZeroLogic();
        emit LogicUpgraded(logic, newLogic);
        logic = newLogic;
    }

    /// @dev Re-throw the logic contract's revert reason, if any.
    function _bubbleRevert(bytes memory returnData) internal pure {
        if (returnData.length > 0) {
            assembly {
                revert(add(returnData, 32), mload(returnData))
            }
        }
        revert SadiqProxy__DelegateCallFailed();
    }
}
